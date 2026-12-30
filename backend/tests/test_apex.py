import pytest

from app.games.apex import ORDER, Apex
from app.games.base import GameError

from .harness import make, play_out

SIX = ["lion", "deer", "crocodile", "rabbit", "hyena", "duck"]


def start(n, roles=None):
    g = make(Apex, n)
    if roles:
        g.role = list(roles)
    for i in range(g.n):
        g.act(i, {"type": "peek", "target": (i + 1) % g.n}, 1)
    assert g.phase == "move" and g.round == 1
    return g


def move_all(g, where):
    for i, h in enumerate(where):
        if g.alive[i] and g.loc[i] is None:
            g.act(i, {"type": "move", "habitat": h}, 2)
    assert g.phase == "hunt"


def pass_all(g):
    for i in g.awaiting():
        g.act(i, {"type": "pass"}, 3)


def test_deal_and_peek():
    g = make(Apex, 8)
    assert sorted(g.role) == sorted(ORDER[:8])
    g.act(0, {"type": "peek", "target": 3}, 1)
    assert g.known[0][3] == g.role[3]
    assert "peek at" in g.view(0)["me"]["notes"][-1]["text"]
    assert g.view(1)["me"]["notes"] == []


def test_locations_stay_hidden_until_everyone_moves():
    g = start(6, SIX)
    g.act(0, {"type": "move", "habitat": "plains"}, 2)
    assert g.view(1)["where"] == {}
    assert g.view(0)["me"]["where"] == "plains"


def test_attacks_resolve_top_down():
    g = start(6, SIX)
    move_all(g, ["plains", "plains", "river", "forest", "plains", "river"])
    assert sorted(g.awaiting()) == [0, 2, 4]  # the deer, rabbit and duck can't attack
    g.act(0, {"type": "attack", "target": 4}, 3)  # the lion takes the hyena...
    g.act(4, {"type": "attack", "target": 1}, 3)  # ...so the hyena never reaches the deer
    g.act(2, {"type": "attack", "target": 5}, 3)
    assert not g.alive[4] and g.alive[1] and not g.alive[5]
    assert g.round == 2 and g.phase == "move"
    assert g.view(3)["fallen"] == {"4": "hyena", "5": "duck"}


def test_attacking_upward_fails_privately():
    g = start(6, SIX)
    move_all(g, ["plains", "plains", "river", "forest", "plains", "sky"])
    g.act(4, {"type": "attack", "target": 0}, 3)  # the hyena tries the lion
    g.act(0, {"type": "pass"}, 3)
    assert all(g.alive)
    assert "came to nothing" in g.notes[4][-1]["text"]


def test_away_from_home_must_return():
    g = start(6, SIX)
    move_all(g, ["river", "plains", "river", "forest", "plains", "sky"])
    pass_all(g)
    assert g.loc[0] == "plains" and g.view(0)["me"]["mustReturn"]
    with pytest.raises(GameError):
        g.act(0, {"type": "move", "habitat": "river"}, 4)
    assert g.loc[5] is None  # the duck has no home to go back to


def test_big_predators_starve():
    g = start(6, SIX)
    for _ in range(2):
        move_all(g, ["plains", "forest", "river", "forest", "sky", "sky"])
        pass_all(g)
    assert not g.alive[0] and not g.alive[2]
    assert {d["how"] for d in g.history[-1]["deaths"]} == {"starved"}


def test_mouse_bites_the_lion():
    g = start(7, SIX + ["mouse"])
    move_all(g, ["plains", "plains", "river", "forest", "sky", "sky", "plains"])
    g.act(0, {"type": "attack", "target": 1}, 3)
    g.act(6, {"type": "attack", "target": 0}, 3)
    pass_all(g)
    assert not g.alive[0] and not g.alive[1] and g.alive[6]


def test_chameleon_shows_another_animal():
    g = make(Apex, 12)
    c = g.seat_of("chameleon")
    p = (c + 1) % 12
    g.act(p, {"type": "peek", "target": c}, 1)
    assert g.known[p][c] not in ("chameleon", g.role[p])


def test_goals():
    g = make(Apex, 11)
    seat = g.seat_of
    assert not g.wins(seat("hyena"))
    g.alive[seat("lion")] = False
    assert g.wins(seat("hyena"))
    g.champion = seat("hyena")
    assert g.wins(seat("crow"))
    assert not g.wins(seat("otter"))
    g.alive[seat("crocodile")] = False
    assert g.wins(seat("otter")) and not g.wins(seat("snake"))
    g.alive[seat("deer")] = False
    assert g.wins(seat("snake"))
    res = g.results()
    assert {r["seat"] for r in res if r["won"]} == {i for i in range(11) if g.wins(i)}


def test_bots_finish():
    for n in (6, 9, 13):
        for seed in range(4):
            g = play_out(Apex, n, seed)
            assert g.finished and g.champion is not None or n < 11
