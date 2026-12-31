import pytest

from app.games.base import GameError
from app.games.steel_bluff import SHIELD_LIFE, SteelBluff

from .harness import make, play_out


def armed(n=4):
    g = make(SteelBluff, n)
    g.team = [0, 1, 0, 1][:n]
    g.members = [[0, 2], [1, 3]]
    g.leader = [2, 3]
    g.supply = [{"sword": 2, "shield": 2}, {"sword": 2, "shield": 2}]
    g.act(0, {"type": "arm", "left": "sword", "right": "sword"}, 1)
    with pytest.raises(GameError):
        g.act(2, {"type": "arm", "left": "sword", "right": "shield"}, 1)  # team has no swords left
    g.act(2, {"type": "arm", "left": "shield", "right": "shield"}, 1)
    g.act(1, {"type": "arm", "left": "shield", "right": "bare"}, 1)
    g.act(3, {"type": "arm", "left": "sword", "right": "shield"}, 1)
    return g


def test_arming_and_views():
    g = armed()
    assert g.phase == "attack"
    v = g.view(0)
    assert v["leaders"] == [2, None] and v["me"]["teamGear"]["2"] == {"left": "shield", "right": "shield"}
    assert "1" not in v["fallenGear"]


def setup_attack(g, attacker):
    g.attacking = g.team[attacker]
    g.attacker = attacker
    g.phase = "attack"
    g.pending = {}


def test_calling_a_sword():
    g = armed()
    setup_attack(g, 0)
    g.act(0, {"type": "attack", "target": 1, "hand": "left"}, 2)
    g.act(1, {"type": "respond", "how": "call"}, 3)
    assert not g.alive[1] and g.alive[0] and g.view(2)["fallenGear"]["1"]["left"] == "shield"
    setup_attack(g, 3)
    g.act(3, {"type": "attack", "target": 0, "hand": "right"}, 4)  # bluff: right hand holds a shield
    g.act(0, {"type": "respond", "how": "call"}, 5)
    assert not g.alive[3] and g.finished and g.winner == 0  # 3 was the Leader


def test_shields_block_and_break():
    g = armed()
    for k in range(SHIELD_LIFE):
        setup_attack(g, 3)
        g.act(3, {"type": "attack", "target": 2, "hand": "left"}, 2 + k)
        g.act(2, {"type": "respond", "how": "shield", "hand": "left"}, 2 + k)
        g.act(3, {"type": "press", "call": False}, 2 + k)
    assert g.hits[2]["left"] == SHIELD_LIFE and g.alive[2]
    setup_attack(g, 3)
    g.act(3, {"type": "attack", "target": 2, "hand": "left"}, 9)
    with pytest.raises(GameError):
        g.act(2, {"type": "respond", "how": "shield", "hand": "left"}, 9)
    g.act(2, {"type": "respond", "how": "shield", "hand": "right"}, 9)
    g.act(3, {"type": "press", "call": True}, 9)  # it was real: the caller falls
    assert not g.alive[3] and g.finished and g.winner == 0


def test_bots_finish():
    for n in (4, 7, 12):
        for seed in range(6):
            assert play_out(SteelBluff, n, seed).finished
