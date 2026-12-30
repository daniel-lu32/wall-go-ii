from app.games.base import GameError
from app.games.blind_bluff import BlindBluff

from .harness import make


def fresh(cards, chips=20, seed=0):
    g = make(BlindBluff, 2, seed=seed, opts={"chips": chips})
    g.cards = list(cards)
    return g


def test_you_never_see_your_own_card():
    g = fresh([3, 9])
    assert g.view(0)["cards"] == [None, 9]
    assert g.view(1)["cards"] == [3, None]
    assert g.view(None)["cards"] == [None, None]


def test_check_check_goes_to_showdown():
    g = fresh([3, 9])
    first = g.to_act
    g.act(first, {"type": "check"}, 1)
    g.act(1 - first, {"type": "check"}, 2)
    assert g.chips == [18, 22] or g.hand_no == 2 and sum(g.chips) + sum(g.bets) + g.carry == 40
    assert g.history[-1]["winner"] == 1


def test_tie_carries_pot():
    g = fresh([5, 5])
    first = g.to_act
    g.act(first, {"type": "raise", "to": 3}, 1)
    g.act(1 - first, {"type": "call"}, 2)
    assert g.carry == 6
    assert g.history[-1]["winner"] is None
    assert sum(g.chips) + sum(g.bets) + g.carry == 40


def test_folding_a_ten_costs_ten_more():
    g = fresh([10, 2])
    g.to_act = 1
    g.act(1, {"type": "raise", "to": 4}, 1)
    g.act(0, {"type": "fold"}, 2)
    rec = g.history[-1]
    assert rec["winner"] == 1 and rec["fine"] == 10
    assert sum(g.chips) + sum(g.bets) + g.carry == 40


def test_raise_limits_and_turns():
    g = fresh([4, 6], chips=10)
    first = g.to_act
    try:
        g.act(1 - first, {"type": "check"}, 1)
        raise AssertionError("acted out of turn")
    except GameError:
        pass
    lg = g.legal(first)
    assert lg["raise_max"] == 10
    try:
        g.act(first, {"type": "raise", "to": 11}, 1)
        raise AssertionError("over-raise accepted")
    except GameError:
        pass


def test_all_in_tie_is_run_out_not_lost():
    g = fresh([7, 7], chips=10)
    first = g.to_act
    g.act(first, {"type": "raise", "to": 10}, 1)
    g.act(1 - first, {"type": "call"}, 2)
    # both all in on a tie: the carried 10 chips must still exist somewhere
    assert sum(g.chips) + sum(g.bets) + g.carry == 20
    if g.finished:
        assert sorted(g.chips) == [0, 20]


def test_chips_are_conserved_through_bot_games():
    from .harness import play_out

    for seed in range(20):
        g = play_out(BlindBluff, 2, seed)
        fines_ok = sum(g.chips) + g.carry
        assert fines_ok == 40, (seed, g.chips, g.carry)
