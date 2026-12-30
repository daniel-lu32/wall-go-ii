import pytest

from app.games.ballot_box import BallotBox
from app.games.base import GameError

from .harness import make, play_out


def nominate(g, runners):
    for i in range(g.n):
        g.act(i, {"type": "run", "run": i in runners}, 1)


def test_too_few_candidates_are_drafted():
    g = make(BallotBox, 5)
    nominate(g, {2})
    assert g.phase == "campaign" and len(g.candidates) == 2 and 2 in g.candidates
    for c in g.candidates:
        assert g.chips[c][c] == 20


def test_chips_move_privately_and_only_if_held():
    g = make(BallotBox, 4)
    nominate(g, {0, 1})
    g.act(0, {"type": "give", "target": 3, "colour": 0, "count": 5}, 2)
    assert g.chips[0][0] == 15 and g.chips[3][0] == 5
    assert g.view(3)["wallet"][0] == 5 and g.view(2)["wallet"][0] == 0
    with pytest.raises(GameError):
        g.act(3, {"type": "give", "target": 2, "colour": 0, "count": 6}, 2)
    g.act(3, {"type": "give", "target": 2, "colour": 0, "count": 2}, 2)  # chips can be passed on
    assert g.chips[2][0] == 2


def test_polls_then_vote_then_payout():
    g = make(BallotBox, 5)
    nominate(g, {0, 1, 4})
    g.act(4, {"type": "withdraw"}, 2)
    with pytest.raises(GameError):
        g.act(1, {"type": "withdraw"}, 2)  # two must remain
    g.act(0, {"type": "give", "target": 2, "colour": 0, "count": 7}, 2)
    for i, c in enumerate([0, 1, 0, 0, 1]):
        g.act(i, {"type": "intend", "candidate": c}, 3)
    for _ in range(3):
        g.timeout(g.deadline)
    assert len(g.polls) == 3 and g.polls[-1]["counts"] == {"0": 3, "1": 2} and g.phase == "vote"
    for i, c in enumerate([0, 1, 0, 0, 1]):
        g.act(i, {"type": "vote", "candidate": c}, 4)
    assert g.finished and g.winner == 0
    res = {r["seat"]: r for r in g.results()}
    assert res[0]["score"] == 13 and res[2]["score"] == 7
    assert res[1]["rank"] == 5  # fewest votes comes last


def test_bots_finish():
    for n in (4, 7, 12):
        for seed in range(4):
            g = play_out(BallotBox, n, seed)
            assert g.finished and g.winner is not None
