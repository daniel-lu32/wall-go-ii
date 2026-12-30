import time

import pytest

from app.games.base import GameError
from app.games.mirror_siege import MirrorSiege, fire_both, initial_board, legal_moves, trace

from .harness import make, play_out


def piece(kind, owner=0, d=0):
    return {"kind": kind, "owner": owner, "dir": d}


def test_start_is_quiet_and_symmetric():
    b = initial_board()
    assert len(b) == 20
    _, hits, kings = fire_both(b)
    assert not hits and not kings
    for (x, y), p in b.items():
        q = b[(8 - x, 8 - y)]
        assert q["kind"] == p["kind"] and q["owner"] == 1 - p["owner"]


def test_triangle_reflects_off_its_face_and_breaks_on_its_back():
    b = {(0, 4): piece("laser", 0, 1), (4, 4): piece("tri", 1, 3), (4, 0): piece("king", 1)}
    _, hits, kings = trace(b, 0)
    assert kings == {1} and not hits  # east, off the W/N face, north into the king
    b[(4, 4)] = piece("tri", 1, 0)  # faces N and E: the beam hits its back
    _, hits, kings = trace(b, 0)
    assert hits == {(4, 4)} and not kings


def test_square_mirror_sends_the_beam_back():
    b = {(0, 4): piece("laser", 0, 1), (5, 4): piece("sq", 1, 3)}
    segs, hits, _ = trace(b, 0)
    assert not hits and segs[-1][2] == 0.5  # straight back into the laser
    b[(5, 4)] = piece("sq", 1, 0)
    assert trace(b, 0)[1] == {(5, 4)}


def test_splitter_reflects_and_passes():
    b = {(0, 4): piece("laser", 0, 1), (4, 4): piece("split", 1, 0), (8, 4): piece("king", 1), (4, 0): piece("king", 0)}
    _, hits, kings = trace(b, 0)
    assert kings == {0, 1} and not hits


def test_move_rules():
    g = make(MirrorSiege, 2)
    with pytest.raises(GameError):
        g.act(0, {"type": "move", "fx": 0, "fy": 8, "tx": 0, "ty": 7}, 1)  # the laser is fixed
    with pytest.raises(GameError):
        g.act(0, {"type": "rotate", "x": 4, "y": 8, "way": "cw"}, 1)  # kings don't turn
    with pytest.raises(GameError):
        g.act(1, {"type": "rotate", "x": 8, "y": 0, "way": "cw"}, 1)  # not your turn
    with pytest.raises(GameError):
        g.act(0, {"type": "move", "fx": 3, "fy": 8, "tx": 4, "ty": 8}, 1)  # occupied
    g.act(0, {"type": "rotate", "x": 0, "y": 8, "way": "cw"}, 1)
    assert g.turn == 1 and g.plies == 1


def test_hitting_the_king_wins():
    g2 = make(MirrorSiege, 2)
    g2.board = {(0, 8): piece("laser", 0, 0), (8, 0): piece("laser", 1, 2), (4, 8): piece("king", 0), (4, 0): piece("king", 1), (1, 0): piece("tri", 0, 1)}
    g2.act(0, {"type": "move", "fx": 1, "fy": 0, "tx": 0, "ty": 0}, 1)  # faces E and S: the beam turns east along row 0
    assert g2.finished and g2.winner == 0
    assert g2.results()[0]["won"]


def test_bot_is_quick_and_legal():
    g = make(MirrorSiege, 2)
    t = time.perf_counter()
    a = g.bot_action(0)
    assert time.perf_counter() - t < 1.0
    g.act(0, a, 1)
    assert g.plies == 1


def test_bots_finish():
    for seed in range(2):
        g = play_out(MirrorSiege, 2, seed, {"limit": 60})
        assert g.finished
