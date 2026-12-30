import itertools

from app.games.base import GameError
from app.games.triad import TILES, Triad, all_triads, is_triad

from .harness import make


def test_triad_rule_matches_the_definition():
    for a, b, c in itertools.combinations(TILES, 3):
        ok = all(len({x, y, z}) in (1, 3) for x, y, z in zip(a, b, c))
        assert is_triad(a, b, c) == ok


def test_find_then_repeat_then_clear():
    g = make(Triad, 2, seed=4)
    sols = sorted(g.solutions)
    p = g.turn
    g.act(p, {"type": "call", "tiles": list(sols[0])}, 1)
    assert g.scores[p] == 1
    q = g.turn
    assert q != p
    g.act(q, {"type": "call", "tiles": list(sols[0])}, 2)  # already found
    assert g.scores[q] == -1
    for s in sols[1:]:
        g.act(g.turn, {"type": "call", "tiles": list(s)}, 3)
    before = g.round
    who = g.turn
    score = g.scores[who]
    g.act(who, {"type": "none"}, 4)
    assert g.scores[who] == score + 3 and g.round == before + 1


def test_wrong_empty_call_costs_a_point():
    g = make(Triad, 3, seed=1)
    who = g.turn
    g.act(who, {"type": "none"}, 1)
    assert g.scores[who] == -1 and g.round == 1


def test_bad_input_is_rejected():
    g = make(Triad, 2)
    for tiles in ([0, 0, 1], [0, 1], [0, 1, 9], "012", [True, 1, 2]):
        try:
            g.act(g.turn, {"type": "call", "tiles": tiles}, 1)
            raise AssertionError(f"accepted {tiles}")
        except GameError:
            pass


def test_everyone_passing_ends_the_round():
    g = make(Triad, 2)
    for _ in range(6):
        g.act(g.turn, {"type": "pass"}, 1)
    assert g.round == 2


def test_boards_always_have_a_triad():
    for seed in range(50):
        g = make(Triad, 2, seed=seed)
        assert all_triads(g.board)
