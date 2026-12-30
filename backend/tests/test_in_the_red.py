from app.games.base import GameError
from app.games.in_the_red import InTheRed, lots_score, runs

from .harness import make, play_out


def test_runs_count_only_the_best_value():
    assert lots_score([-20, -21, -22]) == -20
    assert lots_score([-5, -7]) == -12
    assert lots_score([-3, -4, -10, -12, -11]) == -13
    assert runs([-21, -20, -5]) == [[-5], [-20, -21]]


def test_pass_and_take_move_the_pot():
    g = make(InTheRed, 3)
    first = g.turn
    lot = g.current
    g.act(first, {"type": "pass"}, 1)
    assert g.pot == 1 and g.chips[first] == 8
    second = g.turn
    g.act(second, {"type": "take"}, 2)
    assert g.lots[second] == [lot] and g.chips[second] == 10 and g.pot == 0
    assert g.turn == second  # the taker is offered the next lot


def test_no_chips_means_you_must_take():
    g = make(InTheRed, 3)
    g.chips[g.turn] = 0
    try:
        g.act(g.turn, {"type": "pass"}, 1)
        raise AssertionError("passed with no chips")
    except GameError:
        pass


def test_chips_are_secret_until_the_end():
    g = make(InTheRed, 4)
    v = g.view(1)
    assert v["chips"][1] == 9 and all(c is None for i, c in enumerate(v["chips"]) if i != 1)
    assert v["hidden"] is None


def test_full_game_uses_32_lots_and_conserves_chips():
    for seed in range(10):
        g = play_out(InTheRed, 5, seed)
        assert sum(len(lots) for lots in g.lots) == 32
        assert sum(g.chips) == 45
        assert g.hidden not in [v for lots in g.lots for v in lots]
