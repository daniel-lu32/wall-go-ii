"""In-process store for development and tests. Data is lost on restart."""

from __future__ import annotations

import time

from .. import ratings
from . import MatchRecord, Store, apply_match, random_name


def _iso(ts: float) -> float:
    return round(ts, 3)


class MemoryStore(Store):
    kind = "memory"

    def __init__(self) -> None:
        self.profiles: dict[str, dict] = {}
        self.stats: dict[tuple[str, str], dict] = {}
        self.matches: list[dict] = []

    async def ensure_profile(self, pid: str, guest: bool, name: str | None) -> dict:
        p = self.profiles.get(pid)
        if p is None:
            p = {
                "id": pid,
                "name": name or random_name(),
                "avatar": None,
                "guest": guest,
                "createdAt": _iso(time.time()),
                "games": 0,
                "wins": 0,
                "practice": 0,
                "mu": ratings.MU,
                "sigma": ratings.SIGMA,
            }
            self.profiles[pid] = p
        else:
            p["guest"] = guest
        return self._public(p)

    def _public(self, p: dict) -> dict:
        out = {k: v for k, v in p.items() if k not in ("mu", "sigma")}
        out["rating"] = ratings.display(p["mu"], p["sigma"])
        return out

    async def get_profile(self, pid: str) -> dict | None:
        p = self.profiles.get(pid)
        return self._public(p) if p else None

    async def update_profile(self, pid: str, name: str | None = None, avatar: str | None = None) -> dict | None:
        p = self.profiles.get(pid)
        if not p:
            return None
        if name:
            p["name"] = name
        if avatar is not None:
            p["avatar"] = avatar
        return self._public(p)

    async def record_match(self, rec: MatchRecord) -> dict[str, dict]:
        game_r = {
            pid: (s["mu"], s["sigma"])
            for (pid, gid), s in self.stats.items()
            if gid == rec.game_id
        }
        overall = {pid: (p["mu"], p["sigma"]) for pid, p in self.profiles.items()}
        updates = apply_match(rec, game_r, overall)
        players = []
        for mp in rec.players:
            u = updates.get(mp.id or "")
            players.append(
                {
                    "seat": mp.seat,
                    "id": mp.id,
                    "name": mp.name,
                    "bot": mp.bot,
                    "rank": mp.rank,
                    "score": mp.score,
                    "won": mp.won,
                    "before": u["before"] if u else None,
                    "after": u["after"] if u else None,
                }
            )
            if mp.bot or not mp.id:
                continue
            key = (mp.id, rec.game_id)
            s = self.stats.setdefault(
                key,
                {"played": 0, "wins": 0, "practice": 0, "best": None, "mu": ratings.MU, "sigma": ratings.SIGMA, "last": None},
            )
            prof = self.profiles.get(mp.id)
            if rec.rated:
                s["played"] += 1
                s["wins"] += int(mp.won)
                s["mu"], s["sigma"] = u["game"]
                if prof:
                    prof["games"] += 1
                    prof["wins"] += int(mp.won)
                    prof["mu"], prof["sigma"] = u["overall"]
            else:
                s["practice"] += 1
                if prof:
                    prof["practice"] += 1
            s["best"] = mp.score if s["best"] is None else max(s["best"], mp.score)
            s["last"] = rec.ended_at
        players.sort(key=lambda r: (r["rank"], r["seat"]))
        self.matches.append(
            {
                "id": len(self.matches) + 1,
                "game": rec.game_id,
                "endedAt": _iso(rec.ended_at),
                "rated": rec.rated,
                "players": players,
            }
        )
        return updates

    async def leaderboard(self, game_id: str | None, limit: int = 50) -> list[dict]:
        rows = []
        if game_id:
            for (pid, gid), s in self.stats.items():
                if gid != game_id or s["played"] == 0:
                    continue
                p = self.profiles.get(pid, {})
                rows.append(
                    {
                        "id": pid,
                        "name": p.get("name", "?"),
                        "avatar": p.get("avatar"),
                        "guest": p.get("guest", True),
                        "played": s["played"],
                        "wins": s["wins"],
                        "rating": ratings.display(s["mu"], s["sigma"]),
                    }
                )
        else:
            for p in self.profiles.values():
                if p["games"] == 0:
                    continue
                rows.append(
                    {
                        "id": p["id"],
                        "name": p["name"],
                        "avatar": p["avatar"],
                        "guest": p["guest"],
                        "played": p["games"],
                        "wins": p["wins"],
                        "rating": ratings.display(p["mu"], p["sigma"]),
                    }
                )
        rows.sort(key=lambda r: -r["rating"])
        return rows[:limit]

    async def player_stats(self, pid: str) -> dict | None:
        p = self.profiles.get(pid)
        if not p:
            return None
        games = [
            {
                "game": gid,
                "played": s["played"],
                "wins": s["wins"],
                "practice": s["practice"],
                "best": s["best"],
                "rating": ratings.display(s["mu"], s["sigma"]),
                "lastPlayed": s["last"],
            }
            for (owner, gid), s in self.stats.items()
            if owner == pid
        ]
        games.sort(key=lambda g: -(g["lastPlayed"] or 0))
        return {
            "profile": self._public(p),
            "games": games,
            "recent": await self.recent_matches(20, pid=pid),
        }

    async def recent_matches(self, limit: int = 20, game_id: str | None = None, pid: str | None = None) -> list[dict]:
        out = []
        for m in reversed(self.matches):
            if game_id and m["game"] != game_id:
                continue
            if pid and not any(pl["id"] == pid for pl in m["players"]):
                continue
            out.append(m)
            if len(out) >= limit:
                break
        return out
