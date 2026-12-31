import pytest

from app.games.base import GameError
from app.games.snap_sums import ANSWER, PAUSE, SnapSums, evaluate, solutions

from .harness import make, play_out


def test_evaluate_and_solutions():
    assert evaluate("8", "÷", "2") == 4 and evaluate("7", "÷", "2") == 3.5 and evaluate("+", "+", "2") is None
    cells = ["3", "×", "4"] + ["-"] * 13
    sols = solutions(cells)
    assert sols[12] == [(0, 1, 2), (2, 1, 0)] and 1 in sols and -1 not in sols


def started(n=2):
    g = make(SnapSums, n)
    g.cells = ["3", "×", "4", "+", "8", "÷", "2", "-", "9", "1", "5", "6", "7", "+", "×", "2"]
    from app.games.snap_sums import solutions as s

    g.all_solutions = s(g.cells)
    v = g.view(0)
    assert v["cells"] == g.cells  # memorise: everything shown
    g.timeout(2000)
    g.target = 12
    return g


def test_buzz_answer_and_steal():
    g = started()
    assert g.phase == "hunt" and g.view(0)["cells"] == [None] * 16
    with pytest.raises(GameError):
        g.act(0, {"type": "answer", "squares": [0, 1, 2]}, 2001)
    g.act(0, {"type": "buzz"}, 2001)
    with pytest.raises(GameError):
        g.act(1, {"type": "buzz"}, 2001)
    g.act(0, {"type": "answer", "squares": [0, 3, 2]}, 2002)  # 3 + 4 = 7, wrong
    assert g.locked == {0} and g.view(1)["cells"][3] == "+" and g.phase == "result"
    g.timeout(2002 + PAUSE)
    assert g.phase == "hunt" and g.view(1)["steal"] and g.flipped == []
    with pytest.raises(GameError):
        g.act(0, {"type": "buzz"}, 2006)
    g.act(1, {"type": "buzz"}, 2006)
    g.act(1, {"type": "answer", "squares": [2, 1, 0]}, 2007)  # 4 × 3 = 12
    assert g.score == [0, 1]
    g.timeout(2007 + PAUSE)
    assert g.phase == "hunt" and g.target != 12 and g.locked == set()


def test_answer_timeout_and_goal():
    g = started()
    g.act(1, {"type": "buzz"}, 2001)
    g.timeout(2001 + ANSWER)
    assert g.locked == {1} and g.last["expr"] is None
    g.score = [6, 0]
    g.timeout(2020)
    g.act(0, {"type": "buzz"}, 2021)
    a, b, c = g.all_solutions[g.target][0]
    g.act(0, {"type": "answer", "squares": [a, b, c]}, 2022)
    g.timeout(2030)
    assert g.finished and g.results()[0]["seat"] == 0 and g.view(1)["cells"] == g.cells


def test_bots_finish():
    for n in (2, 4, 6):
        for seed in range(4):
            g = play_out(SnapSums, n, seed)
            assert g.finished
            assert max(g.score) > 0
