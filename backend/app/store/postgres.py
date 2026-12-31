"""Postgres store (Supabase in production) using an asyncpg pool.

statement_cache_size=0 keeps it compatible with Supabase's connection pooler
in both session and transaction mode. Every match is written in a single
transaction, with the involved rating rows locked, so concurrent matches for
the same player cannot lose an update.
"""

from __future__ import annotations

import datetime as dt
import logging
from pathlib import Path

import asyncpg
import orjson

from .. import ratings
from . import MatchRecord, Store, apply_match, random_name

log = logging.getLogger("gg.store")
SCHEMA = (Path(__file__).with_name("schema.sql")).read_text()


def _ts(value: dt.datetime | None) -> float | None:
    return value.timestamp() if value else None


async def _init(conn: asyncpg.Connection) -> None:
    for name in ("json", "jsonb"):
        await conn.set_type_codec(
            name, encoder=lambda v: orjson.dumps(v).decode(), decoder=orjson.loads, schema="pg_catalog"
        )


class PostgresStore(Store):
    kind = "postgres"

    def __init__(self, dsn: str):
        self.dsn = dsn
        self.pool: asyncpg.Pool | None = None

    async def start(self) -> None:
        self.pool = await asyncpg.create_pool(
            self.dsn,
            min_size=1,
            max_size=6,
            statement_cache_size=0,
            command_timeout=15,
            init=_init,
        )
        async with self.pool.acquire() as conn:
            await conn.execute(SCHEMA)
        log.info("postgres store ready")

    async def close(self) -> None:
        if self.pool:
            await self.pool.close()

    @property
    def db(self) -> asyncpg.Pool:
        assert self.pool is not None, "store not started"
        return self.pool

    # ---- profiles ---------------------------------------------------------------
    @staticmethod
    def _profile(row: asyncpg.Record) -> dict:
        return {
            "id": str(row["id"]),
            "name": row["name"],
            "avatar": row["avatar"],
            "guest": row["guest"],
            "createdAt": _ts(row["created_at"]),
            "games": row["games"],
            "wins": row["wins"],
            "practice": row["practice"],
            "rating": ratings.display(row["mu"], row["sigma"]),
        }

    async def ensure_profile(self, pid: str, guest: bool, name: str | None) -> dict:
        row = await self.db.fetchrow(
            """
            insert into gg.profiles (id, name, guest) values ($1, $2, $3)
            on conflict (id) do update set guest = excluded.guest, last_seen = now()
            returning *
            """,
            pid,
            name or random_name(),
            guest,
        )
        return self._profile(row)

    async def get_profile(self, pid: str) -> dict | None:
        row = await self.db.fetchrow("select * from gg.profiles where id = $1", pid)
        return self._profile(row) if row else None

    async def update_profile(self, pid: str, name: str | None = None, avatar: str | None = None) -> dict | None:
        row = await self.db.fetchrow(
            """
            update gg.profiles
               set name = coalesce($2, name), avatar = coalesce($3, avatar)
             where id = $1
         returning *
            """,
            pid,
            name,
            avatar,
        )
        return self._profile(row) if row else None

    # ---- matches ----------------------------------------------------------------
    async def record_match(self, rec: MatchRecord) -> dict[str, dict]:
        human_ids = sorted({p.id for p in rec.humans if p.id})
        async with self.db.acquire() as conn, conn.transaction():
            prof_rows = await conn.fetch(
                "select id, mu, sigma from gg.profiles where id = any($1::uuid[]) order by id for update",
                human_ids,
            )
            stat_rows = await conn.fetch(
                """
                select player_id, mu, sigma from gg.player_game_stats
                 where game_id = $1 and player_id = any($2::uuid[])
                 order by player_id for update
                """,
                rec.game_id,
                human_ids,
            )
            overall = {str(r["id"]): (r["mu"], r["sigma"]) for r in prof_rows}
            game_r = {str(r["player_id"]): (r["mu"], r["sigma"]) for r in stat_rows}
            updates = apply_match(rec, game_r, overall)

            match_id = await conn.fetchval(
                """
                insert into gg.matches (game_id, room_code, started_at, ended_at, rated, player_count, summary)
                values ($1, $2, to_timestamp($3), to_timestamp($4), $5, $6, $7) returning id
                """,
                rec.game_id,
                rec.code,
                rec.started_at,
                rec.ended_at,
                rec.rated,
                len(rec.players),
                rec.summary,
            )
            await conn.executemany(
                """
                insert into gg.match_players
                  (match_id, seat, player_id, name, bot, rank, score, won, rating_before, rating_after)
                values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                """,
                [
                    (
                        match_id,
                        p.seat,
                        p.id if not p.bot else None,
                        p.name,
                        p.bot,
                        p.rank,
                        float(p.score),
                        p.won,
                        updates.get(p.id or "", {}).get("before"),
                        updates.get(p.id or "", {}).get("after"),
                    )
                    for p in rec.players
                ],
            )
            stat_args, prof_args = [], []
            for p in rec.humans:
                assert p.id
                u = updates.get(p.id)
                g_mu, g_sigma = u["game"] if u else game_r.get(p.id, (ratings.MU, ratings.SIGMA))
                o_mu, o_sigma = u["overall"] if u else overall.get(p.id, (ratings.MU, ratings.SIGMA))
                played, wins, practice = (1, int(p.won), 0) if rec.rated else (0, 0, 1)
                stat_args.append((p.id, rec.game_id, played, wins, practice, float(p.score), g_mu, g_sigma))
                prof_args.append((p.id, played, wins, practice, o_mu, o_sigma))
            if stat_args:
                await conn.executemany(
                    """
                    insert into gg.player_game_stats
                      (player_id, game_id, played, wins, practice, best_score, mu, sigma, last_played)
                    values ($1, $2, $3, $4, $5, $6, $7, $8, now())
                    on conflict (player_id, game_id) do update set
                      played = gg.player_game_stats.played + excluded.played,
                      wins = gg.player_game_stats.wins + excluded.wins,
                      practice = gg.player_game_stats.practice + excluded.practice,
                      best_score = greatest(gg.player_game_stats.best_score, excluded.best_score),
                      mu = excluded.mu,
                      sigma = excluded.sigma,
                      last_played = now()
                    """,
                    stat_args,
                )
                await conn.executemany(
                    """
                    update gg.profiles
                       set games = games + $2, wins = wins + $3, practice = practice + $4,
                           mu = $5, sigma = $6, last_seen = now()
                     where id = $1
                    """,
                    prof_args,
                )
        return updates

    # ---- reads ------------------------------------------------------------------
    async def leaderboard(self, game_id: str | None, limit: int = 50) -> list[dict]:
        if game_id:
            rows = await self.db.fetch(
                """
                select p.id, p.name, p.avatar, p.guest, s.played, s.wins, s.mu, s.sigma
                  from gg.player_game_stats s join gg.profiles p on p.id = s.player_id
                 where s.game_id = $1 and s.played > 0
                 order by (s.mu - 3 * s.sigma) desc
                 limit $2
                """,
                game_id,
                limit,
            )
            played_key = "played"
        else:
            rows = await self.db.fetch(
                """
                select id, name, avatar, guest, games, wins, mu, sigma from gg.profiles
                 where games > 0 order by (mu - 3 * sigma) desc limit $1
                """,
                limit,
            )
            played_key = "games"
        return [
            {
                "id": str(r["id"]),
                "name": r["name"],
                "avatar": r["avatar"],
                "guest": r["guest"],
                "played": r[played_key],
                "wins": r["wins"],
                "rating": ratings.display(r["mu"], r["sigma"]),
            }
            for r in rows
        ]

    async def player_stats(self, pid: str) -> dict | None:
        prof = await self.get_profile(pid)
        if not prof:
            return None
        rows = await self.db.fetch(
            """
            select game_id, played, wins, practice, best_score, mu, sigma, last_played
              from gg.player_game_stats where player_id = $1 order by last_played desc nulls last
            """,
            pid,
        )
        games = [
            {
                "game": r["game_id"],
                "played": r["played"],
                "wins": r["wins"],
                "practice": r["practice"],
                "best": r["best_score"],
                "rating": ratings.display(r["mu"], r["sigma"]),
                "lastPlayed": _ts(r["last_played"]),
            }
            for r in rows
        ]
        return {"profile": prof, "games": games, "recent": await self.recent_matches(20, pid=pid)}

    async def recent_matches(self, limit: int = 20, game_id: str | None = None, pid: str | None = None) -> list[dict]:
        rows = await self.db.fetch(
            """
            with picked as (
              select m.id from gg.matches m
               where ($2::text is null or m.game_id = $2)
                 and ($3::uuid is null or exists (
                       select 1 from gg.match_players x where x.match_id = m.id and x.player_id = $3))
               order by m.ended_at desc limit $1
            )
            select m.id, m.game_id, m.ended_at, m.rated,
                   json_agg(json_build_object(
                     'seat', mp.seat, 'id', mp.player_id, 'name', mp.name, 'bot', mp.bot,
                     'rank', mp.rank, 'score', mp.score, 'won', mp.won,
                     'before', mp.rating_before, 'after', mp.rating_after)
                     order by mp.rank, mp.seat) as players
              from picked join gg.matches m on m.id = picked.id
              join gg.match_players mp on mp.match_id = m.id
             group by m.id order by m.ended_at desc
            """,
            limit,
            game_id,
            pid,
        )
        return [
            {
                "id": r["id"],
                "game": r["game_id"],
                "endedAt": _ts(r["ended_at"]),
                "rated": r["rated"],
                "players": r["players"],
            }
            for r in rows
        ]

    # ---- site statistics ----------------------------------------------------------
    async def record_usage(self, visits: list[tuple], counts: list[tuple], peaks: list[tuple]) -> None:
        async with self.db.acquire() as conn, conn.transaction():
            if visits:
                await conn.executemany(
                    """
                    insert into gg.visits (day, visitor, path, views, referrer, device)
                    values ($1, $2, $3, $4, $5, $6)
                    on conflict (day, visitor, path) do update
                      set views = gg.visits.views + excluded.views,
                          referrer = coalesce(gg.visits.referrer, excluded.referrer)
                    """,
                    visits,
                )
            if counts:
                await conn.executemany(
                    """
                    insert into gg.usage_daily (day, game_id, metric, value) values ($1, $2, $3, $4)
                    on conflict (day, game_id, metric) do update set value = gg.usage_daily.value + excluded.value
                    """,
                    counts,
                )
            if peaks:
                await conn.executemany(
                    """
                    insert into gg.online_daily (day, peak, at) values ($1, $2, $3)
                    on conflict (day) do update
                      set at = case when excluded.peak > gg.online_daily.peak then excluded.at else gg.online_daily.at end,
                          peak = greatest(gg.online_daily.peak, excluded.peak)
                    """,
                    peaks,
                )
            # Visits are the only table that grows with traffic; keep about a year of it.
            await conn.execute("delete from gg.visits where day < current_date - 400")

    async def usage_stats(self, since: dt.date) -> dict:
        async with self.db.acquire() as conn:
            daily = await conn.fetch(
                """
                select day, count(distinct visitor) as visitors, sum(views)::bigint as views
                from gg.visits where day >= $1 group by day order by day
                """,
                since,
            )
            pages = await conn.fetch(
                """
                select path, sum(views)::bigint as views, count(*) as visitors
                from gg.visits where day >= $1 group by path order by views desc limit 30
                """,
                since,
            )
            refs = await conn.fetch(
                """
                select referrer as host, count(distinct (day, visitor)) as visitors
                from gg.visits where day >= $1 and referrer is not null
                group by referrer order by visitors desc limit 20
                """,
                since,
            )
            devices = await conn.fetch(
                """
                select device, count(*) as n from (
                  select distinct on (day, visitor) day, visitor, coalesce(device, 'desktop') as device
                  from gg.visits where day >= $1
                ) v group by device
                """,
                since,
            )
            usage = await conn.fetch("select day, game_id, metric, value from gg.usage_daily where day >= $1", since)
            peaks = await conn.fetch("select day, peak, at from gg.online_daily where day >= $1", since)
            players = await conn.fetch(
                """
                select (created_at at time zone 'utc')::date as day, guest, count(*) as n
                from gg.profiles where created_at >= $1 group by 1, 2
                """,
                dt.datetime.combine(since, dt.time(), dt.UTC),
            )
            totals = await conn.fetchrow(
                """
                select (select count(*) from gg.profiles) as players,
                       (select count(*) from gg.profiles where not guest) as accounts,
                       (select count(*) from gg.matches) as matches
                """
            )
        return {
            "daily": [{"day": r["day"], "visitors": r["visitors"], "views": r["views"]} for r in daily],
            "pages": [{"path": r["path"], "views": r["views"], "visitors": r["visitors"]} for r in pages],
            "referrers": [{"host": r["host"], "visitors": r["visitors"]} for r in refs],
            "devices": {r["device"]: r["n"] for r in devices},
            "usage": [(r["day"], r["game_id"], r["metric"], r["value"]) for r in usage],
            "peaks": [(r["day"], r["peak"], r["at"]) for r in peaks],
            "players": [(r["day"], r["guest"], r["n"]) for r in players],
            "totals": dict(totals),
        }
