import pytest

from app.games.base import GameError
from app.games.hand_picked import CROWD, HandPicked, outcome, throw_for

from .harness import make, play_out


def test_outcomes():
    assert outcome("rock", "scissors") == "win" and outcome("rock", "paper") == "lose" and outcome("rock", "rock") == "draw"
    for h in ("rock", "paper", "scissors"):
        for r in ("win", "lose", "draw"):
            assert outcome(throw_for(r, h), h) == r


def test_round_pays_and_reveals():
    g = make(HandPicked, 2)
    g.hands = ["rock"] * 4 + ["paper"] * 4 + ["scissors"] * 4
    g.tips = [[0, 1, 2], [4, 5, 6]]
    c, b = g.challenger(), g.bettor()
    assert g.view(b)["crowd"][0]["tip"] is None or b == 0
    with pytest.raises(GameError):
        g.act(b, {"type": "pick", "spectator": 0, "throw": "rock"}, 1)
    g.act(c, {"type": "pick", "spectator": 8, "throw": "rock"}, 1)  # rock vs scissors: a win
    assert g.view(c)["pick"] == {"spectator": 8, "throw": "rock"}
    g.act(b, {"type": "bet", "call": "win"}, 2)
    assert g.chips[b] == 16 and g.chips[c] == 14 and g.phase == "reveal"
    assert g.view(c)["crowd"][8]["hand"] == "scissors"
    g.timeout(g.deadline)
    assert g.round == 2 and g.challenger() == b
    with pytest.raises(GameError):
        g.act(b, {"type": "pick", "spectator": 8, "throw": "rock"}, 3)  # already used
    g.act(b, {"type": "pick", "spectator": 0, "throw": "paper"}, 3)  # paper vs rock: a win
    g.act(c, {"type": "bet", "call": "draw"}, 4)  # wrong: challenger gets the stake
    assert g.chips[b] == 17 and g.chips[c] == 13


def test_tips_private_and_busting():
    g = make(HandPicked, 2, opts={"chips": 10})
    t0 = g.tips[0][0]
    assert g.view(0)["crowd"][t0]["tip"] is not None and g.view(1)["crowd"][t0]["tip"] is None
    g.chips = [1, 19]
    g.round = 9
    g.first = 0  # round 9: seat 0 challenges
    assert g.challenger() == 0
    spec = next(i for i in range(CROWD) if i not in g.used)
    g.phase = "pick"
    g.act(0, {"type": "pick", "spectator": spec, "throw": "rock"}, 1)
    g.act(1, {"type": "bet", "call": outcome("rock", g.hands[spec])}, 2)
    g.timeout(g.deadline)
    assert g.finished and g.chips == [0, 20] and g.results()[1]["rank"] == 1


def test_bots_finish():
    for seed in range(30):
        g = play_out(HandPicked, 2, seed)
        assert g.finished and sum(g.chips) == 30
