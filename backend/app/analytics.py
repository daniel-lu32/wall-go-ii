"""Anonymous visitor and usage counts.

Page views arrive as small beacons from the site; game activity is counted by
the hub. Both are summed in memory and written to the store about once a
minute in a single batch, so a busy minute costs a few upserts rather than a
write per click.

Visitors are identified by a keyed hash of (day, address, browser) that
changes every day: daily visitor counts work, but nothing links one day to the
next, and no address or cookie is ever stored. Browsers that send Do Not Track
or Global Privacy Control never send the beacon at all.
"""

from __future__ import annotations

import datetime as dt
import hashlib
import hmac
import re
import time
from collections import Counter
from urllib.parse import urlsplit

BOTS = re.compile(r"bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|python|wget|http", re.I)
MOBILE = re.compile(r"mobi|android|iphone|ipad|ipod", re.I)
SECTIONS = {"room", "leaderboard", "about", "profile", "stats"}
KEEP_DAYS = 400


def utc_day(now: float | None = None) -> dt.date:
    return dt.datetime.fromtimestamp(now if now is not None else time.time(), dt.UTC).date()


class Analytics:
    def __init__(self, secret: str, games: set[str]):
        self._key = hashlib.sha256(b"gg-visits|" + secret.encode()).digest()
        self.games = games
        # (day, visitor, path) -> [views, referrer, device]
        self.visits: dict[tuple[dt.date, str, str], list] = {}
        # (day, game_id or "", metric) -> amount
        self.counts: Counter[tuple[dt.date, str, str]] = Counter()
        # day -> (peak players online, when)
        self.peaks: dict[dt.date, tuple[int, dt.datetime]] = {}

    # ---- page views -----------------------------------------------------------------
    def page(self, raw: object) -> str | None:
        """Fold a URL path into a short, known page name (None to ignore it)."""
        if not isinstance(raw, str) or not raw.startswith("/") or len(raw) > 300:
            return None
        path = urlsplit(raw).path.rstrip("/") or "/"
        parts = path.split("/")[1:]
        if path == "/":
            return "/"
        if parts[0] == "games":
            if len(parts) == 1:
                return "/games"
            return f"/games/{parts[1]}" if parts[1] in self.games else None
        if parts[0] in SECTIONS:
            return f"/{parts[0]}"
        return "/other"

    @staticmethod
    def referrer_host(raw: object, own_host: str | None) -> str | None:
        if not isinstance(raw, str) or not raw or len(raw) > 500:
            return None
        try:
            host = (urlsplit(raw).hostname or "").lower()
        except ValueError:
            return None
        if host.startswith("www."):
            host = host[4:]
        if not host or host == own_host or host in ("localhost", "127.0.0.1"):
            return None
        return host[:80]

    def visitor(self, day: dt.date, ip: str, ua: str) -> str:
        msg = f"{day.isoformat()}|{ip}|{ua}".encode()
        return hmac.new(self._key, msg, hashlib.sha256).hexdigest()[:16]

    def track(self, path: object, referrer: object, ua: str, ip: str, own_host: str | None = None, now: float | None = None) -> bool:
        """Count one page view. Returns False when it was ignored."""
        page = self.page(path)
        if page is None or not ua or BOTS.search(ua):
            return False
        day = utc_day(now)
        key = (day, self.visitor(day, ip, ua), page)
        row = self.visits.get(key)
        if row is None:
            if len(self.visits) > 200_000:  # a flood: drop rather than grow without bound
                return False
            row = self.visits[key] = [0, None, "mobile" if MOBILE.search(ua) else "desktop"]
        row[0] += 1
        if row[1] is None:
            row[1] = self.referrer_host(referrer, own_host)
        return True

    # ---- usage ----------------------------------------------------------------------
    def count(self, metric: str, game: str = "", amount: int = 1, now: float | None = None) -> None:
        if amount:
            self.counts[(utc_day(now), game, metric)] += int(amount)

    def online(self, players: int, now: float | None = None) -> None:
        t = now if now is not None else time.time()
        day = utc_day(t)
        best = self.peaks.get(day)
        if best is None or players > best[0]:
            self.peaks[day] = (players, dt.datetime.fromtimestamp(t, dt.UTC))

    # ---- flushing -------------------------------------------------------------------
    def drain(self) -> tuple[list[tuple], list[tuple], list[tuple]]:
        """Hand over everything counted since the last drain, as rows for the store."""
        visits = [(d, v, p, row[0], row[1], row[2]) for (d, v, p), row in self.visits.items()]
        counts = [(d, g, m, n) for (d, g, m), n in self.counts.items() if n]
        peaks = [(d, n, at) for d, (n, at) in self.peaks.items()]
        self.visits, self.counts = {}, Counter()
        today = utc_day()
        self.peaks = {d: v for d, v in self.peaks.items() if d == today}
        return visits, counts, peaks

    def pending(self) -> bool:
        return bool(self.visits or self.counts or self.peaks)

    def restore(self, visits: list[tuple], counts: list[tuple], peaks: list[tuple]) -> None:
        """Put back a batch the store failed to save, so it goes out with the next one."""
        for day, visitor, path, views, ref, device in visits:
            row = self.visits.setdefault((day, visitor, path), [0, ref, device])
            row[0] += views
        for day, game, metric, amount in counts:
            self.counts[(day, game, metric)] += amount
        for day, peak, at in peaks:
            best = self.peaks.get(day)
            if best is None or peak > best[0]:
                self.peaks[day] = (peak, at)


GAME_METRICS = ("tables", "games", "practice", "multiplayer", "finished", "seconds", "seats_human", "seats_bot", "skips", "chat")


def build_report(raw: dict, since: dt.date, days: int, names: dict[str, str]) -> dict:
    """Shape the store's raw aggregates into the stats page's report."""
    usage: Counter[tuple[dt.date, str, str]] = Counter()
    for day, game, metric, amount in raw["usage"]:
        usage[(day, game, metric)] += amount
    visits = {r["day"]: r for r in raw["daily"]}
    peaks = {day: (n, at) for day, n, at in raw["peaks"]}
    joined: Counter[tuple[dt.date, bool]] = Counter({(d, bool(g)): n for d, g, n in raw["players"]})

    per_day: dict[dt.date, Counter] = {}
    per_game: dict[str, Counter] = {}
    for (day, game, metric), amount in usage.items():
        if game:
            per_game.setdefault(game, Counter())[metric] += amount
            per_day.setdefault(day, Counter())[metric] += amount
        else:
            per_day.setdefault(day, Counter())[metric] += amount

    daily = []
    for i in range(days):
        day = since + dt.timedelta(days=i)
        u = per_day.get(day, Counter())
        v = visits.get(day, {})
        daily.append(
            {
                "day": day.isoformat(),
                "visitors": int(v.get("visitors", 0)),
                "views": int(v.get("views", 0)),
                "games": u["games"],
                "finished": u["finished"],
                "sessions": u["sessions"],
                "newGuests": joined[(day, True)],
                "newAccounts": joined[(day, False)],
                "peak": peaks.get(day, (0, None))[0],
            }
        )
    games = sorted(
        (
            {
                "id": g,
                "name": names.get(g, g),
                **{m: c[m] for m in GAME_METRICS if m != "seconds"},
                "minutes": round(c["seconds"] / 60, 1),
                "avgMinutes": round(c["seconds"] / 60 / c["finished"], 1) if c["finished"] else None,
            }
            for g, c in per_game.items()
        ),
        key=lambda r: (-r["games"], -r["tables"], r["name"]),
    )
    best_peak = max(raw["peaks"], key=lambda r: r[1], default=None)
    totals = {
        "visits": sum(r["visitors"] for r in daily),
        "views": sum(r["views"] for r in daily),
        "games": sum(r["games"] for r in daily),
        "finished": sum(r["finished"] for r in daily),
        "practice": sum(g["practice"] for g in games),
        "multiplayer": sum(g["multiplayer"] for g in games),
        "playMinutes": round(sum(g["minutes"] for g in games)),
        "newGuests": sum(r["newGuests"] for r in daily),
        "newAccounts": sum(r["newAccounts"] for r in daily),
        "peak": best_peak[1] if best_peak else 0,
        "peakAt": best_peak[2].isoformat() if best_peak else None,
    }
    return {
        "since": since.isoformat(),
        "days": days,
        "daily": daily,
        "games": games,
        "pages": [{**p, "views": int(p["views"]), "visitors": int(p["visitors"])} for p in raw["pages"]],
        "referrers": [{"host": r["host"], "visitors": int(r["visitors"])} for r in raw["referrers"]],
        "devices": {k: int(v) for k, v in raw["devices"].items()},
        "totals": totals,
        "allTime": {k: int(v) for k, v in raw["totals"].items()},
    }
