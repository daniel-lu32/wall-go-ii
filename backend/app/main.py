"""HTTP + WebSocket entry point.

Run locally:  uv run uvicorn app.main:app --reload --port 8000
"""

from __future__ import annotations

import asyncio
import datetime as dt
import hmac
import logging
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager, suppress
from urllib.parse import urlsplit

import orjson
from fastapi import Depends, FastAPI, Header, HTTPException, Request, Response, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from .analytics import Analytics, build_report, utc_day
from .auth import Authenticator, AuthError, Identity
from .games import GAMES
from .realtime import Conn, Hub, User
from .settings import load_settings
from .store import clean_name, make_store

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("gg")

settings = load_settings()
store = make_store(settings)
auth = Authenticator(settings)
hub = Hub(store)
analytics = Analytics(settings.secret_key, set(GAMES))
hub.analytics = analytics
FLUSH_EVERY = 60.0


async def flush_stats() -> None:
    """Write the counts gathered since the last flush in one batch."""
    analytics.online(hub.online())
    if not analytics.pending():
        return
    batch = analytics.drain()
    try:
        await store.record_usage(*batch)
    except Exception:
        log.exception("could not save statistics; keeping them for the next flush")
        analytics.restore(*batch)


async def _stats_loop() -> None:
    while True:
        await asyncio.sleep(FLUSH_EVERY)
        await flush_stats()


@asynccontextmanager
async def lifespan(_: FastAPI):
    await store.start()
    hub.start()
    flusher = asyncio.create_task(_stats_loop())
    log.info("store=%s supabase=%s origins=%s", store.kind, settings.supabase, settings.allowed_origins)
    yield
    flusher.cancel()
    with suppress(asyncio.CancelledError):
        await flusher
    await hub.stop()
    with suppress(Exception):
        await flush_stats()
    await store.close()


app = FastAPI(title="Genius Games API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.allowed_origins),
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Stats-Key"],
    max_age=86400,
)


# ---- small helpers -------------------------------------------------------------------
class RateLimiter:
    """Sliding window per key; enough to stop scripted guest-account floods."""

    def __init__(self, limit: int, window: float):
        self.limit, self.window = limit, window
        self.hits: dict[str, deque[float]] = defaultdict(deque)

    def allow(self, key: str) -> bool:
        now = time.monotonic()
        q = self.hits[key]
        while q and now - q[0] > self.window:
            q.popleft()
        if len(q) >= self.limit:
            return False
        q.append(now)
        if len(self.hits) > 50_000:
            self.hits.clear()
        return True


guest_limiter = RateLimiter(20, 3600)
track_limiter = RateLimiter(240, 60)


def client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.client.host if request.client else "?"


async def current_identity(authorization: str | None = Header(default=None)) -> Identity:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Sign in first.")
    try:
        return await auth.verify(authorization[7:].strip())
    except AuthError as exc:
        raise HTTPException(401, str(exc)) from exc


# ---- REST ------------------------------------------------------------------------------
@app.get("/api/health")
async def health() -> dict:
    return {"ok": True, "online": hub.online(), "rooms": len(hub.rooms), "store": store.kind}


@app.get("/api/config")
async def config() -> dict:
    return {
        "auth": "supabase" if settings.supabase else "guest",
        "supabaseUrl": settings.supabase_url if settings.supabase else None,
        "supabaseAnonKey": settings.supabase_anon_key if settings.supabase else None,
        "persistent": store.kind != "memory",
    }


@app.get("/api/games")
async def games() -> list[dict]:
    return [g.meta() for g in GAMES.values()]


@app.post("/api/guest")
async def guest(request: Request) -> dict:
    if not guest_limiter.allow(client_ip(request)):
        raise HTTPException(429, "Too many new players from this address; try again later.")
    uid, token = auth.issue_guest()
    profile = await store.ensure_profile(uid, True, None)
    return {"token": token, "profile": profile}


@app.post("/api/track", status_code=204)
async def track(request: Request) -> Response:
    """A page-view beacon: {"p": path, "r": referrer}, sent as text/plain so it needs no preflight."""
    ip = client_ip(request)
    if track_limiter.allow(ip):
        body = await request.body()
        if 0 < len(body) <= 2000:
            try:
                data = orjson.loads(body)
            except orjson.JSONDecodeError:
                data = None
            if isinstance(data, dict):
                own = urlsplit(request.headers.get("origin") or "").hostname
                analytics.track(data.get("p"), data.get("r"), request.headers.get("user-agent", ""), ip, own)
    return Response(status_code=204)


@app.get("/api/stats")
async def stats(days: int = 30, x_stats_key: str | None = Header(default=None)) -> dict:
    """Site statistics for the owner. Needs STATS_KEY in production (sent as X-Stats-Key)."""
    key = settings.stats_key
    if key:
        if not x_stats_key or not hmac.compare_digest(x_stats_key.encode(), key.encode()):
            raise HTTPException(403, "Wrong statistics key.")
    elif settings.env == "production":
        raise HTTPException(403, "Statistics are off: set STATS_KEY on the server to turn them on.")
    days = max(1, min(days, 365))
    await flush_stats()
    since = utc_day() - dt.timedelta(days=days - 1)
    raw = await store.usage_stats(since)
    report = build_report(raw, since, days, {})  # the site maps ids to names itself
    report["now"] = {
        "online": hub.online(),
        "tables": len(hub.rooms),
        "playing": sum(1 for r in hub.rooms.values() if r.status == "playing"),
        "store": store.kind,
    }
    return report


@app.get("/api/me")
async def me(ident: Identity = Depends(current_identity)) -> dict:
    await store.ensure_profile(ident.id, ident.guest, ident.name)
    stats = await store.player_stats(ident.id)
    return stats or {}


@app.patch("/api/me")
async def update_me(body: dict, ident: Identity = Depends(current_identity)) -> dict:
    await store.ensure_profile(ident.id, ident.guest, ident.name)
    name = body.get("name")
    avatar = body.get("avatar")
    clean = None
    if name is not None:
        clean = clean_name(name)
        if not clean:
            raise HTTPException(400, "Names are 2 to 20 characters.")
    if avatar is not None and (not isinstance(avatar, str) or len(avatar) > 40):
        raise HTTPException(400, "Bad avatar.")
    profile = await store.update_profile(ident.id, name=clean, avatar=avatar)
    if clean:
        hub.rename(ident.id, clean)
    return profile or {}


@app.get("/api/players/{pid}")
async def player(pid: str) -> dict:
    try:
        import uuid

        pid = str(uuid.UUID(pid))
    except ValueError as exc:
        raise HTTPException(404, "No such player.") from exc
    stats = await store.player_stats(pid)
    if not stats:
        raise HTTPException(404, "No such player.")
    return stats


_board_cache: dict[str, tuple[float, list]] = {}


@app.get("/api/leaderboard")
async def leaderboard(game: str | None = None, limit: int = 50) -> dict:
    if game and game not in GAMES:
        raise HTTPException(404, "Unknown game.")
    limit = max(1, min(limit, 100))
    key = f"{game}:{limit}"
    hit = _board_cache.get(key)
    if hit and time.monotonic() - hit[0] < 20:
        rows = hit[1]
    else:
        rows = await store.leaderboard(game, limit)
        _board_cache[key] = (time.monotonic(), rows)
    return {"game": game, "rows": rows}


@app.get("/api/matches")
async def matches(game: str | None = None, limit: int = 20) -> dict:
    limit = max(1, min(limit, 50))
    return {"matches": await store.recent_matches(limit, game_id=game)}


# ---- WebSocket ---------------------------------------------------------------------------
@app.websocket("/ws")
async def websocket(ws: WebSocket) -> None:
    if not settings.origin_allowed(ws.headers.get("origin")):
        await ws.close(code=4403)
        return
    await ws.accept()
    conn = Conn(ws)
    writer: asyncio.Task | None = None
    try:
        first = await asyncio.wait_for(ws.receive_text(), timeout=15)
        msg = orjson.loads(first)
        if not isinstance(msg, dict) or msg.get("t") != "auth":
            await ws.close(code=4400)
            return
        try:
            ident = await auth.verify(msg.get("token"))
        except AuthError as exc:
            await ws.send_text(orjson.dumps({"t": "autherror", "message": str(exc)}).decode())
            await ws.close(code=4401)
            return
        profile = await store.ensure_profile(ident.id, ident.guest, ident.name)
        conn.user = User(id=ident.id, name=profile["name"], guest=ident.guest, avatar=profile.get("avatar"))
        hub.stat("sessions")
        writer = asyncio.create_task(conn.writer())
        hub.attach(conn)
        conn.send({"t": "welcome", "me": {**profile, "guest": ident.guest}, "now": time.time()})
        while True:
            raw = await ws.receive_text()
            if len(raw) > 16_000:
                conn.send({"t": "error", "message": "Message too large."})
                continue
            if not conn.allow():
                conn.send({"t": "error", "message": "Slow down a little."})
                continue
            try:
                data = orjson.loads(raw)
            except orjson.JSONDecodeError:
                continue
            if isinstance(data, dict):
                hub.dispatch(conn, data)
    except (WebSocketDisconnect, asyncio.TimeoutError):
        pass
    except Exception:
        log.exception("websocket error")
    finally:
        if conn.user is not None:
            hub.detach(conn)
        conn.close()
        if writer:
            try:
                await asyncio.wait_for(writer, timeout=2)
            except (asyncio.TimeoutError, Exception):
                writer.cancel()
