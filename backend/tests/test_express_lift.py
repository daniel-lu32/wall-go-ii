import pytest

from app.games.base import GameError
from app.games.express_lift import TOP, ExpressLift  # noqa: F401

from .harness import make, play_out


def test_crews_and_hidden_tips():
    g = make(ExpressLift, 5)
    assert sorted(len(c) for c in g.crews) == [2, 3]
    with pytest.raises(GameError):
        g.act(0, {"type": "place", "floor": 3, "value": 1}, 1)  # shaft floor
    g.act(0, {"type": "place", "floor": 4, "value": 2}, 1)
    g.act(0, {"type": "place", "floor": 4, "value": 1}, 1)
    assert len(g.view(0)["tips"]) == 2 and g.view(1)["tips"] == []
    g.act(0, {"type": "remove", "floor": 4}, 1)
    assert g.left[0] == {1: 7, 2: 2}
    with pytest.raises(GameError):
        g.act(0, {"type": "ready"}, 1)
    g.act(0, {"type": "scatter"}, 1)
    g.act(0, {"type": "ready"}, 1)
    assert g.left[0] == {1: 0, 2: 0} and len([t for t in g.tips if t["owner"] == 0]) == 10


def ride(g, seed_tips):
    g.tips = seed_tips
    g.left = [{1: 0, 2: 0} for _ in range(g.n)]
    for p in range(g.n):
        g.act(p, {"type": "ready"}, 1)
    assert g.phase == "ride" and g.round == 1


def test_moves_shafts_and_tips():
    g = make(ExpressLift, 4)
    g.crews = [[0, 1], [2, 3]]
    g.crew_of = {0: 0, 1: 0, 2: 1, 3: 1}
    ride(g, [{"floor": 10, "owner": 2, "value": 2}, {"floor": 1, "owner": 0, "value": 1}, {"floor": 2, "owner": 1, "value": 1}])
    g.act(0, {"type": "press", "value": 1}, 2)
    g.act(1, {"type": "press", "value": 1}, 2)
    assert g.view(2)["pressed"] == [0, 1] and "myPress" in g.view(2) and g.view(2)["myPress"] is None
    g.act(2, {"type": "press", "value": 1}, 2)
    g.act(3, {"type": "press", "value": 0}, 2)
    assert g.cars == [2, 1]
    assert g.points == [1, 1, 0, 0] and len(g.tips) == 1
    g.act(0, {"type": "press", "value": 0}, 3)
    g.act(1, {"type": "press", "value": 1}, 3)
    g.act(2, {"type": "press", "value": 1}, 3)
    g.act(3, {"type": "press", "value": 1}, 3)
    assert g.cars == [10, 10]  # both cars stop on 3 and ride the express shaft to 10
    assert g.points[2] == 2 and g.history[-1]["rides"][0] == [3, 10]


def test_reaching_the_top_pays_the_bonus():
    g = make(ExpressLift, 4)
    g.crews = [[0, 1], [2, 3]]
    g.crew_of = {0: 0, 1: 0, 2: 1, 3: 1}
    ride(g, [])
    g.cars = [TOP - 1, 4]
    for p in range(4):
        g.act(p, {"type": "press", "value": 1}, 2)
    assert g.finished and g.topped == [0] and g.points == [2, 2, 0, 0]
    assert {r["seat"]: r["rank"] for r in g.results()} == {0: 1, 1: 1, 2: 3, 3: 3}


def test_timeouts_press_go_and_rounds_run_out():
    g = make(ExpressLift, 4, opts={"rounds": 15})
    g.timeout(g.deadline)
    assert g.phase == "ride" and all(not any(v.values()) for v in g.left)
    while not g.finished:
        g.timeout(g.deadline)
    assert g.round <= 15


def test_bots_finish():
    for n in (4, 7, 10):
        for seed in range(4):
            g = play_out(ExpressLift, n, seed)
            assert g.finished
