import pytest

from app.games.base import GameError
from app.games.color_brokers import ColorBrokers

from .harness import make, play_out


def test_secret_pairs():
    g = make(ColorBrokers, 6)
    assert sorted(len(t) for t in g.teams) == [2, 2, 2]
    p = g.teams[0][0]
    assert g.view(p)["partners"] == [g.teams[0][1]] and g.view(p)["teams"] is None
    g5 = make(ColorBrokers, 5)
    assert sorted(len(t) for t in g5.teams) == [2, 3]
    assert all(len(b) == 2 and b[0] != b[1] for b in g.blocks)
    for n in (4, 6, 9):
        for seed in range(5):
            counts = [sum(c in b for b in make(ColorBrokers, n, seed).blocks) for c in ("red", "blue", "green", "yellow", "white")]
            assert max(counts) - min(counts) <= 1


def setup_turn(g, combo, blocks):
    g.blocks = blocks
    g.combo = combo
    g.budget = g.rate() * len(combo)
    g.offers = {}


def test_deals_pay_providers_and_broker_keeps_the_rest():
    g = make(ColorBrokers, 4)
    b = g.broker
    others = [p for p in range(4) if p != b]
    blocks = [["white", "yellow"] for _ in range(4)]
    blocks[b] = ["red", "blue"]
    blocks[others[0]] = ["green", "white"]
    blocks[others[1]] = ["yellow", "white"]
    setup_turn(g, ["red", "green", "yellow"], blocks)
    with pytest.raises(GameError):
        g.act(b, {"type": "offer", "colour": "red", "provider": others[0], "amount": 3}, 1)  # already held
    with pytest.raises(GameError):
        g.act(b, {"type": "offer", "colour": "green", "provider": others[1], "amount": 3}, 1)  # they lack green
    with pytest.raises(GameError):
        g.act(b, {"type": "offer", "colour": "green", "provider": others[0], "amount": 16}, 1)  # over budget
    g.act(b, {"type": "offer", "colour": "green", "provider": others[0], "amount": 4}, 1)
    g.act(b, {"type": "offer", "colour": "yellow", "provider": others[1], "amount": 6}, 1)
    with pytest.raises(GameError):
        g.act(b, {"type": "offer", "colour": "yellow", "provider": others[2], "amount": 12}, 1)
    g.act(others[1], {"type": "respond", "colour": "yellow", "accept": False}, 2)
    g.act(b, {"type": "offer", "colour": "yellow", "provider": others[2], "amount": 5}, 2)
    g.act(others[0], {"type": "respond", "colour": "green", "accept": True}, 3)
    assert g.turn == 0
    g.act(others[2], {"type": "respond", "colour": "yellow", "accept": True}, 3)
    assert g.turn == 1 and g.history[-1]["done"]
    assert g.points[b] == 6 and g.points[others[0]] == 4 and g.points[others[2]] == 5 and g.points[others[1]] == 0


def test_fallback_and_final_round_rate():
    g = make(ColorBrokers, 4, opts={"rounds": 2})
    assert g.rate() == 5
    b = g.broker
    g.act(b, {"type": "fallback"}, 1)
    assert g.points[b] == 5
    for _ in range(3):
        g.timeout(g.deadline)
    assert g.round == 2 and g.rate() == 10 and g.budget % 10 == 0
    for _ in range(4):
        g.timeout(g.deadline)
    assert g.finished and g.view(0)["teams"] is not None
    res = {r["seat"]: r for r in g.results()}
    best = max(range(len(g.teams)), key=g.team_score)
    assert all(res[p]["won"] for p in g.teams[best])


def test_bots_finish():
    for n in (4, 7, 12):
        for seed in range(4):
            g = play_out(ColorBrokers, n, seed)
            assert g.finished
