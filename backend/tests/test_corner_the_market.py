import pytest

from app.games.base import GameError
from app.games.corner_the_market import CornerTheMarket

from .harness import make, play_out


def test_deck_scales_with_the_table():
    g = make(CornerTheMarket, 8)
    assert g.sizes == [8, 8, 8, 7, 7, 7, 7, 7] and g.bombs_total == 5
    assert all(sum(h) == 8 for h in g.hand)
    assert sum(sum(h) for h in g.hand) == 64
    for n in (4, 6, 10):
        g = make(CornerTheMarket, n)
        assert sum(g.sizes) + g.bombs_total == 8 * n


def blank(g):
    return [0] * g.kinds


def cards(g, **kw):
    out = blank(g)
    for k, v in kw.items():
        out[g.B if k == "bomb" else int(k[1:])] = v
    return out


def test_trades_must_move_an_even_number_of_cards():
    g = make(CornerTheMarket, 4)
    g.hand = [cards(g, c0=4, c1=4), cards(g, c1=4, c2=4), cards(g, c2=1, c3=7), cards(g, c0=4, c2=3, bomb=1)]
    with pytest.raises(GameError):
        g.act(0, {"type": "offer", "target": 1, "give": cards(g, c0=1)}, 1)
    with pytest.raises(GameError):
        g.act(0, {"type": "offer", "target": 1, "give": cards(g, c0=2), "get": cards(g, c2=1)}, 1)
    with pytest.raises(GameError):
        g.act(0, {"type": "offer", "target": 1, "give": cards(g, c0=5), "get": cards(g, c2=1)}, 1)
    with pytest.raises(GameError):
        g.act(0, {"type": "offer", "target": 1, "give": cards(g, c0=1), "get": cards(g, c2=1), "giveCoins": 1, "getCoins": 1}, 1)
    g.act(0, {"type": "offer", "target": 1, "give": cards(g, c0=2), "giveCoins": 3}, 1)  # 2-for-0 is fine
    assert len(g.view(1)["offersIn"]) == 1 and g.view(2)["offersIn"] == [] and len(g.view(0)["offersOut"]) == 1


def test_accepting_swaps_cards_and_coins_and_lapses_stale_offers():
    g = make(CornerTheMarket, 4)
    g.hand = [cards(g, c0=4, c1=4), cards(g, c1=4, c2=4), cards(g, c2=1, c3=7), cards(g, c0=4, c2=3, bomb=1)]
    g.act(0, {"type": "offer", "target": 1, "give": cards(g, c0=4), "get": cards(g, c2=2), "giveCoins": 2}, 1)
    g.act(0, {"type": "offer", "target": 2, "give": cards(g, c0=1), "get": cards(g, c3=1)}, 1)
    oid = g.view(1)["offersIn"][0]["id"]
    g.act(1, {"type": "respond", "offer": oid, "accept": True}, 2)
    assert g.hand[0] == cards(g, c1=4, c2=2) and g.hand[1] == cards(g, c0=4, c1=4, c2=2)
    assert g.coins[0] == 8 and g.coins[1] == 12
    assert g.view(2)["offersIn"] == []  # player 0 no longer holds coal
    assert g.deals[-1]["a"] == 0 and "for 2 timber" in g.view(0)["ledger"][-1]


def test_cornering_a_commodity_wins_and_most_bombs_come_last():
    g = make(CornerTheMarket, 4)
    g.hand = [cards(g, c0=7, c1=1), cards(g, c0=1, c1=3, c2=2, bomb=2), cards(g, c2=5, c3=3), cards(g, c1=3, c3=4, bomb=1)]
    g.act(0, {"type": "offer", "target": 1, "give": cards(g, c1=1), "get": cards(g, c0=1)}, 1)
    g.act(1, {"type": "respond", "offer": g.view(1)["offersIn"][0]["id"], "accept": True}, 2)
    assert g.finished and g.reason == "set" and g.winners == [0] and g.losers == [1]
    res = {r["seat"]: r for r in g.results()}
    assert res[0]["rank"] == 1 and res[0]["score"] == 20 and res[1]["rank"] == 4


def test_defusing_can_hand_someone_every_bomb():
    g = make(CornerTheMarket, 4)
    assert g.bombs_total == 3
    g.hand = [cards(g, c0=4, c1=2, bomb=2), cards(g, c0=4, c2=3, bomb=1), cards(g, c1=6, c2=1, c3=1), cards(g, c2=3, c3=6)]
    g.act(1, {"type": "defuse"}, 1)
    assert g.coins[1] == 5 and g.in_play() == 2
    assert g.finished and g.reason == "bombs" and g.winners == [0] and g.losers == [2]


def test_time_up_puts_the_bomb_holder_last():
    g = make(CornerTheMarket, 5)
    g.hand = [cards(g, c0=8), cards(g, c1=8), cards(g, c2=5, bomb=3), cards(g, c3=7, c2=1), cards(g, c4=7, c2=1)]
    g.timeout(g.deadline)
    assert not g.finished  # just the heartbeat
    g.timeout(g.end_time)
    assert g.finished and g.reason == "time" and g.losers == [2]
    assert {r["seat"]: r["rank"] for r in g.results()}[2] == 5


def test_bots_finish():
    for n in (4, 7, 10):
        for seed in range(3):
            g = play_out(CornerTheMarket, n, seed)
            assert g.finished
