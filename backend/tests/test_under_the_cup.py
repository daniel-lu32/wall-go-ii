from app.games.base import GameError
from app.games.under_the_cup import UnderTheCup

from .harness import make, play_out


def test_betting_limits_and_payout():
    g = make(UnderTheCup, 2)
    a = g.bettor
    b = 1 - a
    assert g.limits(a) == (1, 2)  # half of the rival's 4
    try:
        g.act(a, {"type": "bet", "amount": 3, "symbol": "sun"}, 1)
        raise AssertionError("over the limit")
    except GameError:
        pass
    g.act(a, {"type": "bet", "amount": 2, "symbol": "sun"}, 1)
    assert g.limits(b) == (4, 4)
    cup = g.cups[0]
    g.act(b, {"type": "bet", "amount": 4, "symbol": cup}, 2)
    assert g.chips[b] == 4 + 8
    assert g.chips[a] == (4 + 4 if cup == "sun" else 4 - 2)


def test_symbols_hidden_until_reveal():
    g = make(UnderTheCup, 2)
    a = g.bettor
    g.act(a, {"type": "bet", "amount": 1, "symbol": "moon"}, 1)
    assert g.view(1 - a)["bets"][a] == {"amount": 1, "symbol": None}
    assert g.view(a)["bets"][a]["symbol"] == "moon"
    assert all(c is None for c in g.view(a)["cups"])


def test_hiders_fill_cups_and_back_a_duelist():
    g = make(UnderTheCup, 4)
    assert g.phase == "hide" and sorted(g.awaiting()) == [2, 3]
    for h in (2, 3):
        mine = g.view(h)["myRounds"]
        g.act(h, {"type": "hide", "symbols": ["star"] * len(mine), "back": 0}, 1)
    assert g.phase == "bet"
    assert all(c == "star" for c in g.cups)
    assert g.view(2)["cups"][g.view(2)["myRounds"][0]] == "star"
    assert g.view(0)["cups"][0] is None


def test_games_end_with_chips_accounted():
    for n in (2, 3, 6):
        for seed in range(8):
            g = play_out(UnderTheCup, n, seed)
            assert len(g.results()) == n
