import time

import pytest

from app.games.base import GameError
from app.games.rigged_derby import HORSES, ROUNDS, RiggedDerby, holds

from .harness import make, play_out


def test_race_is_fixed_strict_and_clues_are_true():
    for seed in range(20):
        g = make(RiggedDerby, 6, seed)
        totals = [sum(m[h] for m in g.moves) for h in range(HORSES)]
        assert len(set(totals)) == HORSES and max(totals) >= 20
        assert len(g.clues) == 6 and len(g.extras) == 3
        for c in g.clues + g.extras:
            assert holds(c, g.order, g.moves)


def test_betting_rules_and_privacy():
    g = make(RiggedDerby, 3)
    with pytest.raises(GameError):
        g.act(0, {"type": "bet", "bets": {"1": 2, "2": 2}}, 1)  # four chips
    g.act(0, {"type": "bet", "bets": {"1": 2, "3": 1}}, 1)
    assert g.bank[0] == 17 and g.bets[0][0] == 2
    with pytest.raises(GameError):
        g.act(0, {"type": "pass"}, 1)  # one decision per round
    assert g.view(1)["myBets"] == [0] * HORSES and g.view(1)["tote"][0] == 2
    assert g.view(1)["clues"] != g.view(0)["clues"] or g.clues[0] == g.clues[1]
    g.act(1, {"type": "pass"}, 1)
    g.act(2, {"type": "pass"}, 1)
    assert g.round == 1 and g.history


def test_no_bets_near_the_finish():
    g = make(RiggedDerby, 3)
    g.round = 11
    near = [h + 1 for h, p in enumerate(g.positions()) if p >= 17]
    if near:
        with pytest.raises(GameError):
            g.act(0, {"type": "bet", "bets": {str(near[0]): 1}}, 1)


def test_buying_a_clue_is_private_and_exclusive():
    g = make(RiggedDerby, 3)
    g.act(1, {"type": "buy", "clue": 0}, 1)
    assert g.bank[1] == 18 and g.view(1)["extras"][0]["text"]
    assert g.view(0)["extras"][0] == {"owner": 1, "text": None}
    with pytest.raises(GameError):
        g.act(0, {"type": "buy", "clue": 0}, 1)


def test_settlement_shares_losing_chips():
    g = make(RiggedDerby, 3)
    first, second, loser = g.order[0], g.order[1], g.order[5]
    g.bets = [[0] * HORSES for _ in range(3)]
    g.bets[0][first - 1] = 3
    g.bets[1][second - 1] = 1
    g.bets[2][loser - 1] = 8
    g._settle()
    assert g.payouts == [9.0, 3.0, 0.0]


def test_bots_finish_quickly():
    t = time.perf_counter()
    for n in (3, 6, 10):
        g = play_out(RiggedDerby, n, n)
        assert g.finished and g.round == ROUNDS and g.payouts is not None
    assert time.perf_counter() - t < 20
