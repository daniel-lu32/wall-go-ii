"""Two Faces: heads-up poker with two-sided cards.

Every card has a number on each face. Each hand both players ante 1 and get a
card face up: your rival sees its front, you see both faces. Before betting,
both secretly choose which face to play (front, back, or both), and the
choices are shown. A player who plays both faces wins only if both beat the
other's number, and then takes 10 bonus chips too. Bet with check/call,
raise or fold. Lose all your chips and you're out.
"""

from __future__ import annotations

from .base import TURN_CHOICES, Game, GameError, need_int, option

BONUS = 10
SIDES = ("front", "back", "both")


def played(card: tuple[int, int], side: str) -> list[int]:
    f, b = card
    return [f] if side == "front" else [b] if side == "back" else [f, b]


def compare(a: list[int], b: list[int]) -> int:
    """+1 if hand a wins, -1 if b wins, 0 tie. A two-face play must beat with both faces."""
    both_a, both_b = len(a) == 2, len(b) == 2
    if both_a and both_b:
        return 1 if min(a) > max(b) else -1 if min(b) > max(a) else 0
    if both_a:
        return 1 if min(a) > b[0] else -1
    if both_b:
        return -1 if min(b) > a[0] else 1
    return (a[0] > b[0]) - (a[0] < b[0])


class TwoFaces(Game):
    id = "two-faces"
    min_players = 2
    max_players = 2
    options_schema = {"chips": option(30, [20, 30, 50]), "turn": option(30, TURN_CHOICES), "hands": option(30, [0, 10, 20, 30])}

    def setup(self, now: float) -> None:
        self.chips = [self.opts["chips"]] * 2
        self.deck: list[tuple[int, int]] = []
        self.seen: list[list[int]] = []
        self.hand_no = 0
        self.first = self.rng.randrange(2)
        self.history: list[dict] = []
        self._new_hand(now)

    # ---- deck ---------------------------------------------------------------------------------
    def _shuffle(self) -> None:
        fronts = [v for v in range(1, 11) for _ in range(2)]
        while True:
            backs = list(fronts)
            self.rng.shuffle(backs)
            if all(f != b for f, b in zip(fronts, backs)):
                break
        self.deck = list(zip(fronts, backs))
        self.rng.shuffle(self.deck)
        self.seen = []
        self.event("shuffle", "A fresh deck is shuffled.")

    def _draw(self) -> tuple[int, int]:
        if not self.deck:
            self._shuffle()
        return self.deck.pop()

    # ---- hands --------------------------------------------------------------------------------
    def _new_hand(self, now: float) -> None:
        limit = self.opts["hands"]
        if min(self.chips) <= 0 or (limit and self.hand_no >= limit):
            self.finish()
            return
        self.hand_no += 1
        self.cards = [self._draw(), self._draw()]
        self.bets = [1, 1]
        self.chips = [c - 1 for c in self.chips]
        self.sides: list[str | None] = [None, None]
        self.phase = "side"
        self.to_act = self.first
        self.first = 1 - self.first
        self.checked = False
        self.set_timer(now, self.opts["turn"])

    def pot(self) -> int:
        return self.bets[0] + self.bets[1]

    def max_total(self) -> int:
        return min(self.chips[0] + self.bets[0], self.chips[1] + self.bets[1])

    def legal(self, seat: int) -> dict:
        opp = 1 - seat
        owe = self.bets[opp] - self.bets[seat]
        return {"check": owe == 0, "call": owe > 0, "fold": owe > 0, "raise_min": max(self.bets) + 1, "raise_max": self.max_total(), "owe": owe}

    def _settle(self, winner: int | None, now: float, folded: int | None = None) -> None:
        pot = self.pot()
        rec = {"hand": self.hand_no, "cards": [list(c) for c in self.cards], "sides": list(self.sides), "bets": list(self.bets), "winner": winner, "folded": folded, "pot": pot, "bonus": 0}
        if winner is None:
            for p in (0, 1):
                self.chips[p] += self.bets[p]
            self.event("tie", "A tie: the stakes go back.")
        else:
            loser = 1 - winner
            self.chips[winner] += pot
            if folded is not None:
                self.event("hand", f"{self.name(folded)} folds. {self.name(winner)} takes {pot}.")
            else:
                text = f"{self.name(winner)} wins {pot}"
                if self.sides[winner] == "both":
                    bonus = min(BONUS, self.chips[loser])
                    self.chips[loser] -= bonus
                    self.chips[winner] += bonus
                    rec["bonus"] = bonus
                    text += f", and both faces beat: {bonus} bonus chips"
                self.event("hand", text + ".")
        self.history.append(rec)
        self.seen.extend(list(c) for c in self.cards)
        self.bets = [0, 0]
        self._new_hand(now)

    def _showdown(self, now: float) -> None:
        c = compare(played(self.cards[0], self.sides[0]), played(self.cards[1], self.sides[1]))
        self._settle(0 if c > 0 else 1 if c < 0 else None, now)

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "side":
            return [p for p in (0, 1) if self.sides[p] is None]
        return [self.to_act]

    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The match is over.")
        kind = action.get("type")
        if kind == "side":
            if self.phase != "side" or self.sides[seat] is not None:
                raise GameError("Faces are already chosen.")
            side = action.get("side")
            if side not in SIDES:
                raise GameError("Front, back or both?")
            self.sides[seat] = side
            if all(self.sides):
                self.phase = "bet"
                self.event("sides", f"{self.name(0)} plays {self._say(0)}; {self.name(1)} plays {self._say(1)}.")
                self.set_timer(now, self.opts["turn"])
            return
        if self.phase != "bet" or seat != self.to_act:
            raise GameError("It is not your turn.")
        lg = self.legal(seat)
        if kind == "check":
            if not lg["check"]:
                raise GameError("You must call, raise or fold.")
            if self.checked:
                self._showdown(now)
                return
            self.checked = True
            self.event("bet", f"{self.name(seat)} checks.")
            self._pass(now)
        elif kind == "call":
            if not lg["call"]:
                raise GameError("There is nothing to call.")
            self.chips[seat] -= lg["owe"]
            self.bets[seat] += lg["owe"]
            self.event("bet", f"{self.name(seat)} calls.")
            self._showdown(now)
        elif kind == "fold":
            if not lg["fold"]:
                raise GameError("You can check for free.")
            self._settle(1 - seat, now, folded=seat)
        elif kind == "raise":
            to = need_int(action, "to", 1, 10_000)
            if lg["raise_min"] > lg["raise_max"]:
                raise GameError("No more raises are possible this hand.")
            if not lg["raise_min"] <= to <= lg["raise_max"]:
                raise GameError(f"Raise to between {lg['raise_min']} and {lg['raise_max']}.")
            self.chips[seat] -= to - self.bets[seat]
            self.bets[seat] = to
            self.checked = False
            self.event("bet", f"{self.name(seat)} raises to {to}.")
            self._pass(now)
        else:
            raise GameError("Unknown action.")

    def _say(self, p: int) -> str:
        return {"front": "the front", "back": "the hidden back", "both": "BOTH faces"}[self.sides[p]]

    def _pass(self, now: float) -> None:
        self.to_act = 1 - self.to_act
        self.set_timer(now, self.opts["turn"])

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "side":
            for p in (0, 1):
                if self.sides[p] is None:
                    f, b = self.cards[p]
                    self.act(p, {"type": "side", "side": "front" if f >= b else "back"}, now)
            return
        lg = self.legal(self.to_act)
        self.event("timeout", f"{self.name(self.to_act)} ran out of time.")
        self.act(self.to_act, {"type": "check" if lg["check"] else "fold"}, now)

    # ---- views --------------------------------------------------------------------------------
    def view(self, seat: int | None) -> dict:
        me = seat if seat in (0, 1) else None
        cards: list[list[int | None] | None] = [None, None]
        if not self.finished:
            for p in (0, 1):
                cards[p] = [self.cards[p][0], self.cards[p][1] if p == me else None]
        side_view = [s if (self.phase == "bet" or p == me) else (None if s is None else "chosen") for p, s in enumerate(self.sides)] if not self.finished else [None, None]
        return {
            "phase": self.phase,
            "hand": self.hand_no,
            "handLimit": self.opts["hands"],
            "chips": list(self.chips),
            "bets": list(self.bets),
            "pot": self.pot(),
            "cards": cards,
            "sides": side_view,
            "toAct": None if self.finished or self.phase != "bet" else self.to_act,
            "legal": self.legal(me) if me is not None and self.phase == "bet" and me == self.to_act and not self.finished else None,
            "history": self.history[-12:],
            "deckLeft": len(self.deck),
            "seen": self.seen,
            "bonus": BONUS,
        }

    def results(self) -> list[dict]:
        c = self.chips
        if c[0] == c[1]:
            return [{"seat": i, "rank": 1, "score": c[i], "won": False} for i in range(2)]
        w = 0 if c[0] > c[1] else 1
        return [{"seat": i, "rank": 1 if i == w else 2, "score": c[i], "won": i == w} for i in range(2)]

    # ---- bot ----------------------------------------------------------------------------------
    def _odds(self, seat: int, side: str, their: str | None) -> float:
        """Chance (ties half) that `side` wins, over the backs the rival might hold."""
        opp_front = self.cards[1 - seat][0]
        pool = [v for v in range(1, 11) for _ in range(2)]
        for f, b in [*self.seen, self.cards[seat]]:
            pool.remove(b)
        pool = [v for v in pool if v != opp_front] or [5]
        mine = played(self.cards[seat], side)
        total = 0.0
        for back in pool:
            options = [their] if their else ["front", "back"] if back != opp_front else ["front"]
            best = max(compare(played((opp_front, back), s), mine) for s in options) if not their else compare(played((opp_front, back), their), mine)
            total += 1.0 if best < 0 else 0.5 if best == 0 else 0.0
        return total / len(pool)

    def bot_action(self, seat: int) -> dict | None:
        if self.finished:
            return None
        if self.phase == "side":
            if self.sides[seat] is not None:
                return None
            scores = {s: self._odds(seat, s, None) for s in SIDES}
            scores["both"] = scores["both"] * 1.25  # the bonus is worth chasing
            pick = max(scores, key=lambda s: scores[s] + self.rng.uniform(-0.05, 0.05))
            return {"type": "side", "side": pick}
        if seat != self.to_act:
            return None
        strength = self._odds(seat, self.sides[seat], self.sides[1 - seat]) + self.rng.uniform(-0.1, 0.1)
        lg = self.legal(seat)
        can_raise = lg["raise_min"] <= lg["raise_max"]
        if can_raise and strength > 0.72:
            span = lg["raise_max"] - lg["raise_min"]
            to = lg["raise_min"] + int(span * self.rng.uniform(0.1, 0.45) * strength)
            return {"type": "raise", "to": min(lg["raise_max"], max(lg["raise_min"], to))}
        if lg["check"]:
            if can_raise and self.rng.random() < 0.12:
                return {"type": "raise", "to": lg["raise_min"]}
            return {"type": "check"}
        price = lg["owe"] / max(1, self.pot() + lg["owe"])
        if strength >= price + 0.12 or lg["owe"] <= 1:
            return {"type": "call"}
        return {"type": "fold"}
