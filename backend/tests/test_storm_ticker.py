import pytest

from app.games.base import GameError
from app.games.storm_ticker import START_CASH, StormTicker

from .harness import make, play_out


def market(n=3):
    g = make(StormTicker, n)
    g.prices = [5, 2, 4, 10]
    g.moves[0] = [1, -3, 0, 2]
    g.pool = [6, 1, 6, 6]
    g.first = 0
    return g


def test_orders_fill_sales_first_then_buys_in_order():
    g = market()
    with pytest.raises(GameError):
        g.act(0, {"type": "order", "hold": [3, 0, 0, 0]}, 1)  # $15 > $10
    with pytest.raises(GameError):
        g.act(0, {"type": "order", "hold": [8, 0, 0, 0]}, 1)
    g.act(0, {"type": "order", "hold": [0, 1, 0, 0]}, 1)  # wants the one Cobalt share
    g.act(1, {"type": "order", "hold": [0, 1, 2, 0]}, 1)  # also wants Cobalt, but buys after 0
    assert g.view(2)["ordered"] == [0, 1] and g.view(1)["me"]["order"] == [0, 1, 2, 0]
    g.act(2, {"type": "order", "hold": [2, 0, 0, 0]}, 1)
    assert g.hold[0] == [0, 1, 0, 0] and g.hold[1] == [0, 0, 2, 0] and g.hold[2] == [2, 0, 0, 0]
    assert g.cash == [8, 2, 0]
    # moves: Amber 5->6, Cobalt 2->1 (floor 1), Jade flat
    assert g.prices[:3] == [6, 1, 4] and g.worth(2) == 12 and g.worth(0) == 9
    assert g.day == 2 and g.first == 1 and g.view(0)["last"]["mine"] == [0, 1, 0, 0]


def test_timeout_keeps_holdings_and_game_ends():
    g = market()
    for _ in range(g.days):
        g.timeout(g.deadline)
    assert g.finished and all(g.worth(p) == START_CASH for p in range(3))
    assert g.view(0)["moves"] is not None


def test_bots_finish():
    for n in (3, 7, 12):
        for seed in range(5):
            g = play_out(StormTicker, n, seed)
            assert g.finished and all(0 <= x <= 7 for h in g.hold for x in h)
