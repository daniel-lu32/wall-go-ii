import pytest

from app.games.base import GameError
from app.games.strange_sums import BY_KEY, RULES, StrangeSums

from .harness import make, play_out


def fixed(n=3, rule="squares"):
    g = make(StrangeSums, n)
    g.plan[0] = rule
    g.target = (3, 4)
    g.answer = g.calc(3, 4)
    return g


def test_rules_are_well_formed():
    assert len({r[0] for r in RULES}) == len(RULES)
    for key, text, level, fn in RULES:
        assert level in (1, 2, 3) and text
        for a in range(1, 21):
            for b in range(1, 21):
                assert isinstance(fn(a, b), int)
    assert BY_KEY["glue"][3](12, 3) == 123 and BY_KEY["mirror"][3](3, 7) == 12
    assert BY_KEY["run-sum"][3](3, 5) == 12 and BY_KEY["lcm"][3](4, 6) == 12


def test_test_answer_and_lockout():
    g = fixed()
    assert g.active == 0 and g.answer == 25
    with pytest.raises(GameError):
        g.act(1, {"type": "test", "a": 1, "b": 2}, 1)  # not your turn
    g.act(0, {"type": "test", "a": 1, "b": 2}, 1)
    assert g.hints[-1]["value"] == 5 and g.active == 1
    g.act(2, {"type": "answer", "value": 24}, 2)  # anyone may answer, any time
    assert g.scores[2] == -1 and 2 in g.locked
    with pytest.raises(GameError):
        g.act(2, {"type": "answer", "value": 25}, 2)
    g.act(1, {"type": "answer", "value": 25, "double": True}, 3)
    assert g.scores[1] == 2 and g.phase == "reveal" and g.winner == 1
    with pytest.raises(GameError):
        g.act(1, {"type": "answer", "value": 1, "double": True}, 3)  # phase is over (and double is spent)
    g.timeout(10)
    assert g.round == 2 and g.phase == "test" and g.active == 1 and not g.locked


def test_secret_tests_stay_secret():
    g = fixed()
    g.act(0, {"type": "test", "a": 2, "b": 5, "secret": True}, 1)
    mine, theirs = g.view(0)["hints"][-1], g.view(1)["hints"][-1]
    assert mine["value"] == 29 and theirs["value"] is None and theirs["secret"]
    g.act(1, {"type": "test", "a": 1, "b": 1}, 1)
    with pytest.raises(GameError):
        g.active = 0
        g.act(0, {"type": "test", "a": 2, "b": 2, "secret": True}, 1)  # once per game
    g.act(0, {"type": "answer", "value": 25}, 2)
    assert g.view(1)["hints"][1]["value"] == 29  # revealed with the answer


def test_last_call_when_tests_run_out():
    g = fixed(2)
    for i in range(g.opts["tests"]):
        g.act(g.active, {"type": "test", "a": 1, "b": 1 + i % 5}, 1)
    assert g.phase == "last" and sorted(g.awaiting()) == [0, 1]
    g.act(0, {"type": "pass"}, 2)
    g.act(1, {"type": "answer", "value": 7}, 2)
    assert g.phase == "reveal" and g.winner is None and g.scores == [0, -1]


def test_bots_finish():
    for n in (2, 4, 8):
        for seed in range(6):
            g = play_out(StrangeSums, n, seed)
            assert g.finished and len(g.past) == g.opts["rounds"]
