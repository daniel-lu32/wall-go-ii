import pytest

from app.games.base import GameError
from app.games.kings_ledger import KingsLedger

from .harness import make, play_out


def fresh(n=6):
    g = make(KingsLedger, n)
    g.rebels = {0, 1}
    return g


def test_ledgers_never_go_down():
    g = fresh()
    g.ledgers[0] = [{"digit": 5, "entrant": 1, "round": 1, "rise": 5}]
    g.hand = [3, 5, 9, 0]
    assert sorted(g.options_for(g.hand)) == [(0, 1), (1, 0), (1, 1), (2, 0), (2, 1), (3, 1)]
    who = g.entrant()
    with pytest.raises(GameError):
        g.act(who, {"type": "place", "index": 0, "ledger": 0}, 1)
    with pytest.raises(GameError):
        g.act((who + 1) % 6, {"type": "place", "index": 1, "ledger": 0}, 1)
    g.act(who, {"type": "place", "index": 1, "ledger": 0}, 1)
    assert g.total(0) == 10 and g.ledgers[0][-1]["entrant"] == 1 and g.view(who)["me"]["hand"] is None


def play_round(g, now=1):
    while g.phase == "place":
        a = g.bot_action(g.entrant())
        g.act(g.entrant(), a, now)


def test_round_court_and_jail():
    g = fresh()
    play_round(g)
    assert g.phase == "court" and g.view(2)["me"]["entrant"] is not None
    g.act(2, {"type": "claim", "entrant": 1}, 2)
    assert g.view(3)["claims"][-1] == {"2": 1}
    with pytest.raises(GameError):
        g.act(2, {"type": "vote", "target": 2}, 2)
    for p in range(6):
        g.act(p, {"type": "vote", "target": 3 if p != 3 else 4}, 2)
    assert g.phase == "jail" and g.king == 3
    with pytest.raises(GameError):
        g.act(3, {"type": "jail", "seats": [3, 4]}, 3)
    g.act(3, {"type": "jail", "seats": [0, 5]}, 3)
    assert g.jailed == {0, 5} and g.round == 2 and len(g.entrants[-1]) == 4 and 0 not in g.entrants[-1]
    with pytest.raises(GameError):
        g.act(0, {"type": "vote", "target": 2}, 4)


def test_bust_and_final_vote():
    g = fresh()
    g.ledgers[1] = [{"digit": 9, "entrant": 1, "round": 1, "rise": 9}] * 5 + [{"digit": 9, "entrant": 1, "round": 1, "rise": 0}]
    g.ledgers[1] = g.ledgers[1] * 1
    g.limit = 60
    g.hand = [9, 9, 9, 9]
    g.act(g.entrant(), {"type": "place", "index": 0, "ledger": 1}, 1)
    assert g.final and g.phase == "court"
    for p in range(6):
        g.act(p, {"type": "vote", "target": 2 if p != 2 else 3}, 2)
    g.act(2, {"type": "jail", "seats": [0, 1]}, 3)
    assert g.finished and g.winner == "loyalists"
    assert {r["seat"]: r["rank"] for r in g.results()}[0] == 2


def test_full_ledgers_win_for_loyalists():
    g = fresh()
    g.ledgers = [[{"digit": 1, "entrant": 1, "round": 1, "rise": 0}] * g.slots, [{"digit": 1, "entrant": 1, "round": 1, "rise": 0}] * (g.slots - 1)]
    g.hand = [1, 2, 3, 4]
    g.act(g.entrant(), {"type": "place", "index": 0, "ledger": 1}, 1)
    assert g.finished and g.winner == "loyalists"


def test_bots_finish():
    for n in (6, 9, 12):
        for seed in range(5):
            assert play_out(KingsLedger, n, seed).finished
