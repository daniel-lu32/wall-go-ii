import pytest

from app.games.base import GameError
from app.games.five_lamps import POINTS, FiveLamps, band, lamps

from .harness import make, play_out


def bid(g, seat, amount, now=1):
    g.act(seat, {"type": "bid", "amount": amount}, now)


def test_lamps_and_bands():
    assert [lamps(p) for p in (99, 80, 79, 60, 40, 39, 20, 19, 1, 0)] == [5, 5, 4, 4, 3, 2, 2, 1, 1, 0]
    for p in range(100):
        lo, hi = band(lamps(p))
        assert lo <= p <= hi


def test_round_flow_and_hidden_bids():
    g = make(FiveLamps, 2)
    g.leader = 0
    with pytest.raises(GameError):
        bid(g, 1, 5)  # the leader goes first
    bid(g, 0, 30)
    assert g.view(1)["table"] == ["white", None] and g.view(1)["lamps"] == [5, 5]  # nothing comes off yet
    with pytest.raises(GameError):
        bid(g, 1, POINTS + 1)
    bid(g, 1, 9)
    assert g.scores == [1, 0] and g.points == [69, 90] and g.leader == 0
    v = g.view(1)
    assert v["history"][0]["bids"] == [None, 9] and v["history"][0]["colours"] == ["white", "black"] and v["lamps"] == [4, 5]
    bid(g, 0, 5)
    bid(g, 1, 5)
    assert g.scores == [1, 0] and g.leader == 0 and g.history[-1]["winner"] is None


def test_clinch_and_replay():
    g = make(FiveLamps, 2)
    g.leader = 0
    for r in range(5):
        bid(g, g.leader, 1)
        bid(g, 1 - g.leader, 0)
    assert g.finished and g.results()[0]["rank"] == 1 and g.view(1)["history"][0]["bids"] == [1, 0]
    g = make(FiveLamps, 2)
    g.leader = 0
    for r in range(8):  # four wins each
        w, lead = r % 2, g.leader
        bid(g, lead, 2 if lead == w else 0)
        bid(g, 1 - lead, 2 if 1 - lead == w else 0)
    bid(g, g.leader, 1)
    bid(g, 1 - g.leader, 1)  # and a drawn last round
    assert g.replay == 1 and not g.finished and g.points == [POINTS, POINTS]


def test_bots_finish():
    for seed in range(10):
        assert play_out(FiveLamps, 2, seed).finished
