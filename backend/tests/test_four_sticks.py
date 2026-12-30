import pytest

from app.games.base import GameError
from app.games.four_sticks import FourSticks, advance

from .harness import make, play_out


def test_track_and_shortcuts():
    assert advance(None, "outer", 3)[0] == "o3"
    assert advance("o3", "outer", 2)[0] == "o5"
    assert advance("o5", "outer", 1)[0] == "a1"  # a move that starts on a corner cuts across
    assert advance("o4", "outer", 2)[0] == "o6"  # passing a corner doesn't
    assert advance("o5", "outer", 3)[0] == "c"
    assert advance("c", "a", 1)[0] == "b3"  # stopping in the centre takes the short way home
    assert advance("a2", "a", 2)[0] == "a3"  # passing through the centre doesn't
    assert advance("a4", "a", 2)[:2] == ("o16", "outer")
    assert advance("o10", "outer", 6)[0] == "home"
    assert advance("o18", "outer", 3)[0] == "home"


def throw(g, marked_by_seat):
    for s, m in marked_by_seat.items():
        g.act(s, {"type": "throw", "marked": m}, 1)


def test_two_player_sticks_and_values():
    g = make(FourSticks, 2)
    assert g.sticks == [2, 2]
    throw(g, {0: 0, 1: 0})  # four blanks: four spaces, throw again
    assert g.last_throw["value"] == 4 and g.again
    assert g.pieces[0][0]["pos"] == "o4"  # only one way to move, so it's automatic
    assert g.mover == 0 and g.phase == "throw"
    throw(g, {0: 1, 1: 2})  # one blank: back one
    assert g.pieces[0][0]["pos"] == "o3" and g.mover == 1


def test_four_players_and_captures_include_partners():
    g = make(FourSticks, 4)
    assert g.sticks == [1, 1, 1, 1] and g.team == [0, 1, 0, 1]
    g.pieces[0][1] = {"pos": "o6", "trail": ["o1", "o2", "o3", "o4", "o5", "o6"]}
    g.pieces[1][0] = {"pos": "o2", "trail": ["o1", "o2"]}
    throw(g, {0: 0, 1: 1, 2: 1, 3: 0})  # two blanks: two spaces
    assert g.phase == "move"
    with pytest.raises(GameError):
        g.act(1, {"type": "move", "piece": 0}, 2)
    g.act(0, {"type": "move", "piece": 0}, 2)  # enter onto o2, sending B's piece back
    assert g.pieces[0][0]["pos"] == "o2" and g.pieces[1][0]["pos"] is None
    # B moves next, and even its own partner's piece is not safe
    g.pieces[3][0] = {"pos": "o3", "trail": ["o1", "o2", "o3"]}
    g.pieces[1][1] = {"pos": "o1", "trail": ["o1"]}
    throw(g, {0: 1, 1: 0, 2: 1, 3: 0})  # two blanks
    g.act(1, {"type": "move", "piece": 1}, 3)
    assert g.pieces[3][0]["pos"] is None and g.pieces[1][1]["pos"] == "o3"


def test_stacks_move_together_and_backing_off_the_first_square_goes_home():
    g = make(FourSticks, 2)
    g.pieces[0] = [{"pos": "o2", "trail": ["o1", "o2"]}, {"pos": "o2", "trail": ["o1", "o2"]}]
    throw(g, {0: 0, 1: 1})  # one marked of four: three blanks, three spaces
    assert [q["pos"] for q in g.pieces[0]] == ["o5", "o5"]
    g2 = make(FourSticks, 2)
    g2.pieces[0] = [{"pos": "o1", "trail": ["o1"]}, {"pos": "home", "trail": []}]
    throw(g2, {0: 2, 1: 1})  # one blank: back one, off the first square and home
    assert g2.finished and g2.winner == 0
    assert [r["won"] for r in g2.results()] == [True, False]


def test_bots_finish():
    for n in (2, 3, 4):
        for seed in range(5):
            g = play_out(FourSticks, n, seed)
            assert g.finished
