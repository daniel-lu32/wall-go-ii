"""In the Red: an auction where every lot is a penalty.

Lots are valued -3 to -35; one is removed unseen, the rest come up one at a
time. The player offered a lot either takes it (and every chip in the pot) or
pays a chip into the pot to pass it on. Whoever takes a lot is offered the
next. Runs of consecutive values count only the value closest to zero. Score
= chips + lots; the highest score wins.
"""

from __future__ import annotations

from .base import Game, GameError, option, standard_results

LOW, HIGH = 3, 35


def lots_score(lots: list[int]) -> int:
    """Sum of lots (negative numbers), counting only the best of each run."""
    total = 0
    prev = None
    for v in sorted(lots, reverse=True):  # -3, -4, -5 ... closest to zero first
        if prev is None or v != prev - 1:
            total += v
        prev = v
    return total


def runs(lots: list[int]) -> list[list[int]]:
    out: list[list[int]] = []
    for v in sorted(lots, reverse=True):
        if out and out[-1][-1] == v + 1:
            out[-1].append(v)
        else:
            out.append([v])
    return out


class InTheRed(Game):
    id = "in-the-red"
    min_players = 3
    max_players = 10
    options_schema = {
        "chips": option(9, [7, 9, 11, 13]),
        "turn": option(20, [0, 10, 15, 20, 30, 45, 60]),
    }

    def setup(self, now: float) -> None:
        deck = [-v for v in range(LOW, HIGH + 1)]
        self.rng.shuffle(deck)
        self.hidden = deck.pop()  # never auctioned
        self.deck = deck
        self.chips = [self.opts["chips"]] * self.n
        self.lots: list[list[int]] = [[] for _ in range(self.n)]
        self.pot = 0
        self.turn = self.rng.randrange(self.n)
        self.current = self.deck.pop()
        self.passes = 0  # passes on the current lot
        self.set_timer(now, self.opts["turn"])

    def awaiting(self) -> list[int]:
        return [] if self.finished else [self.turn]

    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished or seat != self.turn:
            raise GameError("It is not your turn.")
        kind = action.get("type")
        if kind == "pass":
            if self.chips[seat] <= 0:
                raise GameError("You have no chips left: you must take it.")
            self.chips[seat] -= 1
            self.pot += 1
            self.passes += 1
            self.event("pass", f"{self.name(seat)} pays a chip.", seat=seat)
            self.turn = (self.turn + 1) % self.n
        elif kind == "take":
            lot, pot = self.current, self.pot
            self.lots[seat].append(lot)
            self.chips[seat] += pot
            self.event("take", f"{self.name(seat)} takes {lot} with {pot} chip{'s' if pot != 1 else ''}.", seat=seat, lot=lot, pot=pot)
            self.pot = 0
            self.passes = 0
            if not self.deck:
                self.current = None
                self.event("end", f"The auction is over. The lot nobody saw was {self.hidden}.", reveal=True)
                self.finish()
                return
            self.current = self.deck.pop()
        else:
            raise GameError("Take it or pay a chip.")
        self.set_timer(now, self.opts["turn"])

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        seat = self.turn
        self.event("timeout", f"{self.name(seat)} ran out of time.")
        self.act(seat, self.bot_action(seat) or {"type": "take"}, now)

    def score(self, seat: int) -> int:
        return self.chips[seat] + lots_score(self.lots[seat])

    def view(self, seat: int | None) -> dict:
        done = self.finished
        return {
            "current": self.current,
            "pot": self.pot,
            "turn": None if done else self.turn,
            "left": len(self.deck),
            "lots": [sorted(lots, reverse=True) for lots in self.lots],
            "lotScores": [lots_score(lots) for lots in self.lots],
            # Chip counts are secret until the end: you only know your own.
            "chips": [c if (done or i == seat) else None for i, c in enumerate(self.chips)],
            "taken": sorted((v for lots in self.lots for v in lots), reverse=True),
            "hidden": self.hidden if done else None,
            "scores": [self.score(i) for i in range(self.n)] if done else None,
            "passes": self.passes,
        }

    def results(self) -> list[dict]:
        return standard_results([self.score(i) for i in range(self.n)])

    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat != self.turn:
            return None
        if self.chips[seat] <= 0:
            return {"type": "take"}
        before = lots_score(self.lots[seat])
        after = lots_score([*self.lots[seat], self.current])
        cost = before - after - self.pot  # points lost by taking now
        if cost <= 0:
            # Free or profitable. Milk the pot a little if it is clearly ours anyway.
            adjacent = after > before + self.current
            if adjacent and self.passes < self.n - 1 and self.chips[seat] > 2 and self.rng.random() < 0.35:
                return {"type": "pass"}
            return {"type": "take"}
        poor = self.chips[seat] <= 2
        threshold = 9 if poor else 14
        threshold += self.rng.randint(-3, 3)
        return {"type": "take"} if cost <= threshold - self.passes // 2 and abs(self.current) <= 22 + self.pot else {"type": "pass"}
