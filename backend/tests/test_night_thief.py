from app.games.base import GameError
from app.games.night_thief import NightThief

from .harness import make, play_out


def vote_all(g, target_of):
    for i in range(g.n):
        g.act(i, {"type": "vote", "target": target_of(i)}, 1)


def test_theft_and_swap():
    g = make(NightThief, 8)
    t = g.thief
    tv = g.village[t]
    mates = [i for i in g.members(tv) if i != t]
    other = g.members(1 - tv)
    victim = mates[0]
    scapegoat = other[0]

    def target_of(i):
        if g.village[i] == tv:
            return victim if i != victim else mates[1] if len(mates) > 1 else t
        return scapegoat if i != scapegoat else other[1]

    vote_all(g, target_of)
    # thief not exiled: everyone else in their village loses one
    assert g.gold[t] == len(mates)
    assert all(g.gold[i] == 9 for i in mates)
    assert g.village[victim] == 1 - tv and g.village[scapegoat] == tv


def test_exiling_the_thief_stops_the_theft():
    g = make(NightThief, 6)
    t = g.thief
    tv = g.village[t]
    other = g.members(1 - tv)

    def target_of(i):
        if g.village[i] == tv:
            return t if i != t else next(j for j in g.members(tv) if j != t)
        return other[0] if i != other[0] else other[1]

    vote_all(g, target_of)
    assert g.gold[t] == 0 and g.village[t] == 1 - tv


def test_votes_must_stay_in_the_village():
    g = make(NightThief, 6)
    a = g.members(0)[0]
    b = g.members(1)[0]
    try:
        g.act(a, {"type": "vote", "target": b}, 1)
        raise AssertionError("voted across villages")
    except GameError:
        pass


def test_tallies_are_anonymous_and_thief_hidden():
    g = play_out(NightThief, 8, seed=3)
    assert len(g.tallies) == 5
    assert all(t["gold"] == sorted(t["gold"], reverse=True) for t in g.tallies)
    g2 = make(NightThief, 8)
    others = [i for i in range(8) if i != g2.thief]
    assert g2.view(others[0])["isThief"] is False and g2.view(others[0])["thief"] is None
    assert g2.view(g2.thief)["isThief"] is True
