import pytest

from app.games.base import GameError
from app.games.loop_line import SUPPLY, LoopLine, Track

from .harness import make, play_out


def lay(g, seat, end, exits, now=1):
    g.act(seat, {"type": "lay", "end": end, "exits": exits}, now)


def test_track_basics():
    t = Track()
    assert t.tiles_to_close() == 6 and t.closable()
    cells = t.lay(0, ["N"], 0)
    assert cells == [(4, 2)] and t.tiles[(4, 2)]["sides"] == ["E", "N"] and t.ends[0] == ((4, 2), "N")
    assert t.tiles_to_close() == 5 and t.supply == SUPPLY - 1
    with pytest.raises(GameError):
        Track().lay(0, ["W", "N", "E"], 0)  # not in one line
    with pytest.raises(GameError):
        Track().lay(0, ["E"], 0)  # turning back
    assert len(Track().moves()) > 20


def test_closing_the_loop_wins():
    g = make(LoopLine, 2)
    g.turn = 0
    lay(g, 0, 0, ["N"])  # (4,2) turns up
    lay(g, 1, 1, ["N"])  # (4,5) turns up
    lay(g, 0, 0, ["E"])  # (3,2) turns right
    assert g.track.tiles_to_close() == 3
    lay(g, 1, 1, ["W"])  # (3,5) turns left
    lay(g, 0, 0, ["E"])  # (3,3)
    assert g.track.tiles_to_close() == 1 and not g.finished
    with pytest.raises(GameError):
        lay(g, 1, 1, ["W", "W"])  # the first tile already closes it
    lay(g, 1, 1, ["W"])
    assert g.finished and g.winner == 1 and g.track.closed


def test_declaring():
    g = make(LoopLine, 2)
    g.turn = 0
    g.act(0, {"type": "declare"}, 1)
    assert g.finished and g.winner == 1  # it was perfectly possible
    g = make(LoopLine, 2)
    g.turn = 1
    lay(g, 1, 0, ["W", "W", "W"])  # (4,2),(4,1),(4,0) runs into the edge
    g.act(0, {"type": "declare"}, 2)
    assert g.finished and g.winner == 0 and g.declared["need"] is None


def test_running_out_of_tiles():
    g = make(LoopLine, 2)
    g.turn = 0
    g.track.supply = 3
    assert not g.track.closable()  # six are needed
    assert g.bot_action(0) == {"type": "declare"}


def test_bot_closes_when_it_can_and_avoids_giving_it_away():
    g = make(LoopLine, 2)
    g.turn = 0
    lay(g, 0, 0, ["N"])
    lay(g, 1, 1, ["N"])
    lay(g, 0, 0, ["E"])
    a = g.bot_action(1)
    t = g.track.copy()
    t.lay(a["end"], a["exits"], 1)
    assert t.closed or t.tiles_to_close() != 1
    for seed in range(8):
        assert play_out(LoopLine, 2, seed).finished
