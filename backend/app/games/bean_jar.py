"""Bean Jar: two teams bid beans in secret; only the loser's total is told.

Players split into two teams. Everyone starts with ten beans. Each round every
player secretly drops any number of their beans into their team's jar; the
fuller jar scores a point, and the table is told only how many beans the
losing team used. First team to three points wins. On the winning team the
player with the most beans left is the hero; on the losing team, the one with
the fewest is the goat.
"""

from __future__ import annotations

from .base import Game, GameError, need_int, option

MAX_ROUNDS = 12  # a stalemate of empty jars can't go on forever


class BeanJar(Game):
    id = "bean-jar"
    min_players = 4
    max_players = 12
    options_schema = {
        "beans": option(10, [8, 10, 12, 15]),
        "target": option(3, [2, 3, 4]),
        "turn": option(45, [20, 30, 45, 60, 90]),
    }

    def setup(self, now: float) -> None:
        order = list(range(self.n))
        self.rng.shuffle(order)
        self.team = [0] * self.n
        for k, seat in enumerate(order):
            self.team[seat] = k % 2
        self.beans = [self.opts["beans"]] * self.n
        self.points = [0, 0]
        self.round = 0
        self.history: list[dict] = []
        self.spent: list[list[int]] = [[] for _ in range(self.n)]
        self._next_round(now)

    def members(self, t: int) -> list[int]:
        return [i for i in range(self.n) if self.team[i] == t]

    def _next_round(self, now: float) -> None:
        target = self.opts["target"]
        team_beans = [sum(self.beans[i] for i in self.members(t)) for t in (0, 1)]
        if max(self.points) >= target or max(team_beans) == 0 or self.round >= MAX_ROUNDS:
            self.finish()
            return
        self.round += 1
        self.drops: dict[int, int] = {}
        self.set_timer(now, self.opts["turn"])

    def awaiting(self) -> list[int]:
        return [] if self.finished else [i for i in range(self.n) if i not in self.drops]

    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The game is over.")
        if action.get("type") != "drop" or seat in self.drops:
            raise GameError("You've already dropped your beans this round.")
        k = need_int(action, "beans", 0, self.beans[seat])
        self.drops[seat] = k
        if not self.awaiting():
            self._settle(now)

    def _settle(self, now: float) -> None:
        totals = [0, 0]
        for seat, k in self.drops.items():
            self.beans[seat] -= k
            self.spent[seat].append(k)
            totals[self.team[seat]] += k
        if totals[0] == totals[1]:
            winner = None
            self.event("tie", f"Round {self.round}: the jars are level at {totals[0]} beans each. No point.")
            told = totals[0]
        else:
            winner = 0 if totals[0] > totals[1] else 1
            self.points[winner] += 1
            told = totals[1 - winner]
            self.event("round", f"Round {self.round}: Team {'AB'[winner]} wins the jar. Team {'AB'[1 - winner]} used {told} bean{'s' if told != 1 else ''}.", winner=winner)
        self.history.append({"round": self.round, "winner": winner, "told": told})
        self._next_round(now)

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        for i in self.awaiting():
            self.drops[i] = 0
        self._settle(now)

    def winning_team(self) -> int | None:
        if self.points[0] == self.points[1]:
            return None
        return 0 if self.points[0] > self.points[1] else 1

    def view(self, seat: int | None) -> dict:
        done = self.finished
        my_team = self.team[seat] if seat is not None else None
        return {
            "round": self.round,
            "team": list(self.team),
            "points": list(self.points),
            "target": self.opts["target"],
            "history": self.history,
            "dropped": sorted(self.drops) if not done else [],
            "myBeans": self.beans[seat] if seat is not None else None,
            "myDrop": self.drops.get(seat) if seat is not None and not done else None,
            "mySpent": self.spent[seat] if seat is not None else None,
            # Bean counts are private, even from teammates; all are shown at the end.
            "beans": list(self.beans) if done else None,
            "spent": self.spent if done else None,
            "myTeam": my_team,
        }

    def results(self) -> list[dict]:
        w = self.winning_team()
        order = sorted(range(self.n), key=lambda i: (0 if self.team[i] == w else 1, -self.beans[i]))
        out, rank, prev = [], 0, None
        for pos, i in enumerate(order):
            key = (self.team[i] == w, self.beans[i])
            if key != prev:
                rank = pos + 1
                prev = key
            out.append({"seat": i, "rank": rank, "score": self.beans[i], "won": w is not None and self.team[i] == w, "label": f"Team {'AB'[self.team[i]]} · {self.beans[i]} beans"})
        return out

    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat in self.drops:
            return None
        have = self.beans[seat]
        if have == 0:
            return {"type": "drop", "beans": 0}
        target = self.opts["target"]
        t = self.team[seat]
        behind = self.points[1 - t] - self.points[t]
        urgency = 0.25 + 0.15 * behind + (0.3 if self.points[1 - t] == target - 1 else 0)
        k = round(have * max(0.0, min(0.9, urgency + self.rng.uniform(-0.15, 0.15))))
        return {"type": "drop", "beans": max(0, min(have, k))}
