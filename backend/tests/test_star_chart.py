import pytest

from app.games.base import GameError
from app.games.star_chart import BUST_AT, MAX_BLACK, StarChart, best_forming

from .harness import make, play_out


def hand(**kw):
    h = {"red": 0, "yellow": 0, "blue": 0, "green": 0, "white": 0, "black": 0}
    h.update(kw)
    return h


def test_forming_uses_wilds_wisely():
    assert best_forming(hand(red=2, white=1, blue=4), []) == ["queen"]
    assert sorted(best_forming(hand(red=3, yellow=3, white=1), [])) == ["archer", "ram"]
    assert best_forming(hand(red=3), ["ram"]) == []


def sky(g, colours):
    g.sky = [{"id": i + 1, "colour": c} for i, c in enumerate(colours)]
    g.next_star = len(colours) + 1


def test_clashing_cards_are_void_and_lowest_picks_first():
    g = make(StarChart, 4)
    sky(g, ["red", "red", "yellow", "blue", "green", "white", "green", "black"])
    for p, n in enumerate([1, 3, 3, 5]):
        g.act(p, {"type": "choose", "n": n}, 1)
    assert g.cards == [1, 3, 3, 5] and g.current() == 0 and g.need() == 1
    with pytest.raises(GameError):
        g.act(3, {"type": "take", "stars": [1, 2, 3, 4, 5]}, 2)  # not your pick yet
    with pytest.raises(GameError):
        g.act(0, {"type": "take", "stars": [1, 2]}, 2)  # exactly one
    g.act(0, {"type": "take", "stars": [6]}, 2)
    assert g.held[0]["white"] == 1 and g.current() == 3 and g.need() == 5
    with pytest.raises(GameError):
        g.act(3, {"type": "take", "stars": [6, 1, 2, 3, 4]}, 3)  # already taken
    g.held[3]["red"] = 1
    g.act(3, {"type": "take", "stars": [1, 2, 3, 4, 5]}, 3)
    assert g.held[3]["red"] == 0 and g.formed[3] == ["ram"] and g.points[3] == 2
    assert g.round == 2 and g.phase == "choose"
    assert sum(1 for s in g.sky if s["colour"] == "black") == 2 and len([s for s in g.sky if s["colour"] != "black"]) == 7


def test_black_stars_cap_and_bust():
    g = make(StarChart, 3)
    sky(g, ["black"] * MAX_BLACK + ["red"])
    g.held[1]["black"] = BUST_AT - 1
    for p, n in enumerate([2, 1, 3]):
        g.act(p, {"type": "choose", "n": n}, 1)
    g.act(1, {"type": "take", "stars": [1]}, 2)
    assert g.finished and g.bust == 1
    assert {r["seat"]: r["rank"] for r in g.results()}[1] == 3


def test_three_constellations_win_at_once():
    g = make(StarChart, 3)
    g.formed[2] = ["ram", "archer"]
    g.points[2] = 5
    g.held[2] = hand(blue=4)
    sky(g, ["blue", "black", "red"])
    for p, n in enumerate([4, 4, 1]):
        g.act(p, {"type": "choose", "n": n}, 1)
    g.act(2, {"type": "take", "stars": [1]}, 2)
    assert g.finished and g.winner == 2 and g.results()[0]["seat"] == 2


def test_rounds_run_out_and_timeouts_pick_for_you():
    g = make(StarChart, 3, opts={"rounds": 8})
    g.round = 8  # the final round: only one black star is in the sky, so nobody can fall
    for _ in range(200):
        if g.finished:
            break
        g.timeout(g.deadline + 0.01)
    assert g.finished and g.round == 8


def test_bots_finish():
    for n in (3, 7, 9):
        for seed in range(3):
            assert play_out(StarChart, n, seed).finished
