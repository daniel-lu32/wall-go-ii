from app.games.base import GameError
from app.games.odd_one_out import OddOneOut

from .harness import make, play_out


def crown(g, king):
    for i in range(g.n):
        g.act(i, {"type": "vote", "target": king}, 1)


def test_round_flow_and_minority_scoring():
    g = make(OddOneOut, 5)
    crown(g, 2)
    assert g.king == 2 and g.phase == "signal"
    sig = ["gold", "gold", "silver", "silver", "silver"]
    for i, s in enumerate(sig):
        g.act(i, {"type": "signal", "signal": s}, 2)
    assert g.phase == "split"
    try:
        g.act(2, {"type": "split", "groups": [0, 1, 1, 1, 1]}, 3)
        raise AssertionError("group of one accepted")
    except GameError:
        pass
    # A: 0(gold),2(silver),3(silver) -> gold minority: seat 0 scores
    # B: 1(gold),4(silver) -> tie: nobody
    g.act(2, {"type": "split", "groups": [0, 1, 0, 0, 1]}, 3)
    assert g.phase == "defy"
    for i in range(5):
        g.act(i, {"type": "accept"}, 4)
    assert g.points == [1, 0, 0, 0, 0]
    assert g.phase == "succession"
    try:
        g.act(2, {"type": "crown", "target": 2}, 5)
        raise AssertionError("re-crowned the same King")
    except GameError:
        pass
    g.act(2, {"type": "crown", "target": 4}, 5)
    assert g.king == 4 and g.phase == "split"  # signals locked for a second round


def test_defy_switches_group_once():
    g = make(OddOneOut, 4)
    crown(g, 0)
    for i, s in enumerate(["gold", "silver", "silver", "silver"]):
        g.act(i, {"type": "signal", "signal": s}, 2)
    g.act(0, {"type": "split", "groups": [0, 0, 1, 1]}, 3)
    g.act(3, {"type": "defy"}, 4)
    assert g.groups == [0, 0, 1, 0] and g.defied[3]
    for i in (0, 1, 2):
        g.act(i, {"type": "accept"}, 4)
    # A: 0 gold, 1 silver, 3 silver -> 0 scores; B: 2 alone -> no minority
    assert g.points == [1, 0, 0, 0]


def test_everyone_reigns_once():
    for n in (4, 7, 12):
        g = play_out(OddOneOut, n, seed=n)
        assert sorted(g.reigned) == list(range(n))
        assert len(g.history) == n
