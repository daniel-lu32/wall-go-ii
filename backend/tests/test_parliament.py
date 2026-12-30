import pytest

from app.games.base import GameError
from app.games.parliament import MAX_LAWS, Parliament, score_table

from .harness import make, play_out


def chips(r=0, b=0, g=0, y=0):
    return {"red": r, "blue": b, "green": g, "yellow": y}


def law(kind, colour, n, by=0):
    return {"id": 0, "by": by, "kind": kind, "colour": colour, "n": n, "text": ""}


def test_scoring_rules():
    hands = [chips(2, 2), chips(1, 1, 1, 1), chips(0, 0, 4)]
    assert score_table([], hands) == [4, 4, 4]
    assert score_table([law("value", "red", 3), law("value", "red", 0)], hands) == [2, 3, 4]  # latest value law wins
    assert score_table([law("most", "green", 5)], hands) == [4, 4, 9]
    assert score_table([law("fewest", "red", 3)], hands) == [4, 4, 1]
    assert score_table([law("pairs", "red", 3), law("none", "green", 2), law("set", None, 5)], hands) == [4 + 3 + 2, 4 + 5, 4]


def ready(n=3):
    g = make(Parliament, n)
    g.chips = [chips(2, 2), chips(1, 1, 1, 1), chips(0, 0, 4)][:n] + [chips(1, 1, 1, 1)] * (n - 3)
    return g


def test_propose_vote_and_pass():
    g = ready()
    with pytest.raises(GameError):
        g.act(0, {"type": "propose", "kind": "value", "colour": "red", "n": 7}, 1)  # not on the card
    g.act(0, {"type": "propose", "kind": "value", "colour": "red", "n": 4}, 1)
    assert g.floor["text"] == "Red chips are worth 4 points each."
    g.act(1, {"type": "propose", "kind": "set", "n": 10}, 1)
    assert len(g.queue) == 1
    with pytest.raises(GameError):
        g.act(1, {"type": "propose", "kind": "set", "n": 5}, 1)  # one bill waiting at a time
    g.act(0, {"type": "vote", "vote": "approve"}, 2)
    g.act(1, {"type": "vote", "vote": "oppose"}, 2)
    assert g.view(2)["voted"] == [0, 1]
    g.act(2, {"type": "vote", "vote": "approve"}, 2)
    assert len(g.laws) == 1 and g.seals[0] == 2 and g.floor["kind"] == "set"
    assert g.view(0)["me"]["score"] >= 2 * 4 + 2


def test_seals_and_clashes():
    g = ready()
    g.act(0, {"type": "propose", "kind": "most", "colour": "red", "n": 5}, 1)
    g.act(0, {"type": "vote", "vote": "sign"}, 2)
    g.act(1, {"type": "vote", "vote": "oppose"}, 2)
    g.act(2, {"type": "vote", "vote": "oppose"}, 2)
    assert len(g.laws) == 1 and g.seals[0] == 1  # used one, earned one
    g.act(2, {"type": "propose", "kind": "none", "colour": "red", "n": 6}, 3)
    g.act(0, {"type": "vote", "vote": "veto"}, 3)
    g.act(1, {"type": "vote", "vote": "sign"}, 3)
    g.act(2, {"type": "vote", "vote": "approve"}, 3)
    assert len(g.laws) == 2 and "cancelled" in g.results_log[-1]["how"]
    with pytest.raises(GameError):
        g.act(1, {"type": "propose", "kind": "pairs", "colour": "red", "n": 9}, 4)


def test_amendments_and_the_eighth_law():
    g = ready()
    g.laws = [law("most", "red", 3)]
    g.act(1, {"type": "propose", "kind": "most", "colour": "red", "n": 8}, 1)
    for p in range(3):
        g.act(p, {"type": "vote", "vote": "approve"}, 1)
    assert [x["n"] for x in g.laws] == [8]
    g.laws = [law(k, c, 2, by=1) for k, c in [("most", "blue"), ("value", "red"), ("value", "blue"), ("value", "green"), ("value", "yellow"), ("pairs", "red"), ("none", "red")]]
    g.act(0, {"type": "propose", "kind": "set", "n": 3}, 1)
    for p in range(3):
        g.act(p, {"type": "vote", "vote": "approve"}, 2)
    assert len(g.laws) == MAX_LAWS and g.laws[0]["kind"] == "value" and g.laws[-1]["kind"] == "set"


def test_personal_bills_and_withdraw():
    g = ready()
    g.personal = [{"kind": "rich", "colour": "red"}, {"kind": "sparse", "colour": "red"}, {"kind": "silent", "colour": "green"}]
    assert not g.personal_met(0) and g.personal_met(1) and g.personal_met(2)
    g.laws = [law("value", "red", 3)]
    assert g.personal_met(0)
    assert g.totals()[0] == 2 * 3 + 2 + 6
    g.act(1, {"type": "propose", "kind": "set", "n": 3}, 1)
    g.act(2, {"type": "propose", "kind": "set", "n": 5}, 1)
    g.act(2, {"type": "withdraw", "bill": g.queue[0]["id"]}, 1)
    assert g.queue == [] and g.left[2] == 4


def test_time_up_finishes_the_open_vote_first():
    g = ready()
    g.act(0, {"type": "propose", "kind": "set", "n": 3}, g.end_time - 2)
    g.timeout(g.end_time)
    assert not g.finished and g.floor is not None
    g.timeout(g.vote_end)
    assert g.finished and len(g.results_log) == 1


def test_bots_finish():
    for n in (3, 7, 12):
        for seed in range(3):
            g = play_out(Parliament, n, seed)
            assert g.finished
