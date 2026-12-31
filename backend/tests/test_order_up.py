import pytest

from app.games.base import GameError
from app.games.order_up import OrderUp, bins_for

from .harness import make, play_out


def test_ranges_fit_the_table():
    assert [(b["lo"], b["hi"], b["points"]) for b in bins_for(11)] == [(1, 1, 5), (2, 3, 3), (4, 6, 2), (7, 10, 1), (11, 11, 4)]
    assert [(b["lo"], b["hi"], b["points"]) for b in bins_for(5)] == [(1, 1, 5), (2, 3, 3), (4, 4, 2), (5, 5, 4)]


def test_orders_calls_and_scoring():
    g = make(OrderUp, 6)
    dishes = ["noodles", "noodles", "noodles", "dumplings", "dumplings", "curry"]
    with pytest.raises(GameError):
        g.act(0, {"type": "call", "bin": 0}, 1)  # orders first
    for p, d in enumerate(dishes):
        g.act(p, {"type": "order", "dish": d}, 1)
    assert g.phase == "table"
    calls = [1, 1, 2, 2, 1, 0]  # 2-3, 2-3, 4-6 (wrong), 4-6 (wrong), 2-3 (right), alone (right)
    for p, b in enumerate(calls):
        g.act(p, {"type": "call", "bin": b}, 2)
    assert g.view(0)["calls"] == calls
    for p in range(6):
        g.act(p, {"type": "ready"}, 3)
    assert g.points == [3, 3, 0, 0, 3, 5] and g.round == 2 and g.phase == "order"
    assert g.history[0]["orders"] == dishes


def test_showing_and_one_fake():
    g = make(OrderUp, 5)
    for p in range(5):
        g.act(p, {"type": "order", "dish": "curry"}, 1)
    g.act(0, {"type": "show", "target": 1}, 2)
    g.act(0, {"type": "show", "target": 2, "fake": "noodles"}, 2)
    assert g.heard[1] == {0: "curry"} and g.heard[2] == {0: "noodles"}
    assert g.view(2)["me"]["heard"] == {"0": "noodles"} and g.view(0)["me"]["fakeUsed"]
    with pytest.raises(GameError):
        g.act(0, {"type": "show", "target": 3, "fake": "dumplings"}, 2)
    with pytest.raises(GameError):
        g.act(0, {"type": "show", "target": 0}, 2)


def test_timeouts_run_the_whole_game():
    g = make(OrderUp, 7, opts={"rounds": 3})
    for _ in range(20):
        if g.finished:
            break
        g.timeout(g.deadline + 0.01)
    assert g.finished and len(g.history) == 3


def test_bots_finish():
    for n in (5, 8, 12):
        for seed in range(3):
            assert play_out(OrderUp, n, seed).finished
