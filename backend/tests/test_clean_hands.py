import pytest

from app.games.base import GameError
from app.games.clean_hands import CleanHands

from .harness import make, play_out


def duel(g, a, b, ca, cb, now=10):
    g.act(a, {"type": "challenge", "target": b}, now)
    g.act(b, {"type": "accept", "target": a}, now)
    g.act(a, {"type": "play", "value": ca}, now)
    g.act(b, {"type": "play", "value": cb}, now)


def test_duels_score_the_higher_card_and_spend_both():
    g = make(CleanHands, 3)
    duel(g, 0, 1, 3, 1)
    assert g.points == [1, 0, 0] and g.hand[0] == [3, 3, 2] and g.hand[1] == [2, 3, 3]
    duel(g, 1, 2, 2, 2)
    assert g.points == [1, 0, 0] and g.log[-1]["winner"] is None


def test_challenges_are_private_and_mutual_ones_start_a_duel():
    g = make(CleanHands, 3)
    g.act(0, {"type": "challenge", "target": 1}, 1)
    assert g.view(1)["incoming"] == [0] and g.view(2)["incoming"] == []
    g.act(1, {"type": "challenge", "target": 0}, 1)
    assert g.in_duel.get(0) == g.in_duel.get(1) is not None
    with pytest.raises(GameError):
        g.act(2, {"type": "challenge", "target": 0}, 1)


def test_trades_need_both_sides_and_the_cards():
    g = make(CleanHands, 3)
    with pytest.raises(GameError):
        g.act(0, {"type": "offer", "target": 1, "give": [4, 0, 0], "get": [0, 0, 0]}, 1)
    g.act(0, {"type": "offer", "target": 1, "give": [2, 0, 0], "get": [0, 0, 1]}, 1)
    oid = g.view(1)["offersIn"][0]["id"]
    g.act(1, {"type": "respond", "offer": oid, "accept": True}, 2)
    assert g.hand[0] == [1, 3, 4] and g.hand[1] == [5, 3, 2]
    g.act(2, {"type": "offer", "target": 0, "give": [1, 0, 0], "get": [0, 0, 0]}, 3)
    g.act(0, {"type": "respond", "offer": g.view(0)["offersIn"][0]["id"], "accept": False}, 3)
    assert g.hand[2] == [3, 3, 3]


def test_slow_duellist_plays_at_random_and_time_up_zeroes_held_cards():
    g = make(CleanHands, 3, opts={"minutes": 4})
    g.act(0, {"type": "challenge", "target": 1}, 1000)
    g.act(1, {"type": "accept", "target": 0}, 1000)
    g.act(0, {"type": "play", "value": 3}, 1001)
    assert g.deadline == 1030
    g.timeout(1030)
    assert not g.duels and sum(g.hand[1]) == 8
    g.timeout(g.end_time)
    assert g.finished and all(r["score"] == 0 for r in g.results())


def test_game_ends_when_no_duel_is_possible():
    g = make(CleanHands, 3)
    g.hand = [[0, 0, 1], [0, 0, 1], [0, 0, 0]]
    g.points = [2, 1, 0]
    duel(g, 0, 1, 3, 3)
    assert g.finished
    res = {r["seat"]: r for r in g.results()}
    assert res[0]["rank"] == 1 and res[0]["score"] == 2


def test_bots_finish():
    for n in (3, 6, 12):
        for seed in range(4):
            g = play_out(CleanHands, n, seed)
            assert g.finished
