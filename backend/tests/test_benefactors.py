import pytest

from app.games.base import GameError
from app.games.benefactors import PURSE, Benefactors

from .harness import make, play_out


def pledge(g, p, inv, don, now=1):
    g.act(p, {"type": "pledge", "invest": inv, "donate": don}, now)


def test_unmatched_top_investor_and_misers():
    g = make(Benefactors, 4)
    with pytest.raises(GameError):
        pledge(g, 0, PURSE, 1)
    pledge(g, 0, 20, 5)
    pledge(g, 1, 20, 1)  # matched 20s cancel out
    pledge(g, 2, 15, 1)
    pledge(g, 3, 3, 4)
    assert g.crowns == [0, 0, 1, 0] and g.misers == [0, 1, 0, 0]  # 2 tied for least but took the crown
    assert g.purse == [75, 79, 84, 93] and g.round == 2
    v = g.view(1)
    assert v["history"][0]["mine"] == [20, 1] and v["history"][0]["bids"] is None and v["purse"] == 79


def test_no_crown_when_everything_matches_and_final_ranking():
    g = make(Benefactors, 3, opts={"rounds": 5})
    for p in range(3):
        pledge(g, p, 5, 2)
    assert g.crowns == [0, 0, 0] and g.misers == [1, 1, 1]
    g.crowns = [3, 3, 0]
    g.misers = [1, 2, 0]
    for _ in range(4):
        g.timeout(g.deadline + 0.01)  # nobody pledges: everyone gives 0 and is a miser
    assert g.finished
    ranks = {r["seat"]: r["rank"] for r in g.results()}
    assert ranks[0] == 1 and ranks[1] == 2 and ranks[2] == 3
    assert g.view(0)["purses"] is not None and g.view(0)["history"][0]["bids"] is not None


def test_bots_finish():
    for n in (3, 7, 12):
        for seed in range(3):
            assert play_out(Benefactors, n, seed).finished
