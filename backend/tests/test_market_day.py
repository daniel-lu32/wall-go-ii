import pytest

from app.games.base import GameError
from app.games.market_day import MarketDay

from .harness import make, play_out


def test_stalls_are_balanced_pairs():
    for n in (5, 8, 13):
        for seed in range(5):
            g = make(MarketDay, n, seed=seed)
            assert all(len(set(s)) == 2 for s in g.stalls)
            counts = [len(g.sellers(k)) for k in g.kinds]
            assert max(counts) - min(counts) <= 1 and sum(counts) == 2 * n


def test_cheapest_stall_sells_and_ties_split():
    g = make(MarketDay, 5)
    g.kinds = ["apples", "pears", "grapes"]
    g.stalls = [["apples", "pears"], ["apples", "grapes"], ["apples", "pears"], ["pears", "grapes"], ["apples", "grapes"]]
    plan = {0: (3, 5), 1: (3, 4), 2: (4, 2), 3: (2, 5), 4: (5, 4)}
    for p, (a, b) in plan.items():
        for f, price in zip(g.stalls[p], (a, b)):
            g.act(p, {"type": "price", "fruit": f, "price": price}, 1)
    with pytest.raises(GameError):
        g.act(0, {"type": "price", "fruit": "grapes", "price": 1}, 1)
    g.act(3, {"type": "secret", "fruit": "pears"}, 1)
    for p in range(5):
        g.act(p, {"type": "lock"}, 2)
    # apples: 4 sellers, 0 and 1 tie at $3 -> $12 split; pears: 3 sellers, 2 and 3 tie at $2 -> $6 split;
    # grapes: 3 sellers, 1 and 4 tie at $4 -> $12 split
    assert g.money == [600, 600 + 600, 300, 300, 600]
    v = g.view(0)
    pears = next(s for s in v["history"][0]["sales"] if s["kind"] == "pears")
    assert pears["prices"]["3"] is None and pears["hiddenWin"] and pears["winners"] == [2]
    assert g.view(3)["history"][0]["sales"][1]["prices"]["3"] == 2
    assert v["money"] is None and v["me"]["money"] == 600


def test_swap_once_and_lock_rules():
    g = make(MarketDay, 5)
    a, b = g.stalls[0]
    other = next(k for k in g.kinds if k not in g.stalls[0])
    g.act(0, {"type": "swap", "old": a, "new": other}, 1)
    assert other in g.stalls[0] and a not in g.stalls[0]
    with pytest.raises(GameError):
        g.act(0, {"type": "swap", "old": b, "new": a}, 1)
    g.act(0, {"type": "lock"}, 1)
    with pytest.raises(GameError):
        g.act(0, {"type": "price", "fruit": b, "price": 1}, 1)
    g.act(0, {"type": "unlock"}, 1)
    g.act(0, {"type": "price", "fruit": b, "price": 1}, 1)


def test_four_rounds_then_close():
    g = make(MarketDay, 6)
    for _ in range(4):
        g.timeout(g.deadline + 0.01)
    assert g.finished and len(g.history) == 4 and g.view(0)["money"] is not None


def test_bots_finish():
    for n in (5, 9, 13):
        for seed in range(3):
            assert play_out(MarketDay, n, seed).finished
