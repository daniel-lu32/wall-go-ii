import pytest

from app.games.base import GameError
from app.games.pink_slip import ORDER, PinkSlip

from .harness import make, play_out

SIX = ["ceo", "clerk", "head_sales", "researcher", "manager", "temp"]


def start(n, roles=None):
    g = make(PinkSlip, n)
    if roles:
        g.role = list(roles)
    for i in range(g.n):
        g.act(i, {"type": "file", "target": (i + 1) % g.n}, 1)
    assert g.phase == "move" and g.round == 1
    return g


def move_all(g, where):
    for i, d in enumerate(where):
        if g.employed[i] and g.loc[i] is None:
            g.act(i, {"type": "move", "dept": d}, 2)
    assert g.phase == "review"


def pass_all(g):
    for i in g.awaiting():
        g.act(i, {"type": "pass"}, 3)


def test_deal_and_files():
    g = make(PinkSlip, 8)
    assert sorted(g.role) == sorted(ORDER[:8])
    g.act(0, {"type": "file", "target": 3}, 1)
    assert g.known[0][3] == g.role[3] and g.view(1)["me"]["notes"] == []


def test_firing_resolves_top_down_and_only_downward():
    g = start(6, SIX)
    move_all(g, ["sales", "accounts", "sales", "research", "sales", "accounts"])
    assert sorted(g.awaiting()) == [0, 2, 4]  # clerk, researcher and temp can't fire anyone
    g.act(0, {"type": "fire", "target": 4}, 3)  # the CEO fires the manager...
    g.act(4, {"type": "fire", "target": 2}, 3)  # ...whose own attempt (upward, anyway) never happens
    g.act(2, {"type": "pass"}, 3)
    assert not g.employed[4] and g.employed[2]
    assert g.view(3)["firedRoles"] == {"4": "manager"}


def test_firing_the_ceo_backfires_except_for_the_whistleblower():
    g = start(7, SIX + ["whistleblower"])
    move_all(g, ["research", "accounts", "research", "research", "sales", "accounts", "research"])
    g.act(2, {"type": "fire", "target": 0}, 3)  # head of sales tries the CEO
    g.act(0, {"type": "pass"}, 3)
    g.act(6, {"type": "pass"}, 3)
    assert not g.employed[2] and g.employed[0]
    assert g.history[-1]["out"] == [{"seat": 2, "role": "head_sales", "how": "overreach"}]
    move_all(g, ["research", "accounts", "sales", "research", "sales", "accounts", "research"])
    g.act(6, {"type": "fire", "target": 0}, 4)
    pass_all(g)
    assert not g.employed[0] and g.employed[6]


def test_equal_rank_is_safe_and_must_return_home():
    g = start(8, SIX + ["whistleblower", "cfo"])
    move_all(g, ["accounts", "accounts", "accounts", "research", "sales", "sales", "research", "accounts"])
    g.act(7, {"type": "fire", "target": 2}, 3)  # finance chief vs head of sales: same rank
    pass_all(g)
    assert g.employed[2] and "don't answer to you" in g.notes[7][-1]["text"]
    assert g.loc[2] == "sales" and g.view(2)["me"]["mustReturn"]
    with pytest.raises(GameError):
        g.act(2, {"type": "move", "dept": "research"}, 4)


def test_mole_file_shows_another_role():
    g = make(PinkSlip, 12)
    m = g.seat_of("mole")
    p = (m + 1) % 12
    g.act(p, {"type": "file", "target": m}, 1)
    assert g.known[p][m] not in ("mole", g.role[p])


def test_goals():
    g = make(PinkSlip, 13)
    seat = g.seat_of
    assert not g.wins(seat("ceo")) and not g.wins(seat("manager")) and g.wins(seat("deputy"))
    g.employed[seat("head_sales")] = False
    assert g.wins(seat("manager")) and not g.wins(seat("deputy"))
    g.employed[seat("clerk")] = False
    assert g.wins(seat("ceo")) and not g.wins(seat("auditor"))
    g.fired_by[seat("cfo")] = 1
    assert g.wins(seat("cfo")) and not g.wins(seat("union"))
    g.employed[seat("cfo")] = False
    assert g.wins(seat("union")) and g.wins(seat("auditor"))
    g.backer = seat("auditor")
    assert g.wins(seat("assistant"))
    res = g.results()
    assert {r["seat"] for r in res if r["won"]} == {i for i in range(13) if g.wins(i)}


def test_bots_finish():
    for n in (6, 9, 13):
        for seed in range(4):
            g = play_out(PinkSlip, n, seed)
            assert g.finished
