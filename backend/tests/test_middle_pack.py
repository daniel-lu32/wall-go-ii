import pytest

from app.games.base import GameError
from app.games.middle_pack import TRACK, MiddlePack

from .harness import make, play_out


def table(roles):
    g = make(MiddlePack, len(roles))
    g.roles = list(roles)
    g.start = 0
    return g


def pick_all(g, cards, now=1, extra=None):
    for p, c in enumerate(cards):
        if p in g.running():
            a = {"type": "pick", "card": c}
            a.update((extra or {}).get(p, {}))
            g.act(p, a, now)


def test_cards_cycle_and_passives():
    g = table(["pusher", "anchor", "sprinter", "snail", "shield"])
    with pytest.raises(GameError):
        g.act(0, {"type": "pick", "card": 5}, 1)
    pick_all(g, [2, 3, 4, 1, 2])
    # p0 to 2; p1 to 3; p2 sprints 5; p3 snail stays 0; p4 lands on p0's square (2) but has a shield
    assert g.pos == [2, 3, 5, 0, 2]
    assert g.hands[0] == [1, 3, 4] and g.view(4)["hands"][2] == [1, 2, 3]
    pick_all(g, [1, 1, 1, 2, 1])
    # p1 (start rotates to 1) moves to 4; p2 to 6; p3 to 2 -> lands on the pusher (p0 at 2) -> 3; p4 to 3; p0 to 3 lands on... no pusher effect on self; anchor p1 at 4: 5 is one ahead
    assert g.pos[3] == 3


def test_anchor_pulls_back():
    g = table(["anchor", "pusher", "sprinter", "snail", "shield"])
    g.pos = [5, 0, 3, 0, 0]
    pick_all(g, [1, 1, 3, 1, 1])
    # p0 anchor moves to 6 first; p2 moves 3 -> 6 (pusher p1 at 1, no) ... lands at 6 = anchor's square, not one ahead
    assert g.pos[0] == 6 and g.pos[2] == 6


def test_powers_and_finish_order():
    g = table(["swapper", "jailer", "echo", "rewind", "thief"])
    g.pos = [0, 20, 10, 10, 10]
    pick_all(g, [1, 1, 4, 2, 1], extra={0: {"power": True, "target": 1}, 2: {"power": True}, 3: {"power": True}, 4: {"power": True, "target": 2}})
    assert g.pos[0] == 21 and g.pos[1] == 1  # swapped, then moved 1 each
    assert g.pos[2] == 18 and g.pos[3] == 8 and len(g.hands[4]) == 4
    with pytest.raises(GameError):
        g.act(0, {"type": "pick", "card": 2, "power": True, "target": 1}, 2)


def test_scoring_favours_the_middle():
    g = table(["pusher", "anchor", "sprinter", "snail", "shield"])
    g.pos = [TRACK - 1, TRACK - 2, TRACK - 3, TRACK - 4, 0]
    pick_all(g, [1, 2, 3, 4, 1])
    assert g.finished and g.finished_order[-1] == 4
    res = {r["seat"]: r["rank"] for r in g.results()}
    assert res[g.finished_order[2]] == 1


def test_bots_finish():
    for n in (5, 7, 10):
        for seed in range(5):
            assert play_out(MiddlePack, n, seed).finished
