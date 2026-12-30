from fractions import Fraction

from app.games.base import GameError
from app.games.perfect_ten import LOTS, PerfectTen, evaluate, fits

from .harness import make, play_out


def test_evaluate_with_precedence():
    assert evaluate(["4", "+", "6"]) == 10
    assert evaluate(["2", "+", "4", "×", "2"]) == 10
    assert evaluate(["9", "÷", "2"]) == Fraction(9, 2)
    assert evaluate(["5", "−"]) is None
    assert evaluate([]) is None


def test_alternation():
    assert fits([], ["1"]) and not fits([], ["+"])
    assert fits(["3"], ["+"]) and not fits(["3"], ["6"])
    assert fits([], ["1", "×"]) and not fits(["3"], ["1", "×"])


def test_bidding_win_and_void():
    g = make(PerfectTen, 3)
    g.act(0, {"type": "bid", "cube": 2}, 1)
    g.act(1, {"type": "bid", "cube": 3}, 1)
    try:
        g.act(2, {"type": "bid", "cube": 1}, 1)
        raise AssertionError("underbid accepted")
    except GameError:
        pass
    g.act(2, {"type": "pass"}, 1)
    g.act(0, {"type": "pass"}, 1)
    assert g.expr[1] == LOTS[0] and 2 not in g.cubes[0] and 3 not in g.cubes[1]
    # lot 2: a match voids it
    g.act(0, {"type": "bid", "cube": 5}, 2)
    g.act(2, {"type": "bid", "cube": 5}, 2)
    assert g.sales[-1]["void"] and g.lot_no == 2
    assert 5 not in g.cubes[0] and 5 not in g.cubes[2]


def test_exactly_ten_wins_at_once():
    g = make(PerfectTen, 2)
    g.expr[0] = ["4", "+"]
    g.lot_no = 5  # the lot "6"
    g.bids, g.passed = [], set()
    g.act(0, {"type": "bid", "cube": 1}, 1)
    g.act(1, {"type": "pass"}, 1)
    assert g.finished and g.winner == 0
    assert g.results()[0]["seat"] == 0


def test_bots_finish():
    for n in (2, 4, 8):
        for seed in range(4):
            play_out(PerfectTen, n, seed)
