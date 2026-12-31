import pytest

from app.games.base import GameError
from app.games.two_faces import TwoFaces, compare, played

from .harness import make, play_out


def test_compare_rules():
    assert compare([7], [5]) == 1 and compare([5], [5]) == 0
    assert compare([6, 9], [5]) == 1  # both faces beat
    assert compare([4, 9], [5]) == -1  # a two-face play that misses loses outright
    assert compare([5], [5, 9]) == 1
    assert compare([6, 9], [2, 5]) == 1 and compare([3, 9], [2, 5]) == 0
    assert played((3, 8), "back") == [8] and played((3, 8), "both") == [3, 8]


def hand(g, c0, c1):
    g.cards = [c0, c1]


def test_side_phase_then_betting_and_bonus():
    g = make(TwoFaces, 2)
    hand(g, (9, 7), (4, 2))
    first = g.to_act
    me = g.view(0)
    assert me["cards"][0] == [9, 7] and me["cards"][1] == [4, None]
    with pytest.raises(GameError):
        g.act(first, {"type": "check"}, 1)
    g.act(0, {"type": "side", "side": "both"}, 1)
    assert g.view(1)["sides"] == ["chosen", None]
    g.act(1, {"type": "side", "side": "front"}, 1)
    assert g.phase == "bet" and g.view(1)["sides"] == ["both", "front"]
    g.act(g.to_act, {"type": "check"}, 2)
    g.act(g.to_act, {"type": "check"}, 3)
    # p0 wins the pot of 2 and a 10-chip bonus
    # (the next hand's ante is already in)
    assert [c + b for c, b in zip(g.chips, g.bets)] == [30 + 1 + 10, 30 - 1 - 10] and g.history[-1]["bonus"] == 10 and g.hand_no == 2


def test_fold_and_bust():
    g = make(TwoFaces, 2, opts={"chips": 20})
    hand(g, (2, 3), (10, 9))
    g.act(0, {"type": "side", "side": "back"}, 1)
    g.act(1, {"type": "side", "side": "front"}, 1)
    a = g.to_act
    g.act(a, {"type": "raise", "to": 5}, 2)
    g.act(1 - a, {"type": "fold"}, 3)
    assert g.history[-1]["folded"] == 1 - a and sum(g.chips) + sum(g.bets) == 40


def test_bots_finish():
    for seed in range(20):
        g = play_out(TwoFaces, 2, seed)
        assert g.finished and sum(g.chips) + sum(g.bets) == 60
