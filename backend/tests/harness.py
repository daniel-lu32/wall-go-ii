"""Play any game to the end with bots, checking invariants along the way."""

from __future__ import annotations

import random

import orjson

from app.games.base import Game, GameError, Seat


def make(game_cls: type[Game], n: int, seed: int = 0, opts: dict | None = None, now: float = 1000.0) -> Game:
    seats = [Seat(i, f"p{i}", f"P{i}", bot=False) for i in range(n)]
    return game_cls(seats, opts or {}, random.Random(seed), now=now)


def play_out(game_cls: type[Game], n: int, seed: int = 0, opts: dict | None = None, max_steps: int = 20000) -> Game:
    rng = random.Random(seed + 1)
    now = 1000.0
    g = make(game_cls, n, seed, opts, now)
    steps = 0
    while not g.finished:
        steps += 1
        assert steps < max_steps, f"{game_cls.id}: no end after {max_steps} steps"
        waiting = g.awaiting()
        acted = False
        for seat in rng.sample(waiting, len(waiting)):
            action = g.bot_action(seat)
            if action is None:
                continue
            try:
                g.act(seat, action, now)
            except GameError as exc:  # a bot must never propose an illegal move
                raise AssertionError(f"{game_cls.id}: bot move {action} rejected: {exc}") from exc
            acted = True
            now += 0.5
            break
        if not acted:
            assert g.deadline is not None, f"{game_cls.id}: stuck (waiting on {waiting}, no timer)"
            now = max(now, g.deadline) + 0.01
            g.timeout(now)
        for seat in [*range(n), None]:
            orjson.dumps(g.view(seat))
    results = g.results()
    assert sorted(r["seat"] for r in results) == list(range(n))
    assert all(r["rank"] >= 1 for r in results)
    assert any(r["rank"] == 1 for r in results)
    orjson.dumps(results)
    return g
