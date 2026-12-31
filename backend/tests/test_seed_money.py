import pytest

from app.games.base import GameError
from app.games.seed_money import BONUS, START, SeedMoney, assign_seeds

from .harness import make, play_out


def test_seeds_go_to_the_lowest():
    assert assign_seeds({0: 14, 1: 3, 2: 8}, [9, 12]) == {1: 12, 2: 9}
    assert assign_seeds({0: 5}, [2, 7, 1]) == {0: 7}


def setup_round(g, cards, seeds, pile):
    g.cards = dict(cards)
    g.seeds = list(seeds)
    g.pile = list(pile)


def test_round_flow_and_showdown():
    g = make(SeedMoney, 3)
    g.first = 0
    g.round = 0
    g._next_round(0)
    assert g.order == [0, 1, 2]
    setup_round(g, {0: 14, 1: 3, 2: 8}, [9], [1, 12, 6])  # pile pops from the end
    with pytest.raises(GameError):
        g.act(1, {"type": "draw"}, 1)
    g.act(0, {"type": "draw"}, 1)  # draws 6
    assert g.view(0)["drawn"] == 6 and g.view(1)["drawn"] is None
    g.act(0, {"type": "keep", "card": 14}, 1)
    g.act(1, {"type": "sow"}, 2)  # sows 12
    assert g.seeds == [12, 9]
    g.act(2, {"type": "draw"}, 3)  # draws 1
    g.act(2, {"type": "keep", "card": 8}, 3)
    assert g.phase == "bet"
    g.act(0, {"type": "fight", "stake": 3}, 4)
    g.act(1, {"type": "fight"}, 4)
    g.act(2, {"type": "fight"}, 4)
    # 3 + 12 = 15, 8 + 9 = 17, 14: seat 2 wins 9 + bonus
    assert g.phase == "reveal" and g.last["winner"] == 2
    assert g.chips == [START - 3, START - 3, START - 3 + 9 + BONUS]
    assert {r["seat"]: r["total"] for r in g.last["fighters"]} == {0: 14, 1: 15, 2: 17}


def test_ties_go_toward_the_lead_and_void_rounds():
    g = make(SeedMoney, 3)
    g.first = 0
    g.round = 0
    g._next_round(0)
    setup_round(g, {0: 10, 1: 4, 2: 9}, [6], [2, 3, 5])
    for p in range(3):
        g.act(p, {"type": "draw"}, 1)
        g.act(p, {"type": "keep", "card": g.cards[p]}, 1)
    g.act(0, {"type": "fold"}, 2)
    g.act(1, {"type": "fight", "stake": 1}, 2)
    g.act(2, {"type": "fight"}, 2)
    # 4 + 6 = 10 vs 9: seat 1 wins outright
    assert g.last["winner"] == 1
    g.timeout(g.deadline)
    for p in g.order:
        g.act(p, {"type": "draw"}, 3)
        g.act(p, {"type": "keep", "card": g.cards[p]}, 3)
    for p in g.order:
        g.act(p, {"type": "fold"}, 4)
    assert g.last["winner"] is None and g.last["pot"] == 0


def test_bots_finish():
    for n in (3, 5, 7):
        for seed in range(6):
            g = play_out(SeedMoney, n, seed)
            assert g.finished
