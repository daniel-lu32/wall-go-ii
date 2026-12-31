import pytest

from app.games.base import GameError
from app.games.verdict import CRIMINALS, MAX_DISBANDS, Verdict

from .harness import make, play_out


def setup_roles(g, criminals, boss, leader):
    g.criminals, g.boss, g.leader = set(criminals), boss, leader


def test_roles_and_knowledge():
    for n in range(5, 13):
        g = make(Verdict, n)
        assert len(g.criminals) == CRIMINALS[n] and g.boss in g.criminals and g.leader not in g.criminals
    g = make(Verdict, 6)
    setup_roles(g, [0, 1], boss=0, leader=2)
    assert g.known(2) == [1] and g.known(1) == [] and g.known(0) == [1] and g.known(3) == []
    assert [g.role(p) for p in range(4)] == ["boss", "criminal", "leader", "citizen"]
    v = g.view(3)
    assert v["me"]["role"] == "citizen" and v["roles"] is None


def seat_jury(g, jury, approve=True, now=1):
    g.foreman = g.foreman
    g.act(g.foreman, {"type": "jury", "seats": jury}, now)
    for p in range(g.n):
        g.act(p, {"type": "vote", "approve": approve}, now)


def test_trials_disbands_and_verdicts():
    g = make(Verdict, 5)
    setup_roles(g, [0, 1], boss=0, leader=2)
    g.foreman = 2
    with pytest.raises(GameError):
        g.act(2, {"type": "jury", "seats": [2, 3, 4]}, 1)  # the first jury has two seats
    seat_jury(g, [2, 3])
    assert g.phase == "deliberate"
    with pytest.raises(GameError):
        g.act(3, {"type": "ballot", "guilty": False}, 1)  # citizens always convict
    g.act(2, {"type": "ballot", "guilty": True}, 1)
    g.act(3, {"type": "ballot", "guilty": True}, 1)
    assert g.guilty == 1 and g.phase == "propose" and g.foreman == 3
    seat_jury(g, [1, 3, 4])
    g.act(1, {"type": "ballot", "guilty": False}, 2)
    g.act(3, {"type": "ballot", "guilty": True}, 2)
    g.act(4, {"type": "ballot", "guilty": True}, 2)
    assert g.acquitted == 1 and g.history[-1]["notGuilty"] == 1
    for k in range(MAX_DISBANDS):
        seat_jury(g, [0, 1] if g.size() == 2 else [0, 1, 2], approve=False)
    assert g.acquitted == 2 and g.disbands == 0 and g.history[-1].get("forced")


def test_losing_side_gets_one_accusation():
    g = make(Verdict, 5)
    setup_roles(g, [0, 1], boss=0, leader=2)
    g.guilty = 2
    g.foreman = 3
    seat_jury(g, [3, 4] if g.size() == 2 else [2, 3, 4])
    for p in g.jury:
        g.act(p, {"type": "ballot", "guilty": True}, 1)
    assert g.phase == "accuse" and sorted(g.accusers) == [0, 1]
    assert g.view(0)["accusing"] and not g.view(3)["accusing"]
    g.act(0, {"type": "accuse", "target": 2}, 2)
    g.act(1, {"type": "accuse", "target": 2}, 2)
    assert g.finished and g.winner == "criminals"
    assert {r["seat"]: r["rank"] for r in g.results()} == {0: 1, 1: 1, 2: 2, 3: 2, 4: 2}


def test_bots_finish():
    for n in (5, 8, 12):
        for seed in range(4):
            assert play_out(Verdict, n, seed).finished
