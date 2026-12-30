import pytest

from app.games.base import GameError
from app.games.lucky_dice import LuckyDice, best_targets, distribution

from .harness import make, play_out


def test_targets_pick_the_two_likeliest_totals():
    assert best_targets([1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6]) == ([6, 7], 11)
    assert best_targets([4] * 6, [5, 5, 5, 6, 6, 6]) == ([9, 10], 36)
    assert sum(distribution([1, 3, 5, 7, 9, 11], [1, 2, 3, 4, 5, 6]).values()) == 36


def test_pouch_rent_build_and_targets():
    g = make(LuckyDice, 4)
    assert len(g.stock) == 3
    with pytest.raises(GameError):
        g.act(0, {"type": "rent"}, 1)
    g.act(0, {"type": "pouch", "pouch": "even"}, 1)
    assert [f["v"] for f in g.pool(0)] == [1, 2, 3, 4, 5, 6, 2, 4, 6, 8, 10, 12]
    g.act(0, {"type": "rent"}, 1)
    with pytest.raises(GameError):
        g.act(0, {"type": "rent"}, 1)
    assert len(g.pool(0)) == 18 and len(g.stock) == 2
    with pytest.raises(GameError):
        g.act(0, {"type": "build", "d1": [0, 1, 2, 3, 4, 5], "d2": [5, 6, 7, 8, 9, 10]}, 1)
    g.act(0, {"type": "build", "d1": [0, 1, 2, 3, 4, 12], "d2": [6, 7, 8, 9, 10, 11]}, 1)
    with pytest.raises(GameError):
        g.act(0, {"type": "targets", "targets": [7, 7]}, 1)
    g.act(0, {"type": "targets", "targets": [12, 8]}, 1)
    assert g.targets[0] == [8, 12] and 0 < g.chance(0) <= 36
    assert g.view(1)["me"]["pool"][0]["v"] == 1 and g.view(1)["faces"] is None


def test_rolls_and_deposits():
    g = make(LuckyDice, 3)
    for p in range(3):
        g.act(p, {"type": "pouch", "pouch": "odd"}, 1)
    g.act(1, {"type": "rent"}, 1)
    for p in range(3):
        g.act(p, {"type": "targets", "targets": [2, 3]}, 1)
        g.act(p, {"type": "lock"}, 1)
    assert g.phase == "roll"
    g.act(0, {"type": "roll"}, 2)
    assert len(g.rolls[0]) == 1
    g.act(0, {"type": "roll", "all": True}, 2)
    with pytest.raises(GameError):
        g.act(0, {"type": "roll"}, 2)
    g.timeout(g.deadline)
    assert g.finished
    hits = [g.hits(p) for p in range(3)]
    res = {r["seat"]: r for r in g.results()}
    if hits[1] != max(hits):
        assert res[1]["score"] == hits[1] - 2


def test_timeouts_build_sensible_dice():
    g = make(LuckyDice, 3)
    g.timeout(g.deadline)
    assert g.phase == "roll" and all(len(g.faces(p)[0]) == 6 and g.targets[p] for p in range(3))


def test_bots_finish():
    for n in (2, 7, 12):
        for seed in range(3):
            g = play_out(LuckyDice, n, seed)
            assert g.finished
