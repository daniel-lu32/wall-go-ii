import pytest

from app.games.base import GameError
from app.games.pocket_court import PocketCourt, attacked, initial, moves_of, reach

from .harness import make, play_out


def fresh(turn=0):
    g = make(PocketCourt, 2)
    g.turn = turn
    g.seen = {}
    g._remember()
    return g


def mv(g, seat, fr, fc, tr, tc, now=1):
    g.act(seat, {"type": "move", "fr": fr, "fc": fc, "tr": tr, "tc": tc}, now)


def test_opening_moves_are_mirrored():
    b = initial()
    assert sorted(m for m in moves_of(b, [[], []], 0)) == sorted(
        [("move", (3, 1), (2, 0)), ("move", (3, 1), (2, 2)), ("move", (3, 2), (2, 2)), ("move", (2, 1), (1, 1))]
    )
    assert len(moves_of(b, [[], []], 1)) == 4
    assert reach(1, 1, 1, "P") == [(2, 1)] and reach(2, 1, 0, "P") == [(1, 1)]
    assert attacked(b, 0, (1, 1)) and not attacked(b, 0, (0, 0))


def test_capture_drop_and_promotion():
    g = fresh(0)
    mv(g, 0, 2, 1, 1, 1)  # soldier takes soldier
    assert g.hands[0] == ["P"] and g.turn == 1
    mv(g, 1, 0, 1, 1, 0)
    with pytest.raises(GameError):
        g.act(0, {"type": "drop", "piece": "P", "tr": 0, "tc": 0}, 2)  # no drops on the far row
    with pytest.raises(GameError):
        g.act(0, {"type": "drop", "piece": "G", "tr": 2, "tc": 1}, 2)  # not in hand
    g.act(0, {"type": "drop", "piece": "P", "tr": 2, "tc": 1}, 2)
    assert g.board[(2, 1)] == (0, "P") and g.hands[0] == []


def test_soldier_promotes_and_reverts_when_taken():
    g = fresh(0)
    g.board = {(3, 1): (0, "K"), (0, 1): (1, "K"), (1, 0): (0, "P"), (3, 2): (1, "G")}
    mv(g, 0, 1, 0, 0, 0)
    assert g.board[(0, 0)] == (0, "L")
    g.board[(1, 0)] = (1, "M")
    g.board.pop((3, 2))
    g.board[(0, 0)] = (0, "L")
    g.turn = 1
    mv(g, 1, 0, 1, 0, 0)  # king takes the lord
    assert g.hands[1] == ["P"]


def test_capturing_the_king_wins():
    g = fresh(0)
    g.board = {(3, 1): (0, "K"), (1, 1): (1, "K"), (2, 1): (0, "G")}
    mv(g, 0, 2, 1, 1, 1)
    assert g.finished and g.winner == 0 and g.results()[0]["rank"] == 1


def test_king_march_wins_only_if_it_survives():
    g = fresh(0)
    g.board = {(1, 0): (0, "K"), (3, 2): (1, "K"), (0, 2): (1, "M")}
    mv(g, 0, 1, 0, 0, 0)
    assert g.pending_try == 0 and not g.finished
    mv(g, 1, 0, 2, 1, 1)
    assert g.finished and g.winner == 0
    g = fresh(0)
    g.board = {(1, 1): (0, "K"), (3, 2): (1, "K"), (1, 0): (1, "G")}
    mv(g, 0, 1, 1, 0, 0)
    mv(g, 1, 1, 0, 0, 0)  # the general takes the marching king
    assert g.finished and g.winner == 1


def test_repetition_draws():
    g = fresh(0)
    for k in range(2):
        mv(g, 0, 3, 2, 2, 2, k)
        mv(g, 1, 0, 0, 1, 0, k)
        mv(g, 0, 2, 2, 3, 2, k)
        mv(g, 1, 1, 0, 0, 0, k)
    assert g.finished and g.winner is None and [r["rank"] for r in g.results()] == [1, 1]


def test_bot_takes_a_free_king_and_avoids_a_march():
    g = fresh(0)
    g.board = {(3, 1): (0, "K"), (1, 1): (1, "K"), (2, 1): (0, "G")}
    assert g.bot_action(0) == {"type": "move", "fr": 2, "fc": 1, "tr": 1, "tc": 1}
    g = fresh(1)
    g.board = {(1, 2): (0, "K"), (0, 0): (1, "K")}  # their king is one step from our home row
    g.hands[1] = ["M"]
    assert g.bot_action(1) == {"type": "drop", "piece": "M", "tr": 1, "tc": 1}  # the only square that guards it


def test_bots_finish():
    for seed in range(6):
        g = play_out(PocketCourt, 2, seed)
        assert g.finished
