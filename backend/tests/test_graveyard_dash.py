import pytest

from app.games.base import GameError
from app.games.graveyard_dash import TRACK, GraveyardDash, mover

from .harness import make, play_out


def test_mover_passes_ties_down():
    assert mover(["ghost", "ghost", "witch"]) == "ghost"
    assert mover(["ghost", "witch"]) is None
    assert mover(["ghost", "ghost", "witch", "witch", "pumpkin"]) == "pumpkin"
    assert mover([]) is None


def backed(n=4):
    g = make(GraveyardDash, n)
    picks = [["ghost", "witch"], ["ghost", "pumpkin"], ["werewolf", "skeleton"], ["witch", "skeleton"]]
    with pytest.raises(GameError):
        g.act(0, {"type": "back", "monsters": ["ghost"]}, 1)
    for p in range(n):
        g.act(p, {"type": "back", "monsters": picks[p % 4]}, 1)
    return g


def test_box_and_rounds():
    g = backed()
    assert g.phase == "place" and len(g.box) == 12 and g.box.count("ghost") == 2 and g.box.count("werewolf") == 3
    assert sorted(c for h in g.hands for c in h) == sorted(g.box)
    g.hands = [["ghost", "ghost", "witch"], ["witch", "pumpkin", "werewolf"], ["skeleton", "ghost", "pumpkin"], ["werewolf", "werewolf", "skeleton"]]
    with pytest.raises(GameError):
        g.act(0, {"type": "place", "squares": [4, 4, 3]}, 2)
    g.act(0, {"type": "place", "squares": [4, 4, 1]}, 2)  # ghost, ghost on 4; witch on 1
    g.act(1, {"type": "place", "squares": [1, 2, 2]}, 2)  # witch on 1; mummy, werewolf on 2 (tie)
    g.act(2, {"type": "place", "squares": [2, 4, 1]}, 2)  # skeleton on 2, ghost on 4, mummy on 1
    g.act(3, {"type": "place", "squares": [2, 2, 1]}, 2)  # werewolf x2 on 2, skeleton on 1
    # square 1: witch x2, mummy, skeleton -> witch +1; square 2: mummy, werewolf x3, skeleton -> werewolf +2; square 4: ghost x3 -> ghost +4
    assert g.pos == {"ghost": 4, "werewolf": 2, "witch": 1, "pumpkin": 0, "skeleton": 0} and g.round == 2


def test_finish_and_scoring():
    g = backed()
    g.pos = {"ghost": TRACK - 1, "werewolf": 10, "witch": 12, "pumpkin": 3, "skeleton": 10}
    g.hands = [["ghost"] * 3, ["witch"] * 3, ["pumpkin"] * 3, ["skeleton"] * 3]
    for p in range(4):
        g.act(p, {"type": "place", "squares": [4, 4, 4] if p == 0 else [1, 1, 1] if p == 1 else [2, 2, 2]}, 2)
    # square 1: witch +1 (13); square 2: mummy x3 vs skeleton x3 -> tie, nobody; square 4: ghost crosses
    assert g.finished
    assert g.finish_order[0] == ["ghost"] and g.finish_order[1] == ["witch"]
    # backers: 0 ghost+witch = 3+2; 1 ghost+pumpkin = 3; 2 werewolf+skeleton tie for 3rd = 1+1; 3 witch+skeleton = 2+1
    assert g.points == [5, 3, 2, 3]
    assert g.view(1)["backs"][0] == ["ghost", "witch"]


def test_bots_finish():
    for n in (4, 8, 12):
        for seed in range(3):
            assert play_out(GraveyardDash, n, seed).finished
