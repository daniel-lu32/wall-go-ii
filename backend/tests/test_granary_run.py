from app.games.base import GameError
from app.games.granary_run import GranaryRun

from .harness import make, play_out


def test_split_per_ticket_and_only_totals_public():
    g = make(GranaryRun, 3)
    g.act(0, {"type": "send", "valley": 2, "ridge": 0}, 1)
    g.act(1, {"type": "send", "valley": 1, "ridge": 0}, 1)
    assert g.view(2)["history"] == []
    g.act(2, {"type": "send", "valley": 0, "ridge": 1}, 1)
    # valley: 3 tickets -> 2 loaves each; ridge: 1 ticket -> 3
    assert g.bread == [4, 2, 3]
    assert g.history[0] == {"round": 1, "tickets": [3, 1], "share": [2, 3]}
    assert g.view(1)["myOrders"] == [[1, 0]]
    assert g.view(1)["scores"] is None


def test_remainders_are_lost():
    g = make(GranaryRun, 4)
    for i in range(4):
        g.act(i, {"type": "send", "valley": 1, "ridge": 0}, 1)
    assert g.bread == [1, 1, 1, 1]  # 6 // 4


def test_extra_tickets_cost_a_loaf():
    g = make(GranaryRun, 3, opts={"tickets": 3})
    g.act(0, {"type": "send", "valley": 0, "ridge": 5}, 1)
    assert g.tickets[0] == 0 and g.bought[0] == 2
    g2 = make(GranaryRun, 3, opts={"tickets": 3, "extra": False})
    try:
        g2.act(0, {"type": "send", "valley": 4, "ridge": 0}, 1)
        raise AssertionError("bought extra when not allowed")
    except GameError:
        pass


def test_bots_finish_all_rounds():
    for n in (3, 8, 13):
        g = play_out(GranaryRun, n, seed=n)
        assert len(g.history) == 5
