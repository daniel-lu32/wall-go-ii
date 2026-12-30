from app.games.hot_hand import HotHand, longest_run

from .harness import make, play_out


def test_longest_run():
    assert longest_run(list("WWLWWWD")) == 3
    assert longest_run([]) == 0


def test_head_to_head_with_two_players():
    g = make(HotHand, 2)
    assert g.solo and g.phase == "throw"
    g.act(0, {"type": "throw", "throw": "rock"}, 1)
    g.act(1, {"type": "throw", "throw": "scissors"}, 1)
    assert g.record == [["W"], ["L"]] and g.hand == 2


def test_draws_replay_then_count():
    g = make(HotHand, 2)
    for _ in range(3):
        g.act(0, {"type": "throw", "throw": "paper"}, 1)
        g.act(1, {"type": "throw", "throw": "paper"}, 1)
    assert g.record == [["D"], ["D"]] and g.hand == 2


def test_opponents_face_both_duelists():
    g = make(HotHand, 4)
    for o in (2, 3):
        g.act(o, {"type": "back", "duelist": 0}, 1)
    assert g.phase == "throw"
    ms = g._matches()
    assert {d for d, _, _ in ms} == {0, 1}
    for d, o, k in ms:
        g.act(d, {"type": "throw", "throw": "rock", "key": k}, 2)
        g.act(o, {"type": "throw", "throw": "scissors", "key": k}, 2)
    assert g.record == [["W"], ["W"]]


def test_bots_finish():
    for n in (2, 3, 6):
        for seed in range(5):
            g = play_out(HotHand, n, seed)
            assert len(g.record[0]) == 10
