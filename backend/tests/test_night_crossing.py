import pytest

from app.games.base import GameError
from app.games.night_crossing import NightCrossing

from .harness import make, play_out


def drafted(n):
    g = make(NightCrossing, n)
    while g.phase == "draft":
        g.act(g.picker, {"type": "pick", "target": g.pool()[0]}, 1)
    return g


def test_draft_alternates_and_balances():
    g = make(NightCrossing, 5)
    g.act(0, {"type": "pick", "target": 4}, 1)
    assert g.picker == 1
    with pytest.raises(GameError):
        g.act(0, {"type": "pick", "target": 3}, 1)
    g.act(1, {"type": "pick", "target": 3}, 1)
    g.act(0, {"type": "pick", "target": 2}, 1)
    assert g.members == [[0, 4, 2], [1, 3]] and g.phase == "cross"
    assert [d for d, _ in g.schedule] == [0, 1, 4, 3, 2]


def round_of(g, crossers, call):
    if g.call is None:
        g.act(g.defender, {"type": "call", "call": call}, 2)
    for a in g.attackers():
        g.act(a, {"type": "cross", "cross": a in crossers}, 2)


def test_uncalled_crossings_score_progressively_and_called_ones_are_out():
    g = drafted(4)  # Gold: 0, 2 · Garnet: 1, 3
    assert g.members == [[0, 2], [1, 3]] and g.defender == 0
    round_of(g, {1}, "none")
    assert g.points[1] == 1
    round_of(g, {0, 2}, "cross")  # Garnet's 1 defends and calls it
    assert g.out[0] and g.out[2] and g.points[0] == 0
    round_of(g, {1}, "none")  # Gold has no calls left? It has one: 2 - 1 = 1 unused
    assert g.points[1] == 1 + 2


def test_a_wrong_call_gives_a_free_crossing():
    g = drafted(4)
    round_of(g, set(), "cross")
    assert g.phase == "free" and g.awaiting() == [1]
    g.act(1, {"type": "free", "target": 3}, 3)
    assert g.points[3] == 1 and g.history[-1]["free"] == 3


def test_call_cap_forces_none():
    g = drafted(4)  # each team: 2 players, 1 "crossed" call
    round_of(g, set(), "cross")
    g.act(1, {"type": "free", "target": 1}, 3)
    round_of(g, set(), "none")  # Garnet defends
    assert g.defender == 2 and g.forced and g.call == "none"
    with pytest.raises(GameError):
        g.act(2, {"type": "call", "call": "cross"}, 4)
    round_of(g, {1, 3}, "none")
    assert g.points[1] == 1 + 2 and g.points[3] == 1


def test_random_teams_and_results():
    g = make(NightCrossing, 6, opts={"teams": "random"})
    assert g.phase == "cross" and sorted(len(m) for m in g.members) == [3, 3]
    g.points[g.members[1][1]] = 5
    g.finish()
    res = {r["seat"]: r for r in g.results()}
    assert all(res[i]["won"] for i in g.members[1]) and not res[0]["won"]


def test_teammates_see_choices_and_defenders_dont():
    g = drafted(6)
    a = g.attackers()
    g.act(a[0], {"type": "cross", "cross": True}, 2)
    assert g.view(a[1])["teamChoices"] == {str(a[0]): True}
    assert g.view(g.defender)["teamChoices"] == {}


def test_bots_finish():
    for n in (4, 7, 12):
        for seed in range(4):
            play_out(NightCrossing, n, seed)
