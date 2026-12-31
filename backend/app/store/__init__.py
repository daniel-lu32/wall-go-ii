"""Persistence: player profiles, match history, per-game stats and ratings.

MemoryStore keeps everything in process (development and tests).
PostgresStore writes to Postgres (Supabase in production) when DATABASE_URL is
set. Both follow the same interface, and both compute ratings the same way in
`apply_match`, so behaviour matches between environments.
"""

from __future__ import annotations

import datetime as dt

import random
from dataclasses import dataclass, field

from .. import ratings
from ..settings import Settings

ADJECTIVES = [
    "Quiet", "Clever", "Sly", "Bold", "Lucky", "Patient", "Swift", "Silent", "Cunning", "Steady",
    "Gentle", "Wry", "Brave", "Shrewd", "Calm", "Nimble", "Keen", "Daring", "Merry", "Stoic",
]
NOUNS = [
    "Heron", "Fox", "Owl", "Lynx", "Raven", "Otter", "Badger", "Falcon", "Hare", "Wolf",
    "Magpie", "Stag", "Marten", "Crane", "Viper", "Bison", "Kestrel", "Ibis", "Mole", "Tiger",
]


def random_name(rng: random.Random | None = None) -> str:
    r = rng or random
    return f"{r.choice(ADJECTIVES)} {r.choice(NOUNS)}"


def clean_name(raw: object) -> str | None:
    if not isinstance(raw, str):
        return None
    name = " ".join("".join(ch for ch in raw if ch.isprintable()).split())
    if not 2 <= len(name) <= 20:
        return None
    return name


@dataclass
class MatchPlayer:
    seat: int
    id: str | None
    name: str
    bot: bool
    rank: int
    score: float
    won: bool


@dataclass
class MatchRecord:
    game_id: str
    code: str
    started_at: float
    ended_at: float
    players: list[MatchPlayer]
    summary: dict = field(default_factory=dict)

    @property
    def humans(self) -> list[MatchPlayer]:
        return [p for p in self.players if not p.bot and p.id]

    @property
    def rated(self) -> bool:
        return len(self.humans) >= 2


def apply_match(
    rec: MatchRecord,
    game_ratings: dict[str, tuple[float, float]],
    overall: dict[str, tuple[float, float]],
) -> dict[str, dict]:
    """Return per-player updates: new game/overall (mu, sigma) and display deltas."""
    humans = rec.humans
    out: dict[str, dict] = {}
    if rec.rated:
        ranks = ratings.dense_ranks([p.rank for p in humans])
        g_old = [game_ratings.get(p.id, (ratings.MU, ratings.SIGMA)) for p in humans]
        o_old = [overall.get(p.id, (ratings.MU, ratings.SIGMA)) for p in humans]
        g_new = ratings.rate(g_old, ranks)
        o_new = ratings.rate(o_old, ranks)
        for p, go, gn, oo, on in zip(humans, g_old, g_new, o_old, o_new):
            out[p.id] = {
                "game": gn,
                "overall": on,
                "before": ratings.display(*go),
                "after": ratings.display(*gn),
            }
    return out


class Store:
    kind = "base"

    async def start(self) -> None: ...
    async def close(self) -> None: ...

    async def ensure_profile(self, pid: str, guest: bool, name: str | None) -> dict:
        raise NotImplementedError

    async def get_profile(self, pid: str) -> dict | None:
        raise NotImplementedError

    async def update_profile(self, pid: str, name: str | None = None, avatar: str | None = None) -> dict | None:
        raise NotImplementedError

    async def record_match(self, rec: MatchRecord) -> dict[str, dict]:
        raise NotImplementedError

    async def leaderboard(self, game_id: str | None, limit: int = 50) -> list[dict]:
        raise NotImplementedError

    async def player_stats(self, pid: str) -> dict | None:
        raise NotImplementedError

    async def recent_matches(self, limit: int = 20, game_id: str | None = None, pid: str | None = None) -> list[dict]:
        raise NotImplementedError

    # ---- site statistics (see app/analytics.py) ------------------------------------
    async def record_usage(self, visits: list[tuple], counts: list[tuple], peaks: list[tuple]) -> None:
        """Add one batch: visits (day, visitor, path, views, referrer, device), counts
        (day, game_id, metric, amount) and online peaks (day, peak, at)."""
        raise NotImplementedError

    async def usage_stats(self, since: dt.date) -> dict:
        """Raw aggregates from `since` (a UTC day) on, for analytics.build_report."""
        raise NotImplementedError


def make_store(settings: Settings) -> Store:
    if settings.database_url:
        from .postgres import PostgresStore

        return PostgresStore(settings.database_url)
    from .memory import MemoryStore

    return MemoryStore()
