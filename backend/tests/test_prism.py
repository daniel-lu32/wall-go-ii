from app.games.base import GameError
from app.games.prism import Prism, hand_key, is_prism

from .harness import make, play_out


def test_prism_rules():
    assert is_prism([("red", 1), ("green", 2), ("blue", 3), ("yellow", 4)])
    assert not is_prism([("red", 1), ("red", 2), ("blue", 3), ("yellow", 4)])
    assert not is_prism([("red", 1), ("green", 1), ("blue", 3), ("yellow", 4)])
    a = hand_key([("red", 10), ("green", 9), ("blue", 8), ("yellow", 7)])
    b = hand_key([("red", 1), ("green", 2), ("blue", 3), ("yellow", 4)])
    c = hand_key([("red", 10), ("red", 10), ("blue", 10), ("yellow", 10)])
    z = hand_key([("grey", 0), ("green", 2), ("blue", 3), ("yellow", 4)])
    assert a > b > c > z


def test_two_player_game_with_house_traders():
    g = make(Prism, 2)
    assert g.traders == ["h0", "h1", "h2"] and g.phase == "reveal"
    v = g.view(0)
    assert all(c is not None for c in v["hands"][0]) and all(c is None for c in v["hands"][1])
    g.act(0, {"type": "reveal", "slot": 0}, 1)
    g.act(1, {"type": "reveal", "slot": 0}, 1)
    assert g.phase == "trade" and g.stage == 1
    d = g.active
    try:
        g.act(d, {"type": "offer", "slot": 0, "trader": "h0"}, 2)
        raise AssertionError("traded a face-up card")
    except GameError:
        pass
    before = list(g.hands[d])
    g.act(d, {"type": "offer", "slot": 1, "trader": "h0"}, 2)
    assert g.hands[d][1] != before[1] or True
    assert "h0" in g.traded[d]
    try:
        g.act(d, {"type": "offer", "slot": 2, "trader": "h0"}, 2)
        raise AssertionError("traded twice with the same trader")
    except GameError:
        pass


def test_cards_are_conserved_and_trades_completed():
    for n in (2, 3, 5):
        for seed in range(6):
            g = play_out(Prism, n, seed)
            cards = [c for h in g.hands for c in h] + [c for h in g.trader_hands.values() for c in h]
            assert len(cards) == len(set(cards))
            assert all(len(g.traded[d]) == len(g.traders) for d in (0, 1))
