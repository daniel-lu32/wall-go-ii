import pytest

from app.games.base import GameError
from app.games.sealed_stakes import CHIPS, SealedStakes

from .harness import make, play_out


def planned(order0, stakes0, order1, stakes1):
    g = make(SealedStakes, 2)
    g.act(0, {"type": "plan", "order": order0, "stakes": stakes0}, 1)
    g.act(1, {"type": "plan", "order": order1, "stakes": stakes1}, 1)
    return g


def test_plan_validation():
    g = make(SealedStakes, 2)
    with pytest.raises(GameError):
        g.act(0, {"type": "plan", "order": list(range(9)) + [0], "stakes": [3] * 10}, 1)
    with pytest.raises(GameError):
        g.act(0, {"type": "plan", "order": list(range(10)), "stakes": [0] + [3] * 9 + [3]}, 1)
    with pytest.raises(GameError):
        g.act(0, {"type": "plan", "order": list(range(10)), "stakes": [4] * 10}, 1)
    g.act(0, {"type": "plan", "order": list(range(10)), "stakes": [3] * 10}, 1)
    assert g.phase == "plan" and g.view(1)["me"]["order"] is None and g.view(1)["sealed"] == [True, False]


def test_even_call_fold_and_payment():
    # round 1: equal stakes, 9 beats 0; round 2: p1 bets more, p0 calls; round 3: p0 folds
    g = planned([9, 1, 2, 3, 4, 5, 6, 7, 8, 0], [3, 2, 2, 3, 3, 3, 3, 3, 4, 4], [0, 3, 8, 1, 2, 4, 5, 6, 7, 9], [3, 5, 4, 2, 2, 2, 3, 3, 3, 3])
    assert g.history[0]["winner"] == 0 and g.bank == [6, 0] and g.phase == "reveal"
    g.timeout(5)
    assert g.phase == "decide" and g.lower == 0 and g.view(0)["current"]["diff"] == 3
    v1 = g.view(1)
    assert v1["me"]["tile"] == 3 and v1["current"]["colours"] == ["white", "white"]
    g.act(0, {"type": "call"}, 6)  # pays 3 from the 6 in the bank
    assert g.bank == [3, 10] and g.history[-1]["winner"] == 1 and g.history[-1]["pot"] == 10
    g.timeout(10)
    assert g.lower == 0  # p0 stakes 2 against 4
    g.act(0, {"type": "fold"}, 11)
    assert g.bank == [3, 16] and g.history[-1]["tiles"] is None and g.view(0)["history"][-1]["tiles"] is None
    # with an empty bank, a call shaves the biggest later stakes (never below 1)
    g.timeout(15)
    assert g.lower == 1 and g.view(1)["current"]["diff"] == 1
    g.bank[1] = 0
    before = list(g.stakes[1])
    g.act(1, {"type": "call"}, 16)
    assert sum(g.stakes[1]) == sum(before) - 1 and min(g.stakes[1]) >= 1
    assert sum(g.bank) + sum(g.view(0)["left"]) <= 2 * CHIPS


def test_cant_call_beyond_means():
    g = planned(list(range(10)), [1] * 9 + [21], list(range(10)), [21] + [1] * 9)
    assert g.lower == 0 and g.room_to_call(0) == 20
    g.stakes[0][-1] = 10
    with pytest.raises(GameError):
        g.act(0, {"type": "call"}, 2)


def test_reveals_at_end_and_draws():
    for seed in range(30):
        g = play_out(SealedStakes, 2, seed)
        assert g.finished and sum(g.bank) == 2 * CHIPS
        v = g.view(0)
        assert v["reveal"] is not None and len(g.history) == 10
