import pytest

from app.games.base import GameError
from app.games.seat_shuffle import SeatShuffle, longest

from .harness import make, play_out


def test_runs_go_clockwise_wrap_round_and_stop_at_x():
    assert len(longest([1, 2, 3, 0, 4, 5])) == 3
    assert longest([5, 0, 1, 2, 3, 4]) == [2, 3, 4, 5, 0]  # 1-2-3-4 then round to 5
    assert longest([4, 5, 0, 1, 2, 3]) == [3, 4, 5, 0, 1]  # 1-2-3 then round the circle to 4-5
    assert len(longest([3, 2, 1, 0, 5, 4])) == 1  # anticlockwise doesn't count


def arrange(g, numbers_by_pos):
    g.pos = list(range(g.n))
    g.num = list(numbers_by_pos)


def test_swaps_need_consent_and_happen_once_a_round():
    g = make(SeatShuffle, 6)
    arrange(g, [1, 2, 3, 4, 5, 0])
    g.act(0, {"type": "request", "target": 1}, 1)
    assert g.view(1)["incoming"] == [0] and g.view(2)["incoming"] == []
    g.act(1, {"type": "accept", "target": 0}, 1)
    assert g.pos[0] == 1 and g.pos[1] == 0
    with pytest.raises(GameError):
        g.act(0, {"type": "request", "target": 2}, 2)
    g.act(2, {"type": "request", "target": 3}, 2)
    g.act(3, {"type": "request", "target": 2}, 2)  # asking each other is a deal
    assert g.pos[2] == 3 and g.pos[3] == 2


def test_round_end_rotates_numbers_and_a_run_of_five_wins():
    g = make(SeatShuffle, 7)
    arrange(g, [1, 2, 4, 3, 5, 0, 6])
    for i in range(7):
        g.act(i, {"type": "ready"}, 1)
    assert g.round == 2 and g.num == [2, 3, 5, 4, 6, 1, 0] and g.history[-1]["longest"] == 2
    g.act(2, {"type": "request", "target": 3}, 2)
    g.act(3, {"type": "accept", "target": 2}, 2)
    assert g.by_pos() == [2, 3, 4, 5, 6, 1, 0]
    for i in range(7):
        g.act(i, {"type": "ready"}, 3)
    assert g.finished and g.winners == [0, 1, 3, 2, 4] and g.middle == 3 and g.x_holder == 6
    res = {r["seat"]: r for r in g.results()}
    assert res[3]["rank"] == 1 and res[0]["won"] and not res[5]["won"] and res[6]["rank"] == 7


def test_claims_are_public():
    g = make(SeatShuffle, 6)
    g.act(4, {"type": "claim", "number": 3}, 1)
    assert g.view(0)["claims"] == {"4": 3}
    assert g.view(0)["mine"] == g.num[0] and g.view(0)["numbers"] is None


def test_bots_finish():
    for n in (6, 9, 12):
        for seed in range(4):
            g = play_out(SeatShuffle, n, seed)
            assert g.finished
