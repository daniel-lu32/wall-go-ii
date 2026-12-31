"""Tall Tales: roll in secret, announce anything, and hope nobody doubts you.

Racers take turns rolling a ten-sided die only they can see: eight faces
move 1-5, two faces are Bust. The roller announces a result. Anyone may
doubt it. A doubted lie sends the liar back to the start and pays the
doubter a chip from the table; a doubted truth costs the doubter a chip to
the table, and the roller moves on. Nobody doubts: the announcement stands.
First to the finish takes the table and a bonus; most chips wins.
"""

from __future__ import annotations

from .base import Game, GameError, option

FACES = [1, 1, 2, 2, 3, 3, 4, 5, 0, 0]  # 0 = Bust
START_CHIPS = 5
WIN_BONUS = 5


class TallTales(Game):
    id = "tall-tales"
    min_players = 3
    max_players = 8
    options_schema = {"track": option(15, [12, 15, 20]), "turn": option(20, [10, 15, 20, 30]), "window": option(8, [5, 8, 12])}

    def setup(self, now: float) -> None:
        self.track = self.opts["track"]
        self.pos = [0] * self.n
        self.chips = [START_CHIPS] * self.n
        self.table = 0
        self.roller = self.rng.randrange(self.n)
        self.history: list[dict] = []
        self.racer_won: int | None = None
        self.event("open", f"The race is {self.track} spaces. Roll in secret; tell the truth if you like.")
        self._roll(now)

    def _roll(self, now: float) -> None:
        self.phase = "announce"
        self.face = self.rng.choice(FACES)
        self.said: int | None = None
        self.passed: set[int] = set()
        self.set_timer(now, self.opts["turn"])

    def _next(self, now: float) -> None:
        if self.racer_won is not None:
            self.finish()
            return
        self.roller = (self.roller + 1) % self.n
        self._roll(now)

    def _move(self, entry: dict, steps: int) -> None:
        p = self.roller
        self.pos[p] = min(self.track, self.pos[p] + steps)
        entry["to"] = self.pos[p]
        if self.pos[p] >= self.track:
            self.racer_won = p
            prize = self.table + WIN_BONUS
            self.chips[p] += prize
            self.table = 0
            self.event("finish", f"{self.name(p)} crosses the line and collects {prize} chips!")

    def _settle(self, now: float, doubter: int | None) -> None:
        p = self.roller
        entry = {"roller": p, "said": self.said, "doubter": doubter, "from": self.pos[p]}
        if doubter is None:
            self.event("stands", f"Nobody doubts {self.name(p)}. They move {self.said}.")
            self._move(entry, self.said)
        else:
            entry["face"] = self.face
            if self.face == self.said:
                self.chips[doubter] -= 1
                self.table += 1
                entry["result"] = "truth"
                self.event("truth", f"{self.name(doubter)} doubts, but it really was a {self.face}. They pay a chip to the table.")
                self._move(entry, self.said)
            else:
                self.pos[p] = 0
                entry["to"] = 0
                entry["result"] = "lie"
                won = 1 if self.table else 0
                self.table -= won
                self.chips[doubter] += won
                rolled = "Bust" if self.face == 0 else str(self.face)
                self.event("lie", f"{self.name(doubter)} doubts: it was {rolled}! {self.name(p)} goes back to the start." + (f" {self.name(doubter)} takes a chip from the table." if won else ""))
        self.history.append(entry)
        self._next(now)

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "announce":
            return [self.roller]
        return [q for q in range(self.n) if q != self.roller and q not in self.passed and self.chips[q] > 0]

    # ---- actions ------------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The race is over.")
        kind = action.get("type")
        if kind == "announce":
            if self.phase != "announce" or seat != self.roller:
                raise GameError("It isn't your roll.")
            v = action.get("value")
            if v == "bust" or v == 0:
                self.history.append({"roller": seat, "said": 0, "doubter": None, "from": self.pos[seat], "to": 0, "face": self.face})
                self.event("bust", f"{self.name(seat)} owns up to a Bust and goes back to the start.")
                self.pos[seat] = 0
                self._next(now)
                return
            if not isinstance(v, int) or not 1 <= v <= 5:
                raise GameError("Announce a move from 1 to 5, or Bust.")
            self.said = v
            self.phase = "doubt"
            self.event("say", f"{self.name(seat)} says they rolled a {v}.")
            if not self.awaiting():
                self._settle(now, None)
                return
            self.set_timer(now, self.opts["window"])
        elif kind == "doubt":
            if self.phase != "doubt" or seat == self.roller or seat in self.passed:
                raise GameError("You can't doubt this one.")
            if self.chips[seat] <= 0:
                raise GameError("You need a chip to doubt.")
            self._settle(now, seat)
        elif kind == "pass":
            if self.phase != "doubt" or seat == self.roller:
                raise GameError("Nothing to let go.")
            self.passed.add(seat)
            if not self.awaiting():
                self._settle(now, None)
        else:
            raise GameError("Unknown action.")

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "announce":
            self.act(self.roller, {"type": "announce", "value": self.face or "bust"}, now)
        else:
            self._settle(now, None)

    # ---- outcome ------------------------------------------------------------------------------
    def results(self) -> list[dict]:
        order = sorted(range(self.n), key=lambda p: (-self.chips[p], -self.pos[p]))
        out, rank, prev = [], 0, None
        for i, p in enumerate(order):
            key = (self.chips[p], self.pos[p])
            if key != prev:
                rank, prev = i + 1, key
            out.append({"seat": p, "rank": rank, "score": self.chips[p], "won": rank == 1, "label": f"{self.chips[p]} chips" + (" · first home" if p == self.racer_won else "")})
        return out

    def view(self, seat: int | None) -> dict:
        me = seat if seat is not None and 0 <= seat < self.n else None
        return {
            "phase": self.phase,
            "track": self.track,
            "pos": self.pos,
            "chips": self.chips,
            "table": self.table,
            "roller": self.roller,
            "said": self.said,
            "passed": sorted(self.passed),
            "face": self.face if me == self.roller and not self.finished else None,
            "history": self.history[-10:],
            "winner": self.racer_won,
            "bonus": WIN_BONUS,
            "turnTime": self.opts["turn"],
            "window": self.opts["window"],
        }

    # ---- bots ---------------------------------------------------------------------------------
    def bot_action(self, seat: int) -> dict | None:
        if self.finished:
            return None
        if self.phase == "announce" and seat == self.roller:
            left = self.track - self.pos[seat]
            if self.face == 0:
                if self.pos[seat] <= 2 and self.rng.random() < 0.5:
                    return {"type": "announce", "value": "bust"}
                return {"type": "announce", "value": self.rng.choice([1, 2, 2, 3, 3])}
            if self.rng.random() < (0.4 if left <= 5 else 0.2) and self.face < 5:
                return {"type": "announce", "value": min(5, self.face + self.rng.choice([1, 1, 2]))}
            return {"type": "announce", "value": self.face}
        if self.phase == "doubt" and seat in self.awaiting():
            v = self.said
            p = {1: 0.06, 2: 0.1, 3: 0.14, 4: 0.3, 5: 0.42}[v]
            if self.pos[self.roller] + v >= self.track:
                p += 0.3  # a finishing claim is worth checking
            if self.pos[self.roller] >= self.track * 0.6:
                p += 0.1
            return {"type": "doubt"} if self.rng.random() < p else {"type": "pass"}
        return None
