"""Turf War: back a gang, or bet that nobody wins the street.

Every round a pot of coins is up for grabs, and everyone secretly takes a side:
  Vipers or Wolves: two gangs. The bigger gang takes the pot, split evenly.
  Police: if the gangs are the same size (none at all counts), the police split the pot.
  Beggars: they share whatever the winners can't split evenly, and the whole pot if
  nobody wins it.
Before picking, everyone declares a side in front of the table. Lying is allowed, but
a liar (or anyone who stayed silent) who earns nothing that round pays one coin into
the next pot. Coins that can't be shared out stay on the table for the next round.
Twice in the game everyone may hand one coin to another player. Most coins wins.
"""

from __future__ import annotations

import math

from .base import Game, GameError, need_int, option

SIDES = ("vipers", "wolves", "police", "beggars")
LABEL = {"vipers": "Vipers", "wolves": "Wolves", "police": "Police", "beggars": "Beggars"}
START = 2
CHOOSE_SECS = 20
GIFT_SECS = 25
PAUSE = 5.0
SAMPLES = 48
NOISE = 0.4  # how often a bot expects others to break their word


def gift_rounds(rounds: int) -> set[int]:
    return {max(1, round(rounds * 3 / 8)), rounds - 1}


def settle(picks: list[str], pot: int) -> tuple[str, list[int], int]:
    """(who took the street, coins earned per seat, coins left on the table)."""
    groups = {s: [p for p, x in enumerate(picks) if x == s] for s in SIDES}
    v, w = len(groups["vipers"]), len(groups["wolves"])
    side = "vipers" if v > w else "wolves" if w > v else "police"
    winners = groups[side]
    earned = [0] * len(picks)
    left = pot
    if winners:
        share = pot // len(winners)
        for p in winners:
            earned[p] += share
        left -= share * len(winners)
    beggars = groups["beggars"]
    if beggars and left:
        share = left // len(beggars)
        for p in beggars:
            earned[p] += share
        left -= share * len(beggars)
    return side, earned, left


class TurfWar(Game):
    id = "turf-war"
    min_players = 4
    max_players = 12
    options_schema = {
        "rounds": option(8, [6, 8, 10]),
        "pot": option(4, [3, 4, 6, 8]),
        "talk": option(45, [20, 30, 45, 60, 90]),
    }

    def setup(self, now: float) -> None:
        self.coins = [START] * self.n
        self.carry = 0
        self.round = 0
        self.history: list[dict] = []
        self.gifts_at = gift_rounds(self.opts["rounds"])
        # each computer player leans a little towards some sides, so they don't all think alike
        self.taste = [{side: self.rng.uniform(-0.35, 0.35) for side in SIDES} for _ in range(self.n)]
        self.event("open", f"{self.opts['rounds']} nights on the street. Everyone starts with {START} coins.")
        self._next_round(now)

    # ---- flow ---------------------------------------------------------------------------------
    def _next_round(self, now: float) -> None:
        if self.round >= self.opts["rounds"]:
            self.event("end", "Dawn breaks over the last night.")
            self.finish()
            return
        self.round += 1
        self.phase = "declare"
        self.declared: dict[int, str | None] = {}  # seat -> side, or None for silence
        self.picks: dict[int, str] = {}
        self.gift_to: dict[int, int | None] = {}
        self.event("round", f"Night {self.round}: {self.pot()} coins on the table. Declare a side.")
        self.set_timer(now, self.opts["talk"])

    def pot(self) -> int:
        return self.opts["pot"] + self.carry

    def _to_choose(self, now: float) -> None:
        for p in range(self.n):
            if p not in self.declared:
                self.declared[p] = None
                self.event("silent", f"{self.name(p)} says nothing.")
        self.phase = "choose"
        self.event("choose", "Declarations are in. Now pick your side in secret.")
        self.set_timer(now, CHOOSE_SECS)

    def _resolve(self, now: float) -> None:
        for p in range(self.n):
            if p not in self.picks:
                self.picks[p] = self.declared.get(p) or "beggars"
        picks = [self.picks[p] for p in range(self.n)]
        pot = self.pot()
        side, earned, left = settle(picks, pot)
        liars = [p for p in range(self.n) if self.declared.get(p) != picks[p]]
        fined = [p for p in liars if earned[p] == 0 and self.coins[p] > 0]
        for p in range(self.n):
            self.coins[p] += earned[p]
        for p in fined:
            self.coins[p] -= 1
        self.carry = left + len(fined)
        counts = {s: picks.count(s) for s in SIDES}
        self.history.append(
            {
                "round": self.round,
                "pot": pot,
                "declared": [self.declared.get(p) for p in range(self.n)],
                "picks": picks,
                "side": side,
                "earned": earned,
                "liars": liars,
                "fined": fined,
                "carry": self.carry,
                "counts": counts,
            }
        )
        tally = " · ".join(f"{LABEL[s]} {counts[s]}" for s in SIDES)
        takers = [p for p in range(self.n) if earned[p] > 0]
        if side == "police" and not counts["police"]:
            what = "The gangs are level and no police showed up."
        elif side == "police":
            what = "The gangs are level: the police clean up."
        else:
            what = f"The {LABEL[side]} take the street."
        paid = ", ".join(f"{self.name(p)} +{earned[p]}" for p in takers) or "nobody is paid"
        self.event("reveal", f"{tally}. {what} {paid}.")
        for p in fined:
            self.event("fine", f"{self.name(p)} lied, earned nothing and pays a coin to the table.")
        if self.carry:
            self.event("carry", f"{self.carry} coin{'s' if self.carry != 1 else ''} stay on the table.")
        self.phase = "reveal"
        self.set_timer(now, PAUSE)

    def _after_reveal(self, now: float) -> None:
        if self.round in self.gifts_at and self.round < self.opts["rounds"]:
            self.phase = "gift"
            self.gift_to = {}
            self.event("gift", "A quiet moment: you may hand one coin to another player.")
            self.set_timer(now, GIFT_SECS)
        else:
            self._next_round(now)

    def _give(self, now: float) -> None:
        moves = [(p, q) for p, q in sorted(self.gift_to.items()) if q is not None and self.coins[p] > 0]
        for p, q in moves:
            self.coins[p] -= 1
        for p, q in moves:
            self.coins[q] += 1
            self.event("given", f"{self.name(p)} hands a coin to {self.name(q)}.")
        if not moves:
            self.event("given", "Nobody hands over a coin.")
        self._next_round(now)

    # ---- contract -----------------------------------------------------------------------------
    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "declare":
            return [p for p in range(self.n) if p not in self.declared]
        if self.phase == "choose":
            return [p for p in range(self.n) if p not in self.picks]
        if self.phase == "gift":
            return [p for p in range(self.n) if p not in self.gift_to]
        return []

    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The night is over.")
        kind = action.get("type")
        if kind == "declare":
            if self.phase != "declare":
                raise GameError("Declarations are closed.")
            if seat in self.declared:
                raise GameError("You've already declared.")
            side = action.get("side")
            if side not in SIDES:
                raise GameError("Declare Vipers, Wolves, Police or Beggars.")
            self.declared[seat] = side
            self.event("declare", f"{self.name(seat)} declares {LABEL[side]}.", seat=seat, side=side)
            if len(self.declared) == self.n:
                self._to_choose(now)
        elif kind == "choose":
            if self.phase != "choose":
                raise GameError("It isn't time to pick a side.")
            side = action.get("side")
            if side not in SIDES:
                raise GameError("Pick Vipers, Wolves, Police or Beggars.")
            self.picks[seat] = side
            if len(self.picks) == self.n:
                self._resolve(now)
        elif kind == "gift":
            if self.phase != "gift":
                raise GameError("You can only give coins between nights.")
            if seat in self.gift_to:
                raise GameError("You've already decided.")
            to = action.get("to")
            if to is None or to == -1:
                self.gift_to[seat] = None
            else:
                to = need_int(action, "to", 0, self.n - 1)
                if to == seat:
                    raise GameError("Give it to someone else.")
                if self.coins[seat] < 1:
                    raise GameError("You have no coins to give.")
                self.gift_to[seat] = to
            if len(self.gift_to) == self.n:
                self._give(now)
        else:
            raise GameError("Declare a side, then pick one.")

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "declare":
            self._to_choose(now)
        elif self.phase == "choose":
            self._resolve(now)
        elif self.phase == "reveal":
            self._after_reveal(now)
        elif self.phase == "gift":
            for p in range(self.n):
                self.gift_to.setdefault(p, None)
            self._give(now)

    def results(self) -> list[dict]:
        out = []
        for p in range(self.n):
            rank = 1 + sum(1 for q in range(self.n) if self.coins[q] > self.coins[p])
            c = self.coins[p]
            out.append({"seat": p, "rank": rank, "score": c, "won": rank == 1, "label": f"{c} coin{'s' if c != 1 else ''}"})
        return out

    def view(self, seat: int | None) -> dict:
        me = seat if seat is not None and 0 <= seat < self.n else None
        phase = "over" if self.finished else self.phase
        return {
            "phase": phase,
            "round": self.round,
            "rounds": self.opts["rounds"],
            "base": self.opts["pot"],
            "pot": self.pot(),
            "carry": self.carry,
            "coins": self.coins,
            "declared": [self.declared.get(p) if p in self.declared else None for p in range(self.n)],
            "silent": [p for p in range(self.n) if p in self.declared and self.declared[p] is None],
            "pending": sorted(self.awaiting()),
            "pick": self.picks.get(me) if me is not None else None,
            "giftDone": me is not None and phase == "gift" and me in self.gift_to,
            "giftTo": self.gift_to.get(me) if me is not None and phase == "gift" else None,
            "giftRounds": sorted(r for r in self.gifts_at if r < self.opts["rounds"]),
            "history": self.history,
            "time": {"declare": self.opts["talk"], "choose": CHOOSE_SECS, "gift": GIFT_SECS, "reveal": PAUSE}.get(phase),
        }

    # ---- bots ---------------------------------------------------------------------------------
    def _value(self, seat: int, side: str, others: list[list[str]]) -> float:
        """Average coins `seat` gains from `side` over sampled guesses of everyone else's pick."""
        pot = self.pot()
        declared = self.declared.get(seat)
        total = 0.0
        for guess in others:
            picks = list(guess)
            picks[seat] = side
            _, earned, _ = settle(picks, pot)
            gain = earned[seat]
            if gain == 0 and declared != side and self.coins[seat] > 0:
                gain = -1
            total += gain
        return total / len(others)

    def _guesses(self, seat: int) -> list[list[str]]:
        out = []
        for _ in range(SAMPLES):
            picks = []
            for p in range(self.n):
                said = self.declared.get(p)
                if p == seat:
                    picks.append("beggars")
                elif said is None or self.rng.random() < NOISE:
                    picks.append(self.rng.choices(SIDES, weights=(3, 3, 2, 2))[0])
                else:
                    picks.append(said)
            out.append(picks)
        return out

    def _best(self, seat: int) -> str:
        """A side picked with odds that favour, but don't always follow, the best expected haul."""
        guesses = self._guesses(seat)
        values = [self._value(seat, s, guesses) + self.taste[seat][s] for s in SIDES]
        top = max(values)
        weights = [math.exp((v - top) / 0.45) for v in values]
        return self.rng.choices(SIDES, weights=weights)[0]

    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat not in self.awaiting():
            return None
        if self.phase == "declare":
            if self.declared and self.rng.random() < 0.6:
                side = self._best(seat)
            else:
                side = self.rng.choices(SIDES, weights=(3, 3, 2, 2))[0]
            return {"type": "declare", "side": side}
        if self.phase == "choose":
            return {"type": "choose", "side": self._best(seat)}
        if self.phase == "gift":
            return {"type": "gift", "to": None}
        return None
