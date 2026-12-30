from app.games.base import GameError
from app.games.outbreak import Outbreak

from .harness import make, play_out


def humans(g):
    return [i for i in range(g.n) if i not in g.zombie]


def test_human_handshake_scores_and_is_once_only():
    g = make(Outbreak, 6)
    a, b = humans(g)[:2]
    g.act(a, {"type": "offer", "target": b}, 1)
    assert g.view(b)["incoming"] == [a]
    g.act(b, {"type": "accept", "target": a}, 1)
    assert g.points[a] == g.points[b] == 1
    try:
        g.act(a, {"type": "offer", "target": b}, 2)
        raise AssertionError("shook twice")
    except GameError:
        pass


def test_bite_and_cure():
    g = make(Outbreak, 6)
    z = next(iter(g.initial))
    h = humans(g)[0]
    g.act(z, {"type": "offer", "target": h}, 1)
    g.act(h, {"type": "accept", "target": z}, 1)
    assert h in g.zombie and g.view(h)["me"]["zombie"] and g.view(h)["me"]["cure"]
    g.act(h, {"type": "cure"}, 2)
    assert h not in g.zombie and g.cures[h] == 0


def test_mutual_offers_shake_and_status_is_private():
    g = make(Outbreak, 7)
    a, b = humans(g)[:2]
    g.act(a, {"type": "offer", "target": b}, 1)
    g.act(b, {"type": "offer", "target": a}, 1)
    assert frozenset((a, b)) in g.shaken
    assert g.view(a)["reveal"] is None


def test_no_handshake_costs_a_point_and_counts_are_public():
    g = make(Outbreak, 5)
    for i in range(5):
        g.act(i, {"type": "done"}, 1)
    assert g.points == [-1] * 5 and g.period == 2
    assert g.counts[0]["humans"] == 4


def test_bots_finish():
    for n in (5, 8, 12):
        for seed in range(4):
            play_out(Outbreak, n, seed)
