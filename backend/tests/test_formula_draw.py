from fractions import Fraction

import pytest

from app.games.base import GameError
from app.games.formula_draw import DECK_SIZE, DECKS, FormulaDraw, evaluate, formula

from .harness import make, play_out


def test_decks_have_twenty_cards():
    assert all(len(d) == 20 for d in DECKS)


def test_formula_strikes_breaks_and_pads():
    assert formula(["5", "7", "+", "3", "×", "÷", "2", "+"]) == ["5", "+", "3", "×", "2"]
    assert formula(["×", "9", "+", "4"]) == ["0", "×", "9", "+", "4"]
    assert evaluate(formula(["5", "7", "+", "3", "×", "÷", "2", "+"])) == 11
    assert evaluate(["9", "÷", "0", "+", "5"]) == 0
    assert evaluate(["7", "÷", "2", "−", "1"]) == Fraction(5, 2)


def test_building_buying_and_locking():
    g = make(FormulaDraw, 2)
    with pytest.raises(GameError):
        g.act(0, {"type": "set", "card": 60, "state": 1}, 1)  # gold not owned
    g.act(0, {"type": "buy", "deck": 3}, 1)
    assert g.coins[0] == 0
    with pytest.raises(GameError):
        g.act(0, {"type": "buy", "deck": 1}, 1)
    with pytest.raises(GameError):
        g.act(0, {"type": "set", "card": 69, "state": 1}, 1)  # deck full
    g.act(0, {"type": "set", "card": 0, "state": 0}, 1)  # take out the house 0
    g.act(0, {"type": "set", "card": 69, "state": 2}, 1)  # put in the gold 10, flipped
    assert g.sel[0][69] == 1 and len(g.sel[0]) == DECK_SIZE
    g.act(0, {"type": "set", "card": 1, "state": 0}, 1)
    with pytest.raises(GameError):
        g.act(0, {"type": "lock"}, 1)
    g.act(0, {"type": "auto"}, 1)
    faces = [DECKS[c // 20][c % 20] for c in g.sel[0]]
    assert len(faces) == 20 and sum(int(f) for f in faces if f.isdigit()) == 10 + 9 * 4 + 8 * 4 + 7
    assert sorted(f for f in faces if not f.isdigit()) == ["+"] * 5 + ["×"] * 5
    g.act(0, {"type": "lock"}, 1)
    g.act(1, {"type": "lock"}, 1)
    assert g.phase == "draw" and len(g.view(0)["me"]["backs"]) == 20


def test_drawing_open_pass_and_forced_opens():
    g = make(FormulaDraw, 2)
    g.timeout(g.deadline)
    assert g.phase == "draw"
    g.act(0, {"type": "reshuffle"}, 2)
    for _ in range(10):
        g.act(0, {"type": "pass"}, 3)
    with pytest.raises(GameError):
        g.act(0, {"type": "pass"}, 3)
    with pytest.raises(GameError):
        g.act(0, {"type": "reshuffle"}, 3)
    for _ in range(10):
        g.act(0, {"type": "open"}, 4)
    assert len(g.line[0]) == 10 and g.view(0)["me"]["backs"] == []
    g.timeout(g.deadline)  # seat 1 opens everything
    assert g.finished and len(g.line[1]) == 10
    res = g.results()
    assert sorted(r["seat"] for r in res) == [0, 1]
    assert g.view(1)["final"][0]["value"] == g.view(0)["previews"][0]["value"]


def test_bots_finish_and_build_well():
    for n in (2, 6, 10):
        for seed in range(4):
            g = play_out(FormulaDraw, n, seed)
            assert g.finished
            assert all(3 in g.owned[p] for p in range(n))
