import pytest

from app.games.base import GameError
from app.games.changing_hands import ChangingHands, deck

from .harness import make, play_out


def test_deck_sizes():
    assert deck(13).count("noble") == 5 and deck(13).count("commoner") == 7 and deck(13).count("convict") == 1
    for n in range(5, 14):
        d = deck(n)
        assert len(d) == n and d.count("convict") == 1 and d.count("commoner") >= 2


def table():
    g = make(ChangingHands, 5)
    g.card = ["noble", "commoner", "convict", "commoner", "noble"]
    g.known = list(g.card)
    return g


def offer(g, a, b, kind, now=1001):
    g.act(a, {"type": "offer", "target": b, "kind": kind}, now)
    return next(o["id"] for o in g.offers.values() if o["from"] == a)


def test_official_scores_and_once_per_pair():
    g = table()
    oid = offer(g, 0, 1, "official")
    with pytest.raises(GameError):
        offer(g, 0, 3, "official")  # one offer out at a time
    g.act(1, {"type": "respond", "offer": oid, "accept": True}, 1002)
    assert g.card[:2] == ["commoner", "noble"] and g.points[:2] == [1, 0]
    assert g.view(1)["me"]["card"] == "noble" and g.view(0)["me"]["log"][0] == {"with": 1, "kind": "official", "got": "commoner", "gain": 1}
    assert g.view(3)["points"] is None and g.view(3)["officials"] == [[0, 1]]
    with pytest.raises(GameError):
        offer(g, 1, 0, "official")
    # the convict passes to a commoner: +2, and the passer is noted
    oid = offer(g, 2, 3, "official")
    g.act(3, {"type": "respond", "offer": oid, "accept": True}, 1003)
    assert g.points[2] == 2 and g.passer == 2 and g.card[3] == "convict"


def test_quiet_swaps_hide_cards_and_mirror_offers_shake():
    g = table()
    offer(g, 3, 2, "quiet")
    g.act(2, {"type": "offer", "target": 3, "kind": "quiet"}, 1002)  # same ask both ways: done
    assert g.card[3] == "convict" and g.view(3)["me"]["card"] is None and g.points == [0] * 5 and g.passer is None
    assert g.view(0)["officials"] == [] and not g.offers


def test_end_ranks_convict_last_with_bonus():
    g = table()
    oid = offer(g, 2, 1, "official")
    g.act(1, {"type": "respond", "offer": oid, "accept": True}, 1002)
    g.timeout(g.end_time)
    assert g.finished and g.holder == 1 and g.points[2] == 2 + 3
    res = {r["seat"]: r for r in g.results()}
    assert res[1]["rank"] == 5 and res[2]["rank"] == 1


def test_bots_finish():
    for n in (5, 9, 13):
        for seed in range(3):
            g = play_out(ChangingHands, n, seed)
            assert g.finished and len(g.trades) > 0
