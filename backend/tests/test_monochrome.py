from __future__ import annotations

import pytest

from app.games.base import GameError
from app.games.monochrome import Monochrome

from .harness import make


def test_hidden_information():
    g = make(Monochrome, 2, seed=1)
    lead = g.leader
    g.act(lead, {"type": "play", "tile": 8}, 1001)
    other = g.view(1 - lead)
    assert other["table"][lead] == "black"
    assert other["mine"] is None
    assert "8" not in str(other["history"])
    assert other["hand"] == list(range(9))
    with pytest.raises(GameError):
        g.act(lead, {"type": "play", "tile": 2}, 1002)


def test_round_resolution_and_leader_change():
    g = make(Monochrome, 2, seed=2)
    a = g.leader
    b = 1 - a
    g.act(a, {"type": "play", "tile": 3}, 1001)
    g.act(b, {"type": "play", "tile": 4}, 1002)
    assert g.scores[b] == 1 and g.leader == b
    v = g.view(a)
    assert v["history"][0]["tiles"][a] == 3
    assert v["history"][0]["tiles"][b] is None
    assert v["history"][0]["colours"] == (["white", "black"] if a == 0 else ["black", "white"])


def test_tie_replays_then_decides():
    g = make(Monochrome, 2, seed=5)
    for _ in range(9):
        lead = g.leader
        tile = min(g.hands[lead])
        g.act(lead, {"type": "play", "tile": tile}, 1001)
        g.act(1 - lead, {"type": "play", "tile": tile}, 1002)
    assert not g.finished and g.replay == 1
    assert g.scores == [0, 0] and len(g.hands[0]) == 9


def test_early_finish_when_decided():
    g = make(Monochrome, 2, seed=7)
    a = g.leader
    for tile in (8, 7, 6, 5, 4):
        g.act(a, {"type": "play", "tile": tile}, 1001)
        g.act(1 - a, {"type": "play", "tile": tile - 4 if tile >= 4 else 0}, 1002)
        assert g.leader == a
    assert g.finished
    res = {r["seat"]: r for r in g.results()}
    assert res[a]["won"] and res[a]["rank"] == 1
