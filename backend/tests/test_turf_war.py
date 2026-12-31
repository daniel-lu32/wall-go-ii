import pytest

from app.games.base import GameError
from app.games.turf_war import TurfWar, gift_rounds, settle

from .harness import make, play_out

V, W, P, B = "vipers", "wolves", "police", "beggars"


def test_settle():
    assert settle([V, V, W, P, B], 4) == ("vipers", [2, 2, 0, 0, 0], 0)
    assert settle([V, V, V, W, B], 4) == ("vipers", [1, 1, 1, 0, 1], 0)  # the odd coin goes to the beggar
    assert settle([V, W, P, P, B, B], 4) == ("police", [0, 0, 2, 2, 0, 0], 0)  # level gangs: police
    assert settle([V, W, B, B, B], 4) == ("police", [0, 0, 1, 1, 1], 1)  # no police: beggars split it, 1 left
    assert settle([V, V, V, V, V, W], 4) == ("vipers", [0] * 6, 4)  # too many mouths: nothing paid, all carried
    assert settle([P, P, P, P], 4) == ("police", [1, 1, 1, 1], 0)  # no gangs at all counts as level


def play_round(g, declared, picks, now=1.0):
    for p, s in enumerate(declared):
        if s is not None and p not in g.declared:
            g.act(p, {"type": "declare", "side": s}, now)
    if g.phase == "declare":
        g.timeout(now)
    for p, s in enumerate(picks):
        g.act(p, {"type": "choose", "side": s}, now)


def test_declare_choose_fine_and_carry():
    g = make(TurfWar, 4)
    assert g.coins == [2, 2, 2, 2] and g.pot() == 4
    with pytest.raises(GameError):
        g.act(0, {"type": "choose", "side": V}, 1)  # declare first
    g.act(0, {"type": "declare", "side": P}, 1)
    with pytest.raises(GameError):
        g.act(0, {"type": "declare", "side": V}, 1)  # one declaration only
    # 0 says police but runs with the vipers; 3 says nothing
    play_round(g, [P, V, W, None], [V, V, W, B])
    last = g.history[-1]
    assert last["side"] == "vipers" and last["earned"] == [2, 2, 0, 0]
    # 0 lied but earned, so no fine; 3 was silent and earned nothing: fined
    assert last["liars"] == [0, 3] and last["fined"] == [3]
    assert g.coins == [4, 4, 2, 1] and g.carry == 1 and g.phase == "reveal"
    g.timeout(10)
    assert g.round == 2 and g.pot() == 5


def test_gifts_move_at_once():
    g = make(TurfWar, 4)
    assert gift_rounds(8) == {3, 7} and gift_rounds(6) == {2, 5}
    for r in range(3):
        play_round(g, [P] * 4, [P] * 4)  # everyone police: an even split
        g.timeout(100 + r)
    assert g.phase == "gift" and g.coins == [5, 5, 5, 5]
    with pytest.raises(GameError):
        g.act(0, {"type": "gift", "to": 0}, 200)
    g.act(0, {"type": "gift", "to": 1}, 200)
    g.act(1, {"type": "gift", "to": 0}, 200)
    g.act(2, {"type": "gift", "to": 0}, 200)
    g.act(3, {"type": "gift", "to": None}, 200)
    assert g.coins == [6, 5, 4, 5] and g.round == 4 and g.phase == "declare"


def test_hidden_until_reveal():
    g = make(TurfWar, 4)
    play_round(g, [V, V, W, P], [V, V, W, P][:0])
    g.act(0, {"type": "choose", "side": W}, 2)
    other = g.view(1)
    assert other["pick"] is None and 0 not in other["pending"] and g.view(0)["pick"] == W
    assert "picks" not in str(other["history"])


def test_bots_finish():
    for n in (4, 7, 12):
        for seed in range(6):
            g = play_out(TurfWar, n, seed)
            assert g.finished and len(g.history) == 8
            assert sum(g.coins) + g.carry == START_TOTAL(n, g)


def START_TOTAL(n, g):
    # coins only enter through the pots; fines and gifts move them around
    return 2 * n + g.opts["pot"] * g.opts["rounds"]
