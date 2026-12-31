import pytest

from app.games.base import GameError
from app.games.tall_tales import START_CHIPS, WIN_BONUS, TallTales

from .harness import make, play_out


def at(g, roller, face):
    g.roller = roller
    g.face = face
    g.phase = "announce"
    g.passed = set()


def test_truth_lie_and_unchallenged():
    g = make(TallTales, 3)
    at(g, 0, 3)
    assert g.view(0)["face"] == 3 and g.view(1)["face"] is None
    with pytest.raises(GameError):
        g.act(0, {"type": "announce", "value": 6}, 1)
    g.act(0, {"type": "announce", "value": 3}, 1)
    g.act(1, {"type": "doubt"}, 2)  # wrong: it was true
    assert g.pos[0] == 3 and g.chips[1] == START_CHIPS - 1 and g.table == 1
    at(g, 2, 1)
    g.act(2, {"type": "announce", "value": 5}, 3)
    g.act(0, {"type": "doubt"}, 4)  # caught
    assert g.pos[2] == 0 and g.chips[0] == START_CHIPS + 1 and g.table == 0
    at(g, 1, 0)
    g.act(1, {"type": "announce", "value": 2}, 5)
    g.act(0, {"type": "pass"}, 5)
    g.act(2, {"type": "pass"}, 5)  # a bust claimed as 2 and nobody checked
    assert g.pos[1] == 2


def test_honest_bust_and_finish():
    g = make(TallTales, 3)
    g.pos = [5, 0, 0]
    at(g, 0, 0)
    g.act(0, {"type": "announce", "value": "bust"}, 1)
    assert g.pos[0] == 0
    g.pos = [g.track - 2, 0, 0]
    g.table = 2
    at(g, 0, 2)
    g.act(0, {"type": "announce", "value": 2}, 2)
    g.timeout(20)
    assert g.finished and g.chips[0] == START_CHIPS + 2 + WIN_BONUS
    assert g.results()[0]["seat"] == 0


def test_bots_finish():
    for n in (3, 5, 8):
        for seed in range(6):
            assert play_out(TallTales, n, seed).finished
