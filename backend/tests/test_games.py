"""Every registered game must play to a valid end with bots, many times."""

from __future__ import annotations

import pytest

from app.games import ALL

from .harness import play_out


def counts(game_cls):
    lo, hi = game_cls.min_players, game_cls.max_players
    return sorted({lo, hi, (lo + hi) // 2})


@pytest.mark.parametrize("game_cls", ALL, ids=lambda g: g.id)
def test_bots_finish_every_game(game_cls):
    for n in counts(game_cls):
        for seed in range(12):
            play_out(game_cls, n, seed)


@pytest.mark.parametrize("game_cls", ALL, ids=lambda g: g.id)
def test_timeouts_alone_finish_every_game(game_cls):
    """With nobody acting, timers must still carry the game to its end."""
    from .harness import make

    for n in counts(game_cls):
        g = make(game_cls, n, seed=3)
        now = 1000.0
        for _ in range(5000):
            if g.finished:
                break
            assert g.deadline is not None, f"{game_cls.id}: waiting without a timer"
            now = g.deadline + 0.01
            g.timeout(now)
        assert g.finished, f"{game_cls.id} did not finish on timeouts alone"


def test_meta_has_ids():
    ids = [g.id for g in ALL]
    assert len(ids) == len(set(ids))
    assert all(ids)
