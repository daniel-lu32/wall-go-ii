"""Realtime layer: one WebSocket per browser tab, rooms, lobby presence.

Everything here runs on the single asyncio event loop, so state changes are
never interleaved and need no locks. Outgoing messages go through a bounded
per-connection queue drained by a writer task: a slow client can never stall
a room, and one that falls too far behind is disconnected (it reconnects and
gets a fresh snapshot).
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import random
import time
from collections import deque
from dataclasses import dataclass, field
from typing import TYPE_CHECKING

import orjson
import os

from .games import GAMES
from .games.base import Game, GameError, Seat
from .store import MatchPlayer, MatchRecord, clean_name

if TYPE_CHECKING:
    from fastapi import WebSocket

    from .analytics import Analytics
    from .store import Store

log = logging.getLogger("gg.realtime")

CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ"
BOT_NAMES = [
    "Ada", "Babbage", "Turing", "Hopper", "Noether", "Gauss", "Euler", "Curie", "Fermat",
    "Pascal", "Lovelace", "Hypatia", "Ramanujan", "Kepler", "Leibniz", "Galois",
]
AWAY_AUTOPLAY_AFTER = 40.0  # seconds a seated player may be disconnected before autopilot
IDLE_ROOM_TTL = 15 * 60  # empty rooms are closed after this long
FINISHED_ROOM_TTL = 60 * 60
BOT_DELAY_SCALE = float(os.getenv("GG_BOT_DELAY_SCALE", "1"))  # tests speed bots up


def dumps(obj: object) -> str:
    return orjson.dumps(obj).decode()


@dataclass
class User:
    id: str
    name: str
    guest: bool
    avatar: str | None = None


class Conn:
    """One WebSocket connection."""

    def __init__(self, ws: WebSocket):
        self.ws = ws
        self.user: User | None = None
        self.room: Room | None = None
        self.lobby = False
        self.queue: asyncio.Queue[str | None] = asyncio.Queue(maxsize=400)
        self.closed = False
        self._tokens = 40.0
        self._last = time.monotonic()

    def send(self, msg: dict | str) -> None:
        if self.closed:
            return
        data = msg if isinstance(msg, str) else dumps(msg)
        try:
            self.queue.put_nowait(data)
        except asyncio.QueueFull:
            log.warning("dropping slow connection for %s", self.user and self.user.id)
            self.close()

    def close(self) -> None:
        if self.closed:
            return
        self.closed = True
        # Make room for the sentinel so the writer always wakes up and exits.
        while True:
            try:
                self.queue.put_nowait(None)
                break
            except asyncio.QueueFull:
                with contextlib.suppress(asyncio.QueueEmpty):
                    self.queue.get_nowait()

    async def writer(self) -> None:
        try:
            while True:
                data = await self.queue.get()
                if data is None:
                    break
                await self.ws.send_text(data)
        except Exception:  # connection already gone
            pass
        finally:
            self.closed = True
            with contextlib.suppress(Exception):
                await self.ws.close()

    def allow(self) -> bool:
        """Token bucket: about 10 messages a second, bursts of 40."""
        now = time.monotonic()
        self._tokens = min(40.0, self._tokens + (now - self._last) * 10)
        self._last = now
        if self._tokens < 1:
            return False
        self._tokens -= 1
        return True


@dataclass(eq=False)
class Member:
    id: str
    name: str
    bot: bool = False
    conns: set[Conn] = field(default_factory=set)
    away_since: float | None = None
    autopilot: bool = False

    @property
    def online(self) -> bool:
        return self.bot or bool(self.conns)


class Room:
    def __init__(self, hub: Hub, code: str, game_cls: type[Game], host: User, opts: dict, public: bool):
        self.hub = hub
        self.code = code
        self.game_cls = game_cls
        self.host_id: str | None = host.id
        self.opts = game_cls.resolve_options(opts or {})
        self.public = public
        self.members: list[Member] = []
        self.watchers: dict[str, Member] = {}
        self.status = "lobby"  # lobby | playing | finished
        self.game: Game | None = None
        self.chat: deque[dict] = deque(maxlen=80)
        self.version = 0
        self.match_no = 0
        self.started_at = 0.0
        self.touched = time.time()
        self.results: list[dict] | None = None
        self.rating: dict[str, dict] = {}
        self._timer: asyncio.TimerHandle | None = None
        self._bots: dict[int, asyncio.TimerHandle] = {}
        self._chat_id = 0
        self._rng = random.Random()
        # "Skip ahead": the humans who asked to end the current timed wait early.
        self._hurry: set[str] = set()
        self._hurry_for: float | None = None

    # ---- lookup -------------------------------------------------------------------
    @property
    def game_id(self) -> str:
        return self.game_cls.id

    def member(self, uid: str) -> Member | None:
        for m in self.members:
            if m.id == uid:
                return m
        return self.watchers.get(uid)

    def seat_of(self, uid: str) -> int | None:
        for i, m in enumerate(self.members):
            if m.id == uid:
                return i
        return None

    def humans_online(self) -> int:
        n = sum(1 for m in self.members if not m.bot and m.conns)
        return n + sum(1 for m in self.watchers.values() if m.conns)

    def touch(self) -> None:
        self.touched = time.time()

    # ---- membership ---------------------------------------------------------------
    def join(self, conn: Conn) -> None:
        user = conn.user
        assert user is not None
        m = self.member(user.id)
        if m is None:
            if self.status == "lobby" and len(self.members) < self.game_cls.max_players:
                m = Member(user.id, user.name)
                self.members.append(m)
            else:
                m = Member(user.id, user.name)
                self.watchers[user.id] = m
        m.conns.add(conn)
        m.away_since = None
        m.autopilot = False
        conn.room = self
        if self.host_id is None or self.member(self.host_id) is None:
            self.host_id = user.id
        self.touch()
        conn.send({"t": "chatlog", "messages": [c for c in self.chat if self._sees(c, user.id)]})
        self.changed(schedule=self.status == "playing")

    def leave(self, conn: Conn, explicit: bool) -> None:
        user = conn.user
        assert user is not None
        if conn.room is self:
            conn.room = None
        m = self.member(user.id)
        if m is None:
            return
        m.conns.discard(conn)
        if m.conns:
            return
        if user.id in self.watchers:
            del self.watchers[user.id]
        elif self.status == "playing":
            m.away_since = time.time()
            if explicit:
                m.autopilot = True
                self.system(f"{m.name} left; the computer plays for them.")
        else:
            self.members.remove(m)
        if self.host_id == user.id and (explicit or self.status != "playing"):
            self._new_host()
        self.changed(schedule=self.status == "playing")

    def _new_host(self) -> None:
        for m in self.members:
            if not m.bot and m.conns:
                self.host_id = m.id
                return
        for m in self.watchers.values():
            if m.conns and self.status != "playing":
                self.host_id = m.id
                return
        self.host_id = None

    def require_host(self, conn: Conn) -> None:
        if conn.user is None or conn.user.id != self.host_id:
            raise GameError("Only the host can do that.")

    def add_bot(self, conn: Conn) -> None:
        self.require_host(conn)
        if self.status != "lobby":
            raise GameError("Open the lobby first.")
        if len(self.members) >= self.game_cls.max_players:
            raise GameError("The table is full.")
        taken = {m.name for m in self.members}
        name = next((n for n in BOT_NAMES if n not in taken), f"Bot {len(self.members) + 1}")
        bot_id = f"bot:{self.code}:{self._rng.getrandbits(40):x}"
        self.members.append(Member(bot_id, name, bot=True))
        self.changed()

    def remove_member(self, conn: Conn, uid: str) -> None:
        self.require_host(conn)
        if self.status == "playing":
            raise GameError("Wait until the game is over.")
        m = self.member(uid)
        if m is None or m.id == self.host_id:
            raise GameError("You can't remove that player.")
        if m in self.members:
            self.members.remove(m)
            if not m.bot and m.conns:
                # A removed person keeps watching rather than being thrown out.
                self.watchers[m.id] = m
                self.system(f"{m.name} was moved to the audience.")
        self.changed()

    def take_seat(self, conn: Conn) -> None:
        user = conn.user
        assert user is not None
        if self.status == "playing":
            raise GameError("The game is in progress.")
        if user.id not in self.watchers:
            return
        if len(self.members) >= self.game_cls.max_players:
            raise GameError("The table is full.")
        self.members.append(self.watchers.pop(user.id))
        self.changed()

    def stand_up(self, conn: Conn) -> None:
        user = conn.user
        assert user is not None
        if self.status == "playing":
            raise GameError("The game is in progress.")
        m = self.member(user.id)
        if m in self.members:
            self.members.remove(m)
            self.watchers[m.id] = m
            self.changed()

    def set_options(self, conn: Conn, opts: dict, public: bool | None) -> None:
        self.require_host(conn)
        if self.status == "playing":
            raise GameError("The game has already started.")
        if isinstance(opts, dict):
            self.opts = self.game_cls.resolve_options({**self.opts, **opts})
        if isinstance(public, bool):
            self.public = public
        self.changed()

    # ---- game flow ------------------------------------------------------------------
    def start(self, conn: Conn) -> None:
        self.require_host(conn)
        if self.status == "playing":
            raise GameError("The game has already started.")
        n = len(self.members)
        lo, hi = self.game_cls.min_players, self.game_cls.max_players
        if not lo <= n <= hi:
            raise GameError(f"This game needs {lo}-{hi} players (you have {n}). Add bots to fill seats.")
        seats = [Seat(i, m.id, m.name, m.bot) for i, m in enumerate(self.members)]
        self.game = self.game_cls(seats, self.opts, random.Random(), time.time())
        self.status = "playing"
        self.match_no += 1
        self.started_at = time.time()
        self.results = None
        self.rating = {}
        for m in self.members:
            m.autopilot = False
        humans = sum(1 for m in self.members if not m.bot)
        self.hub.stat("games", self.game_id)
        self.hub.stat("practice" if humans <= 1 else "multiplayer", self.game_id)
        self.hub.stat("seats_human", self.game_id, humans)
        self.hub.stat("seats_bot", self.game_id, len(self.members) - humans)
        self.system(f"Game {self.match_no} begins.")
        self.changed()

    def act(self, conn: Conn, action: object) -> None:
        if self.status != "playing" or self.game is None:
            raise GameError("No game is running.")
        assert conn.user is not None
        seat = self.seat_of(conn.user.id)
        if seat is None:
            raise GameError("You are watching this game.")
        if not isinstance(action, dict):
            raise GameError("Bad action.")
        self._apply(seat, action)

    def _apply(self, seat: int, action: dict) -> None:
        assert self.game is not None
        try:
            self.game.act(seat, action, time.time())
        except GameError:
            raise
        except Exception:
            log.exception("game %s crashed on action %r", self.game_id, action)
            raise GameError("That move caused an error on the server.") from None
        self.touch()
        self.changed()

    def hurry_ok(self) -> bool:
        """A wait can be skipped when no human owes a move and the timer has a while to run."""
        g = self.game
        if g is None or g.finished or self.status != "playing" or not g.deadline:
            return False
        if g.deadline - time.time() < 1.5:
            return False
        waiting = set(g.awaiting())
        return not any(i in waiting and not m.bot and not m.autopilot for i, m in enumerate(self.members[: g.n]))

    def hurry_ids(self) -> list[str]:
        g = self.game
        return sorted(self._hurry) if g is not None and self._hurry_for == g.deadline else []

    def hurry(self, conn: Conn) -> None:
        """A seated human asks to skip the rest of a timed wait; once every seated human has, it ends."""
        assert conn.user is not None
        g = self.game
        if g is None or self.seat_of(conn.user.id) is None:
            raise GameError("Only players can skip ahead.")
        if not self.hurry_ok():
            raise GameError("There is nothing to skip right now.")
        if self._hurry_for != g.deadline:
            self._hurry, self._hurry_for = set(), g.deadline
        self._hurry.add(conn.user.id)
        humans = {m.id for m in self.members[: g.n] if not m.bot and not m.autopilot and m.conns}
        if not humans <= self._hurry:
            self.broadcast()
            return
        self._hurry, self._hurry_for = set(), None
        self.hub.stat("skips", self.game_id)
        try:
            g.timeout(time.time())
        except Exception:
            log.exception("game %s crashed when skipping ahead", self.game_id)
            g.deadline = None
        self.touch()
        self.changed()

    def rematch(self, conn: Conn) -> None:
        self.require_host(conn)
        if self.status != "finished":
            raise GameError("The game is not over yet.")
        # Players who left during the game give up their seats.
        self.members = [m for m in self.members if m.bot or m.conns]
        self.status = "lobby"
        self.game = None
        self.results = None
        self.changed()

    # ---- scheduling -----------------------------------------------------------------
    def changed(self, schedule: bool = True) -> None:
        self.version += 1
        g = self.game
        if g is not None and g.finished and self.status == "playing":
            self.status = "finished"
            self._finish()
        if schedule:
            self._schedule()
        self.broadcast()
        self.hub.lobby_changed()

    def _schedule(self) -> None:
        loop = asyncio.get_running_loop()
        if self._timer:
            self._timer.cancel()
            self._timer = None
        g = self.game
        if g is None or g.finished or self.status != "playing":
            for h in self._bots.values():
                h.cancel()
            self._bots.clear()
            return
        if g.deadline:
            delay = max(0.0, g.deadline - time.time()) + 0.05
            self._timer = loop.call_later(delay, self._on_deadline)
        waiting = set(g.awaiting())
        for seat in list(self._bots):
            if seat not in waiting:
                self._bots.pop(seat).cancel()
        for seat in waiting:
            if seat in self._bots or seat >= len(self.members):
                continue
            m = self.members[seat]
            if m.bot:
                delay = self._rng.uniform(0.8, 2.0) * BOT_DELAY_SCALE
            elif m.autopilot:
                delay = 0.6 * BOT_DELAY_SCALE
            else:
                continue
            self._bots[seat] = loop.call_later(delay, self._on_bot, seat)

    def _on_deadline(self) -> None:
        self._timer = None
        g = self.game
        if g is None or g.finished or not g.deadline:
            return
        if time.time() < g.deadline:
            self._schedule()
            return
        try:
            g.timeout(time.time())
        except Exception:
            log.exception("game %s crashed on timeout", self.game_id)
            g.deadline = None
        self.changed()

    def _on_bot(self, seat: int) -> None:
        self._bots.pop(seat, None)
        g = self.game
        if g is None or g.finished or seat not in g.awaiting():
            return
        try:
            action = g.bot_action(seat)
        except Exception:
            log.exception("bot crashed in %s", self.game_id)
            action = None
        if action is None:
            return
        try:
            self._apply(seat, action)
        except GameError as exc:
            log.warning("bot move rejected in %s: %s (%r)", self.game_id, exc, action)

    def tick(self, now: float) -> None:
        """Janitor hook: put long-absent players on autopilot."""
        if self.status != "playing":
            return
        flipped = False
        for m in self.members:
            if not m.bot and not m.conns and not m.autopilot and m.away_since and now - m.away_since > AWAY_AUTOPLAY_AFTER:
                m.autopilot = True
                flipped = True
        if flipped:
            self.changed()

    def _finish(self) -> None:
        g = self.game
        assert g is not None
        self.hub.stat("finished", self.game_id)
        self.hub.stat("seconds", self.game_id, int(max(0.0, time.time() - self.started_at)))
        try:
            self.results = g.results()
        except Exception:
            log.exception("results failed for %s", self.game_id)
            self.results = [{"seat": i, "rank": 1, "score": 0, "won": False} for i in range(g.n)]
        players = []
        for r in self.results:
            seat = g.seats[r["seat"]]
            players.append(
                MatchPlayer(
                    seat=seat.index,
                    id=None if seat.bot else seat.id,
                    name=seat.name,
                    bot=seat.bot,
                    rank=int(r["rank"]),
                    score=float(r.get("score") or 0),
                    won=bool(r.get("won")),
                )
            )
        rec = MatchRecord(
            game_id=self.game_id,
            code=self.code,
            started_at=self.started_at,
            ended_at=time.time(),
            players=players,
        )
        self.hub.spawn(self._record(rec))

    async def _record(self, rec: MatchRecord) -> None:
        try:
            self.rating = await self.hub.store.record_match(rec)
        except Exception:
            log.exception("could not record match for room %s", self.code)
            return
        if self.rating:
            self.version += 1
            self.broadcast()

    # ---- messages -------------------------------------------------------------------
    def system(self, text: str) -> None:
        self._chat_id += 1
        msg = {"id": self._chat_id, "system": True, "text": text, "ts": time.time()}
        self.chat.append(msg)
        self._send_chat(msg)

    def say(self, conn: Conn, text: object, to: object = None) -> None:
        user = conn.user
        assert user is not None
        if not isinstance(text, str):
            return
        text = " ".join(text.split())[:400]
        if not text:
            return
        self.hub.stat("chat", self.game_id)
        target = None
        if isinstance(to, str) and to:
            tm = self.member(to)
            if tm is None or tm.bot or to == user.id:
                raise GameError("You can only whisper to another person in this room.")
            target = to
        self._chat_id += 1
        msg = {"id": self._chat_id, "from": user.id, "name": user.name, "text": text, "ts": time.time()}
        if target:
            msg["to"] = target
            msg["toName"] = self.member(target).name  # type: ignore[union-attr]
        self.chat.append(msg)
        self._send_chat(msg)

    @staticmethod
    def _sees(msg: dict, uid: str) -> bool:
        to = msg.get("to")
        return to is None or uid in (to, msg.get("from"))

    def _send_chat(self, msg: dict) -> None:
        data = dumps({"t": "chat", "message": msg})
        for m in [*self.members, *self.watchers.values()]:
            if m.conns and self._sees(msg, m.id):
                for c in m.conns:
                    c.send(data)

    def meta(self) -> dict:
        return {
            "code": self.code,
            "game": self.game_id,
            "status": self.status,
            "host": self.host_id,
            "public": self.public,
            "opts": self.opts,
            "match": self.match_no,
            "min": self.game_cls.min_players,
            "max": self.game_cls.max_players,
            "members": [
                {
                    "id": m.id,
                    "name": m.name,
                    "bot": m.bot,
                    "online": m.online,
                    "autopilot": m.autopilot,
                }
                for m in self.members
            ],
            "watchers": [{"id": m.id, "name": m.name} for m in self.watchers.values() if m.conns],
            "results": self.results,
            "rating": {k: {"before": v["before"], "after": v["after"]} for k, v in self.rating.items()},
            "hurry": {"ok": self.hurry_ok(), "ids": self.hurry_ids()},
        }

    def broadcast(self) -> None:
        meta = self.meta()
        g = self.game
        now = time.time()
        for i, m in enumerate([*self.members, *self.watchers.values()]):
            if not m.conns:
                continue
            seat = i if i < len(self.members) else None
            if g is not None and seat is not None and seat >= g.n:
                seat = None
            view = None
            if g is not None:
                try:
                    view = g.view(seat)
                    view["events"] = g.events_for(seat)
                    view["deadline"] = g.deadline
                    view["finished"] = g.finished
                    view["seats"] = [{"name": s.name, "bot": s.bot, "id": s.id} for s in g.seats]
                except Exception:
                    log.exception("view failed for %s", self.game_id)
                    view = {"error": True}
            data = dumps(
                {"t": "room", "room": meta, "you": {"seat": seat, "id": m.id}, "view": view, "v": self.version, "now": now}
            )
            for c in m.conns:
                c.send(data)

    def summary(self) -> dict:
        host = self.member(self.host_id) if self.host_id else None
        return {
            "code": self.code,
            "game": self.game_id,
            "host": host.name if host else None,
            "players": len(self.members),
            "max": self.game_cls.max_players,
            "status": self.status,
        }

    def close(self) -> None:
        if self._timer:
            self._timer.cancel()
        for h in self._bots.values():
            h.cancel()
        self._bots.clear()


class Hub:
    def __init__(self, store: Store):
        self.store = store
        self.users: dict[str, set[Conn]] = {}
        self.rooms: dict[str, Room] = {}
        self.lobby_subs: set[Conn] = set()
        self._lobby_handle: asyncio.TimerHandle | None = None
        self._tasks: set[asyncio.Task] = set()
        self._janitor: asyncio.Task | None = None
        self.analytics: Analytics | None = None

    def stat(self, metric: str, game: str = "", amount: int = 1) -> None:
        if self.analytics is not None:
            self.analytics.count(metric, game, amount)

    # ---- lifecycle --------------------------------------------------------------------
    def start(self) -> None:
        self._janitor = asyncio.get_running_loop().create_task(self._janitor_loop())

    async def stop(self) -> None:
        if self._janitor:
            self._janitor.cancel()
        for room in self.rooms.values():
            room.close()
        if self._tasks:
            await asyncio.wait(self._tasks, timeout=5)

    def spawn(self, coro) -> None:
        task = asyncio.get_running_loop().create_task(coro)
        self._tasks.add(task)
        task.add_done_callback(self._tasks.discard)

    async def _janitor_loop(self) -> None:
        while True:
            await asyncio.sleep(10)
            try:
                self.sweep(time.time())
            except Exception:
                log.exception("janitor failed")

    def sweep(self, now: float) -> None:
        for code, room in list(self.rooms.items()):
            room.tick(now)
            ttl = FINISHED_ROOM_TTL if room.status == "finished" else IDLE_ROOM_TTL
            if room.humans_online() == 0 and now - room.touched > ttl:
                room.close()
                del self.rooms[code]
                self.lobby_changed()
            elif room.humans_online() == 0 and room.status == "playing" and now - room.touched > IDLE_ROOM_TTL:
                room.close()
                del self.rooms[code]
                self.lobby_changed()

    # ---- connections ------------------------------------------------------------------
    def online(self) -> int:
        return len(self.users)

    def attach(self, conn: Conn) -> None:
        assert conn.user is not None
        self.users.setdefault(conn.user.id, set()).add(conn)
        if self.analytics is not None:
            self.analytics.online(self.online())
        self.lobby_changed()

    def detach(self, conn: Conn) -> None:
        if conn.room is not None:
            conn.room.leave(conn, explicit=False)
        self.lobby_subs.discard(conn)
        if conn.user is not None:
            conns = self.users.get(conn.user.id)
            if conns is not None:
                conns.discard(conn)
                if not conns:
                    del self.users[conn.user.id]
        conn.close()
        self.lobby_changed()

    def rename(self, uid: str, name: str) -> None:
        for conn in self.users.get(uid, ()):
            if conn.user:
                conn.user.name = name
        for room in self.rooms.values():
            m = room.member(uid)
            if m:
                m.name = name
                if room.status != "playing":
                    room.changed(schedule=False)

    # ---- lobby ------------------------------------------------------------------------
    def lobby_snapshot(self) -> dict:
        games: dict[str, dict] = {}
        rooms = []
        for room in self.rooms.values():
            entry = games.setdefault(room.game_id, {"players": 0, "rooms": 0})
            entry["players"] += room.humans_online()
            entry["rooms"] += 1
            if room.public and room.status != "playing" and len(room.members) < room.game_cls.max_players and room.humans_online():
                rooms.append(room.summary())
        rooms.sort(key=lambda r: -r["players"])
        return {"t": "lobby", "online": self.online(), "games": games, "rooms": rooms[:60]}

    def lobby_changed(self) -> None:
        if self._lobby_handle is not None:
            return
        try:
            loop = asyncio.get_running_loop()
        except RuntimeError:
            return
        self._lobby_handle = loop.call_later(0.4, self._flush_lobby)

    def _flush_lobby(self) -> None:
        self._lobby_handle = None
        if not self.lobby_subs:
            return
        data = dumps(self.lobby_snapshot())
        for conn in list(self.lobby_subs):
            conn.send(data)

    # ---- rooms ------------------------------------------------------------------------
    def new_code(self) -> str:
        rng = random.SystemRandom()
        for _ in range(100):
            code = "".join(rng.choice(CODE_ALPHABET) for _ in range(4))
            if code not in self.rooms:
                return code
        raise GameError("Could not allocate a room code; try again.")

    def create_room(self, conn: Conn, game_id: object, opts: object, public: object) -> Room:
        assert conn.user is not None
        game_cls = GAMES.get(game_id) if isinstance(game_id, str) else None
        if game_cls is None:
            raise GameError("Unknown game.")
        if conn.room is not None:
            conn.room.leave(conn, explicit=True)
        room = Room(self, self.new_code(), game_cls, conn.user, opts if isinstance(opts, dict) else {}, public is not False)
        self.rooms[room.code] = room
        room.join(conn)
        self.stat("tables", game_cls.id)
        return room

    def join_room(self, conn: Conn, code: object) -> Room:
        if not isinstance(code, str):
            raise GameError("Enter a room code.")
        room = self.rooms.get(code.strip().upper())
        if room is None:
            raise GameError("No room with that code. It may have closed.")
        if conn.room is not None and conn.room is not room:
            conn.room.leave(conn, explicit=True)
        room.join(conn)
        return room

    # ---- dispatch ---------------------------------------------------------------------
    def dispatch(self, conn: Conn, msg: dict) -> None:
        t = msg.get("t")
        room = conn.room
        try:
            if t == "ping":
                conn.send({"t": "pong", "now": time.time()})
            elif t == "lobby":
                conn.lobby = True
                self.lobby_subs.add(conn)
                conn.send(self.lobby_snapshot())
            elif t == "unlobby":
                conn.lobby = False
                self.lobby_subs.discard(conn)
            elif t == "create":
                self.create_room(conn, msg.get("game"), msg.get("opts"), msg.get("public", True))
            elif t == "join":
                self.join_room(conn, msg.get("code"))
            elif t == "leave":
                if room:
                    room.leave(conn, explicit=True)
                conn.send({"t": "left"})
            elif t == "name":
                name = clean_name(msg.get("name"))
                if not name:
                    raise GameError("Names are 2 to 20 characters.")
                assert conn.user is not None
                conn.user.name = name
                self.spawn(self.store.update_profile(conn.user.id, name=name))
                self.rename(conn.user.id, name)
                conn.send({"t": "me", "me": {"id": conn.user.id, "name": name, "guest": conn.user.guest}})
            elif room is None:
                raise GameError("Join a room first.")
            elif t == "act":
                room.act(conn, msg.get("a"))
            elif t == "chat":
                room.say(conn, msg.get("text"), msg.get("to"))
            elif t == "start":
                room.start(conn)
            elif t == "bot.add":
                room.add_bot(conn)
            elif t == "hurry":
                room.hurry(conn)
            elif t == "remove":
                room.remove_member(conn, str(msg.get("id")))
            elif t == "opts":
                room.set_options(conn, msg.get("opts") or {}, msg.get("public"))
            elif t == "rematch":
                room.rematch(conn)
            elif t == "sit":
                room.take_seat(conn)
            elif t == "stand":
                room.stand_up(conn)
            else:
                raise GameError("Unknown request.")
        except GameError as exc:
            conn.send({"t": "error", "message": str(exc), "req": t})
