from app.games.base import GameError
from app.games.memory_belt import BELT, MemoryBelt

from .harness import make


def cell_of(g, symbol):
    return g.board.index(symbol)


def test_hit_moves_forward_and_keeps_the_turn():
    g = make(MemoryBelt, 2)
    p = g.turn
    want = g.ahead[p][0]
    before = (len(g.ahead[p]), g.behind[p])
    g.act(p, {"type": "flip", "cell": cell_of(g, want)}, 1)
    assert g.turn == p
    assert (len(g.ahead[p]), g.behind[p]) == (before[0] - 1, before[1] + 1)


def test_miss_slides_back_and_passes():
    g = make(MemoryBelt, 2)
    p = g.turn
    want = g.ahead[p][0]
    wrong = next(c for c in range(16) if g.board[c] != want)
    n_ahead, n_behind = len(g.ahead[p]), g.behind[p]
    g.act(p, {"type": "flip", "cell": wrong}, 1)
    assert g.turn == 1 - p
    assert len(g.ahead[p]) == n_ahead + 1 and g.behind[p] == n_behind - 1
    assert g.ahead[p][0] == want  # still facing the same symbol
    assert len(g.ahead[p]) + g.behind[p] + 1 == BELT


def test_board_hidden_during_play_but_shown_when_peeking():
    g = make(MemoryBelt, 2, opts={"peek": 5})
    assert g.view(0)["board"] is not None and g.awaiting() == []
    try:
        g.act(g.turn, {"type": "flip", "cell": 0}, 1)
        raise AssertionError("flipped while peeking")
    except GameError:
        pass
    g.timeout(g.deadline + 0.1)
    assert g.view(0)["board"] is None and g.awaiting() == [g.turn]


def test_falling_off_loses():
    g = make(MemoryBelt, 2, opts={"start": 6})
    p = g.turn
    g.behind[p] = 0
    want = g.ahead[p][0]
    wrong = next(c for c in range(16) if g.board[c] != want)
    g.act(p, {"type": "flip", "cell": wrong}, 1)
    assert g.finished and g.winner == 1 - p


def test_reaching_the_front_wins():
    g = make(MemoryBelt, 2)
    p = g.turn
    while not g.finished:
        g.act(p, {"type": "flip", "cell": cell_of(g, g.ahead[p][0])}, 1)
    assert g.winner == p
    r = {x["seat"]: x for x in g.results()}
    assert r[p]["won"] and r[p]["rank"] == 1
