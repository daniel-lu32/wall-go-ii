from app.games.bean_jar import BeanJar

from .harness import make, play_out


def test_fuller_jar_scores_and_only_loser_total_is_told():
    g = make(BeanJar, 4)
    a, b = g.members(0), g.members(1)
    for i in a:
        g.act(i, {"type": "drop", "beans": 3}, 1)
    for i in b:
        g.act(i, {"type": "drop", "beans": 1}, 1)
    assert g.points == [1, 0]
    assert g.history[-1] == {"round": 1, "winner": 0, "told": 2}
    v = g.view(b[0])
    assert v["beans"] is None and v["myBeans"] == 9


def test_hero_and_goat():
    g = make(BeanJar, 4, opts={"target": 2})
    a, b = g.members(0), g.members(1)
    for _ in range(2):
        g.act(a[0], {"type": "drop", "beans": 3}, 1)
        g.act(a[1], {"type": "drop", "beans": 1}, 1)
        g.act(b[0], {"type": "drop", "beans": 0}, 1)
        g.act(b[1], {"type": "drop", "beans": 2}, 1)
    assert g.finished and g.points == [2, 0]
    r = {x["seat"]: x for x in g.results()}
    assert r[a[1]]["rank"] == 1 and r[a[1]]["won"]
    assert r[a[0]]["won"] and not r[b[0]]["won"]
    assert r[b[1]]["rank"] == 4


def test_bots_finish():
    for n in (4, 7, 12):
        g = play_out(BeanJar, n, seed=n)
        assert g.finished
