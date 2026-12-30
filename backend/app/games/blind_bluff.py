"""Blind Bluff: heads-up poker where you see everyone's card but your own.

Deck of 20 cards (two of each 1-10). Each hand both players ante one chip and
get one card, held "on the forehead": you see your rival's card, never your
own. Bet with check/call, raise or fold. Higher card takes the pot; a tie
carries the pot into the next hand. Folding while holding a 10 costs ten extra
chips. Lose all your chips and you are out.
"""

from __future__ import annotations

from .base import TURN_CHOICES, Game, GameError, need_int, option

FOLD_TEN_PENALTY = 10


class BlindBluff(Game):
    id = "blind-bluff"
    min_players = 2
    max_players = 2
    options_schema = {
        "chips": option(20, [10, 20, 30, 50]),
        "turn": option(30, TURN_CHOICES),
        "hands": option(0, [0, 15, 25, 40]),
    }

    def setup(self, now: float) -> None:
        self.chips = [self.opts["chips"]] * 2
        self.deck: list[int] = []
        self.seen: list[int] = []  # cards revealed since the last shuffle (public)
        self.hand_no = 0
        self.carry = 0
        self.first = self.rng.randrange(2)
        self.history: list[dict] = []
        self._new_hand(now)

    # ---- variant hooks (Blind Hold'em overrides these) ------------------------------
    COPIES = 2  # copies of each value 1-10 in the deck

    def _deal(self) -> None:
        self.cards = [self._draw(), self._draw()]

    def _cmp(self, mine: int, theirs: int) -> int:
        """+1 if a private card `mine` beats `theirs` this hand, 0 tie, -1 loss."""
        return (mine > theirs) - (mine < theirs)

    def _winner(self) -> int | None:
        c = self._cmp(self.cards[0], self.cards[1])
        return 0 if c > 0 else 1 if c < 0 else None

    def _fine_for(self, card: int) -> tuple[int, str]:
        """(extra chips owed for folding while holding `card`, why)."""
        return (FOLD_TEN_PENALTY, "a 10") if card == 10 else (0, "")

    def _fold_fine(self, seat: int) -> tuple[int, str]:
        return self._fine_for(self.cards[seat])

    def _visible_to(self, seat: int) -> list[int]:
        return [self.cards[1 - seat]]

    def _view_extra(self, seat: int | None) -> dict:
        return {}

    def _describe(self, seat: int) -> str:
        return str(self.cards[seat])

    def _revealed_cards(self) -> list[int]:
        return list(self.cards)

    # ---- hand lifecycle -----------------------------------------------------------
    def _draw(self) -> int:
        if not self.deck:
            self.deck = [v for v in range(1, 11) for _ in range(self.COPIES)]
            self.rng.shuffle(self.deck)
            self.seen = []
            self.event("shuffle", "A fresh deck is shuffled.")
        return self.deck.pop()

    def _new_hand(self, now: float) -> None:
        while True:
            limit = self.opts["hands"]
            if limit and self.hand_no >= limit:
                if self.carry:  # an unresolved tie at the hand limit is split back
                    half = self.carry // 2
                    self.chips = [c + half for c in self.chips]
                    self.carry = 0
                self.finish()
                return
            if min(self.chips) <= 0:
                if not self.carry:
                    self.finish()
                    return
                # A player is all in on a carried pot: deal it out with no betting.
                self.hand_no += 1
                self._deal()
                self.bets = [0, 0]
                self.event("runout", "All in on the carried pot: the cards decide it.")
                self._resolve(self._winner())
                continue
            break
        self.hand_no += 1
        self._deal()
        self.bets = [1, 1]
        self.chips = [c - 1 for c in self.chips]
        self.to_act = self.first
        self.checked = False
        self.first = 1 - self.first
        self.set_timer(now, self.opts["turn"])

    def pot(self) -> int:
        return self.bets[0] + self.bets[1] + self.carry

    def max_total(self) -> int:
        """No one may bet more than the shorter stack can cover."""
        return min(self.chips[0] + self.bets[0], self.chips[1] + self.bets[1])

    def _settle(self, winner: int | None, now: float, folded: int | None = None) -> None:
        self._resolve(winner, folded)
        self._new_hand(now)

    def _resolve(self, winner: int | None, folded: int | None = None) -> None:
        pot = self.pot()
        record = {"hand": self.hand_no, "cards": list(self.cards), "bets": list(self.bets), "winner": winner, "folded": folded, "pot": pot, **self._record_extra()}
        if winner is None:
            self.carry = pot
            self.event("tie", f"A tie ({self._describe(0)} each). The pot of {pot} carries over.", cards=list(self.cards))
        else:
            self.chips[winner] += pot
            self.carry = 0
            loser = 1 - winner
            if folded is not None:
                text = f"{self.name(folded)} folds. {self.name(winner)} takes {pot}."
                owed, why = self._fold_fine(folded)
                if owed:
                    fine = min(owed, self.chips[folded])
                    self.chips[folded] -= fine
                    self.chips[winner] += fine
                    record["fine"] = fine
                    text += f" Folding {why} costs {self.name(folded)} {fine} more."
            else:
                text = f"{self._describe(winner)} beats {self._describe(loser)}: {self.name(winner)} takes {pot}."
            self.event("hand", text, cards=list(self.cards), winner=winner)
        self.history.append(record)
        self.seen.extend(self._revealed_cards())
        self.bets = [0, 0]

    # ---- actions ------------------------------------------------------------------
    def awaiting(self) -> list[int]:
        return [] if self.finished else [self.to_act]

    def legal(self, seat: int) -> dict:
        opp = 1 - seat
        owe = self.bets[opp] - self.bets[seat]
        cap = self.max_total()
        return {
            "check": owe == 0,
            "call": owe > 0,
            "fold": owe > 0,
            "raise_min": max(self.bets[opp], self.bets[seat]) + 1,
            "raise_max": cap,
            "owe": owe,
        }

    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished or seat != self.to_act:
            raise GameError("It is not your turn.")
        kind = action.get("type")
        lg = self.legal(seat)
        opp = 1 - seat
        if kind == "check":
            if not lg["check"]:
                raise GameError("You must call, raise or fold.")
            if self.checked:
                self._showdown(now)
                return
            self.checked = True
            self.event("bet", f"{self.name(seat)} checks.")
            self._pass_turn(now)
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
            self._settle(opp, now, folded=seat)
        elif kind == "raise":
            to = need_int(action, "to", 1, 10_000)
            if lg["raise_min"] > lg["raise_max"]:
                raise GameError("No more raises are possible this hand.")
            if not lg["raise_min"] <= to <= lg["raise_max"]:
                raise GameError(f"Raise to between {lg['raise_min']} and {lg['raise_max']}.")
            add = to - self.bets[seat]
            self.chips[seat] -= add
            self.bets[seat] = to
            self.checked = False
            self.event("bet", f"{self.name(seat)} raises to {to}.")
            self._pass_turn(now)
        else:
            raise GameError("Unknown action.")

    def _pass_turn(self, now: float) -> None:
        self.to_act = 1 - self.to_act
        self.set_timer(now, self.opts["turn"])

    def _showdown(self, now: float) -> None:
        self._settle(self._winner(), now)

    def _record_extra(self) -> dict:
        return {}

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        seat = self.to_act
        lg = self.legal(seat)
        self.event("timeout", f"{self.name(seat)} ran out of time.")
        self.act(seat, {"type": "check" if lg["check"] else "fold"}, now)

    # ---- views --------------------------------------------------------------------
    def view(self, seat: int | None) -> dict:
        # You see your rival's card, never your own. Watchers see neither, so a
        # friend in the audience can't whisper anyone their card.
        cards: list[int | None] = [None, None]
        if seat is not None and not self.finished:
            cards[1 - seat] = self.cards[1 - seat]
        return {
            "hand": self.hand_no,
            "handLimit": self.opts["hands"],
            "chips": list(self.chips),
            "bets": list(self.bets),
            "carry": self.carry,
            "pot": self.pot(),
            "cards": cards,
            "toAct": None if self.finished else self.to_act,
            "legal": self.legal(seat) if seat is not None and seat == self.to_act and not self.finished else None,
            "history": self.history[-12:],
            "deckLeft": len(self.deck),
            "seen": sorted(self.seen),
            **self._view_extra(seat),
        }

    def results(self) -> list[dict]:
        c = self.chips
        if c[0] == c[1]:
            return [{"seat": i, "rank": 1, "score": c[i], "won": False} for i in range(2)]
        w = 0 if c[0] > c[1] else 1
        return [{"seat": i, "rank": 1 if i == w else 2, "score": c[i], "won": i == w} for i in range(2)]

    # ---- bot ----------------------------------------------------------------------
    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat != self.to_act:
            return None
        # Cards I might hold: a full deck minus everything I can see.
        pool = [v for v in range(1, 11) for _ in range(self.COPIES)]
        for c in [*self.seen, *self._visible_to(seat)]:
            if c in pool:
                pool.remove(c)
        opp = self.cards[1 - seat]
        outcomes = [self._cmp(c, opp) for c in pool]
        win = outcomes.count(1) / len(pool)
        tie = outcomes.count(0) / len(pool)
        fine = sum(self._fine_for(c)[0] for c in pool) / len(pool)
        strength = win + tie * 0.5 + self.rng.uniform(-0.12, 0.12)
        lg = self.legal(seat)
        can_raise = lg["raise_min"] <= lg["raise_max"]
        if can_raise and strength > 0.72:
            span = lg["raise_max"] - lg["raise_min"]
            to = lg["raise_min"] + int(span * self.rng.uniform(0.1, 0.5) * strength)
            return {"type": "raise", "to": min(lg["raise_max"], max(lg["raise_min"], to))}
        if lg["check"]:
            if can_raise and self.rng.random() < 0.12:  # the occasional bluff
                return {"type": "raise", "to": lg["raise_min"]}
            return {"type": "check"}
        # Facing a bet: compare the price with how often we win.
        price = lg["owe"] / max(1, self.pot() + lg["owe"])
        fold_cost = fine / max(1, self.pot())
        if strength + fold_cost * 0.3 >= price + 0.15 or lg["owe"] <= 1:
            return {"type": "call"}
        return {"type": "fold"}
