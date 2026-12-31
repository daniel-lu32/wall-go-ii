import pytest

from app.games.base import GameError
from app.games.make_ten import KING, MINE, PIECES, MakeTen, battle

from .harness import make, play_out


def test_battle_rule():
    assert battle(3, 7) == "both" and battle(5, 5) == "both" and battle(6, 6) == "both"  # ten, or equal
    assert battle(9, 2) == "win" and battle(2, 9) == "lose"  # above ten: higher wins
    assert battle(1, 8) == "win" and battle(8, 1) == "lose"  # below ten: lower wins
    assert battle(9, MINE) == "lose" and battle(1, KING) == "win"
    beats = {x: sum(battle(x, y) == "win" for y in range(1, 10) if y != x) for x in range(1, 10)}
    assert beats == {1: 7, 2: 5, 3: 3, 4: 1, 5: 0, 6: 1, 7: 3, 8: 5, 9: 7}  # x and 10 - x are equally strong


def ready(g, a=None, b=None):
    g.act(0, {"type": "place", "layout": a or g.suggested[0]}, 1)
    g.act(1, {"type": "place", "layout": b or g.suggested[1]}, 1)


def empty_board(g):
    """Clear everything but the kings, for hand-built positions."""
    for i, pc in enumerate(g.pieces):
        if pc["value"] != KING:
            g._kill(i)
            pc["gone"] = True


def put(g, owner, value, cell):
    g.pieces.append({"owner": owner, "value": value, "cell": cell, "alive": True, "revealed": False, "moved": True})
    g.board[cell] = len(g.pieces) - 1
    return len(g.pieces) - 1


def test_placement_is_secret_and_validated():
    g = make(MakeTen, 2)
    with pytest.raises(GameError):
        g.act(0, {"type": "place", "layout": [1] * 12}, 1)
    ready(g)
    assert g.phase == "play"
    mine, theirs = g.view(0), g.view(1)
    own = [p for p in mine["board"] if p["owner"] == 0]
    other = [p for p in mine["board"] if p["owner"] == 1]
    assert sorted(p["value"] for p in own) == sorted(PIECES) and all(p["value"] is None for p in other)
    assert {tuple(p["cell"]) for p in own} == {(c, r) for c in range(6) for r in (0, 1)}
    assert {tuple(p["cell"]) for p in theirs["board"] if p["owner"] == 1} == {(c, r) for c in range(6) for r in (6, 7)}


def test_moves_battles_and_revive():
    g = make(MakeTen, 2)
    ready(g)
    empty_board(g)
    g.turn = 0
    a = put(g, 0, 8, (2, 3))
    put(g, 1, 2, (2, 4))
    assert set(g.moves_for(a)) == {(2, 4), (1, 3), (3, 3), (1, 4), (3, 4)}  # blocked ahead, so no double step
    g.act(0, {"type": "move", "from": [2, 3], "to": [2, 4]}, 2)  # 8 + 2 = 10: both go
    assert (2, 4) not in g.board and not g.pieces[a]["alive"] and g.turn == 1
    assert g.view(1)["last"]["battle"] == {"attacker": 8, "defender": 2, "result": "both"}
    # player 1 runs a 9 through to player 0's back row and revives the 2
    g.turn = 1
    runner = put(g, 1, 9, (4, 1))
    g.act(1, {"type": "move", "from": [4, 1], "to": [4, 0]}, 3)
    assert g.phase == "revive" and g.escaped[1] == 1 and not g.pieces[runner]["alive"]
    two = next(i for i in g.fallen(1) if g.pieces[i]["value"] == 2)
    with pytest.raises(GameError):
        g.act(1, {"type": "revive", "piece": two, "cell": [0, 0]}, 3)  # not their back row
    cell = g.revive_cells(1)[0]
    g.act(1, {"type": "revive", "piece": two, "cell": list(cell)}, 3)
    assert g.pieces[two]["alive"] and g.pieces[two]["revealed"] and g.turn == 0


def test_king_capture_and_mines():
    g = make(MakeTen, 2)
    ready(g)
    empty_board(g)
    king1 = next(i for i, pc in enumerate(g.pieces) if pc["owner"] == 1 and pc["value"] == KING)
    g.board.pop(g.pieces[king1]["cell"])
    g.pieces[king1]["cell"] = (3, 6)
    g.board[(3, 6)] = king1
    put(g, 1, MINE, (1, 6))
    g.turn = 0
    put(g, 0, 4, (1, 5))
    g.act(0, {"type": "move", "from": [1, 5], "to": [1, 6]}, 2)  # into a mine
    assert (1, 6) in g.board and g.pieces[g.board[(1, 6)]]["value"] == MINE and g.turn == 1
    g.turn = 0
    put(g, 0, 5, (3, 5))
    g.act(0, {"type": "move", "from": [3, 5], "to": [3, 6]}, 3)
    assert g.finished and g.winner == 0 and g.results()[0]["won"]


def test_bots_finish():
    winners = []
    for seed in range(30):
        g = play_out(MakeTen, 2, seed)
        assert g.finished
        winners.append(g.winner)
    assert len(set(winners)) > 1
