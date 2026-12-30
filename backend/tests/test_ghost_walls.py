import pytest

from app.games.base import GameError
from app.games.ghost_walls import DOUBLE, MAX_TURNS, SIZE, WALLS, GhostWalls, distance, edge

from .harness import make, play_out


def open_board(turn=0, opts=None):
    g = make(GhostWalls, 2, opts=opts or {})
    g.turn, g.trail, g.left = turn, [g.pos[turn]], 3
    return g


def step(g, seat, d, now=1):
    g.act(seat, {"type": "step", "dir": d}, now)


def test_mazes_are_fair():
    for seed in range(20):
        g = make(GhostWalls, 2, seed=seed)
        assert len(g.walls) == WALLS
        d = [distance(g.starts[p], g.goals[p], g.walls) for p in range(2)]
        assert d[0] == d[1] and d[0] <= 18


def test_steps_turns_and_edges():
    g = open_board(0)
    g.walls = set()
    with pytest.raises(GameError):
        step(g, 0, "D")  # off the board
    with pytest.raises(GameError):
        step(g, 1, "U")  # not your turn
    step(g, 0, "U")
    step(g, 0, "R")
    assert g.pos[0] == (SIZE - 2, 1) and g.left == 1
    with pytest.raises(GameError):
        g.act(0, {"type": "double"}, 1)  # only before the first step
    step(g, 0, "R")
    assert g.turn == 1 and g.left == 3 and g.last_trail["cells"] == [[6, 0], [5, 0], [5, 1], [5, 2]]


def test_siren_sends_you_home():
    g = open_board(0)
    g.walls = {edge((5, 0), (4, 0))}
    step(g, 0, "U")
    step(g, 0, "U")
    assert g.pos[0] == g.starts[0] and g.turn == 1 and g.hits[-1]["wall"] == [4, 0, 5, 0]
    assert g.view(1)["known"] == [] and g.view(1)["lastHit"]["by"] == 0
    assert edge((5, 0), (4, 0)) in g.recall[0]
    g2 = open_board(0, {"memory": "stay"})
    g2.walls = {edge((6, 0), (5, 0))}
    step(g2, 0, "U")
    assert g2.view(0)["known"] == [[5, 0, 6, 0]]


def test_double_turn_and_reaching_the_goal():
    g = open_board(0)
    g.walls = set()
    g.act(0, {"type": "double"}, 1)
    assert g.left == DOUBLE
    for d in "UUUUUU":
        step(g, 0, d)
    assert g.pos[0] == (0, 0) and g.turn == 1
    g.act(1, {"type": "end"}, 2)
    with pytest.raises(GameError):
        g.act(0, {"type": "double"}, 3)
    for d in "RRR":
        step(g, 0, d, 3)
    g.act(1, {"type": "end"}, 4)
    for d in "RRR":
        step(g, 0, d, 5)
    assert g.finished and g.winner == 0 and g.view(1)["maze"] == []


def test_turn_limit_goes_to_the_closer_player():
    g = open_board(0)
    g.walls = set()
    step(g, 0, "U")
    g.turns = MAX_TURNS - 1
    g.act(0, {"type": "end"}, 1)
    assert g.finished and g.winner == 0


def test_bot_avoids_remembered_walls():
    g = open_board(0)
    g.walls = {edge((6, 0), (5, 0))}
    g.recall[0] = {edge((6, 0), (5, 0))}
    assert g.bot_action(0) == {"type": "step", "dir": "R"}


def test_bots_finish():
    for seed in range(8):
        g = play_out(GhostWalls, 2, seed)
        assert g.finished
