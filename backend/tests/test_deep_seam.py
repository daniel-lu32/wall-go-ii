import pytest

from app.games.base import GameError
from app.games.deep_seam import DeepSeam

from .harness import make, play_out


def mine(n=6):
    g = make(DeepSeam, n)
    g.crews = [[0, 1, 2], [3, 4, 5]]
    g.crew_of = {p: (0 if p < 3 else 1) for p in range(6)}
    g.session = 1  # crew 0 digs
    return g


def order(g, amounts):
    for p, a in amounts.items():
        g.act(p, {"type": "order", "amount": a}, 1)


def test_orders_then_dig_and_cover():
    g = mine()
    with pytest.raises(GameError):
        g.act(0, {"type": "order", "amount": 5}, 1)  # miners don't order
    order(g, {3: 2, 4: 5, 5: 10})
    assert g.phase == "dig"
    g.bag = ["copper", "bomb", "gold", "gold", "gold", "gold"]  # pops from the end
    for _ in range(4):
        g.act(g.foreman(), {"type": "dig"}, 2)
    assert g.haul() == 20
    g.act(g.foreman(), {"type": "stop"}, 3)
    # 20 covers 17: orders paid, greed: 5 (ordered 10) hands 10 to 3 (ordered 2); crew splits 3
    assert g.ore == [1, 1, 1, 12, 5, 0]


def test_short_haul_and_collapse():
    g = mine()
    order(g, {3: 10, 4: 10, 5: 10})
    g.bag = ["gold", "silver"]
    g.act(g.foreman(), {"type": "dig"}, 2)
    g.act(g.foreman(), {"type": "stop"}, 2)
    assert g.ore[:3] == [1, 1, 1] and g.ore[3:] == [0, 0, 0]  # 3 < 30: crew keeps it all
    # next session: crew 1 digs, crew 0 orders, three bombs collapse it
    order(g, {0: 4, 1: 4, 2: 9})
    g.bag = ["bomb", "bomb", "gold", "bomb"]
    for _ in range(4):
        if g.phase == "dig":
            g.act(g.foreman(), {"type": "dig"}, 3)
    assert g.history[-1]["collapsed"]
    assert g.ore[:3] == [1 + 4 + 5, 1 + 4 + 4, 1 + 9 - 9] and g.ore[3:] == [0, 0, 0]


def test_bots_finish():
    for n in (4, 7, 12):
        for seed in range(5):
            assert play_out(DeepSeam, n, seed).finished
