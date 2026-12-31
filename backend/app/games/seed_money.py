"""Seed Money: one secret card each, public seeds that rescue the weakest.

Cards 1-15. Each round everyone is dealt one card in secret and one card is
turned face up as the first seed. Going round from the lead, each player
either draws (looks at the next card and keeps whichever of the two they
like) or sows (turns the next card face up as another seed; only the three
highest seeds stay). Then a betting pass from the lead: the first player to
fight names a stake, and anyone who wants in must match it. At the showdown
the seeds go to the fighters with the LOWEST cards: the lowest card gets the
highest seed added, the next lowest the next seed, and so on. Highest total
takes the pot plus a bonus from the bank; a tie goes to the fighter closest
to the lead. Most chips after every player has led wins.
"""

from __future__ import annotations

from .base import Game, GameError, option

CARDS = 15
MAX_SEEDS = 3
START = 15
BONUS = 2
MAX_STAKE = 5
PAUSE = 4.5


def assign_seeds(cards: dict[int, int], seeds: list[int]) -> dict[int, int]:
    """Seat -> seed added: the lowest card gets the highest seed."""
    return dict(zip(sorted(cards, key=lambda s: cards[s]), sorted(seeds, reverse=True)))


class SeedMoney(Game):
    id = "seed-money"
    min_players = 3
    max_players = 7
    options_schema = {"turn": option(20, [10, 15, 20, 30, 45])}

    def setup(self, now: float) -> None:
        self.chips = [START] * self.n
        self.rounds = self.n if self.n >= 5 else 2 * self.n
        self.first = self.rng.randrange(self.n)
        self.round = 0
        self.last: dict | None = None
        self.history: list[dict] = []
        self.event("open", f"Cards 1 to {CARDS}. Low cards get the seeds; high cards don't need them.")
        self._next_round(now)

    # ---- flow ---------------------------------------------------------------------------------
    def lead(self) -> int:
        return (self.first + self.round - 1) % self.n

    def _next_round(self, now: float) -> None:
        if self.round >= self.rounds:
            self.event("end", "Every player has led. Most chips wins.")
            self.finish()
            return
        self.round += 1
        deck = list(range(1, CARDS + 1))
        self.rng.shuffle(deck)
        self.order = [(self.lead() + i) % self.n for i in range(self.n)]
        self.cards = {p: deck.pop() for p in self.order}
        self.pile = deck
        self.seeds = [self.pile.pop()]
        self.moves: dict[int, dict] = {}
        self.drawn: int | None = None
        self.stake: int | None = None
        self.fighters: list[int] = []
        self.folded: list[int] = []
        self.turn_i = 0
        self.phase = "act"
        self.event("deal", f"Round {self.round}: {self.name(self.lead())} leads. The first seed is {self.seeds[0]}.")
        self.set_timer(now, self.opts["turn"])

    def current(self) -> int:
        return self.order[self.turn_i]

    def _advance(self, now: float) -> None:
        self.turn_i += 1
        while self.phase == "bet" and self.turn_i < self.n and self.chips[self.current()] <= 0:
            self.folded.append(self.current())
            self.turn_i += 1
        if self.turn_i < self.n:
            self.set_timer(now, self.opts["turn"])
            return
        if self.phase == "act":
            self.phase = "bet"
            self.turn_i = -1
            self._advance(now)
            return
        self._showdown(now)

    def _showdown(self, now: float) -> None:
        fighters = self.fighters
        pot = (self.stake or 0) * len(fighters)
        if not fighters:
            self.event("nobody", "Nobody fights. The round is void.")
            self.last = {"round": self.round, "fighters": [], "winner": None, "pot": 0, "seeds": list(self.seeds)}
        else:
            cards = {p: self.cards[p] for p in fighters}
            boost = assign_seeds(cards, self.seeds)
            total = {p: cards[p] + boost.get(p, 0) for p in fighters}
            best = max(total.values())
            winner = next(p for p in self.order if p in fighters and total[p] == best)
            self.chips[winner] += pot + BONUS
            rows = [{"seat": p, "card": cards[p], "seed": boost.get(p, 0), "total": total[p]} for p in self.order if p in fighters]
            self.last = {"round": self.round, "fighters": rows, "winner": winner, "pot": pot, "seeds": list(self.seeds)}
            if len(fighters) == 1:
                self.event("walk", f"Only {self.name(winner)} fights, and takes {pot} back plus {BONUS}.")
            else:
                c, s = cards[winner], boost.get(winner, 0)
                how = f"{c} + {s} seed = {total[winner]}" if s else f"{c}"
                self.event("win", f"{self.name(winner)} wins with {how}, taking {pot} plus {BONUS}.")
        self.history.append(self.last)
        self.phase = "reveal"
        self.deadline = now + PAUSE

    def awaiting(self) -> list[int]:
        if self.finished or self.phase == "reveal":
            return []
        return [self.current()]

    # ---- actions ------------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The game is over.")
        if self.phase == "reveal" or seat != self.current():
            raise GameError("It isn't your turn.")
        kind = action.get("type")
        if self.phase == "act":
            if kind == "draw":
                self.drawn = self.pile.pop()
                self.phase = "keep"
                self.set_timer(now, self.opts["turn"])
            elif kind == "sow":
                card = self.pile.pop()
                self.seeds = sorted(self.seeds + [card], reverse=True)[:MAX_SEEDS]
                self.moves[seat] = {"kind": "sow", "card": card}
                self.event("sow", f"{self.name(seat)} sows a {card}.")
                self._advance(now)
            else:
                raise GameError("Draw or sow.")
        elif self.phase == "keep":
            if kind != "keep" or action.get("card") not in (self.cards[seat], self.drawn):
                raise GameError("Keep your card or the one you drew.")
            self.cards[seat] = action["card"]
            self.drawn = None
            self.moves[seat] = {"kind": "draw"}
            self.event("draw", f"{self.name(seat)} draws.")
            self.phase = "act"
            self._advance(now)
        else:  # bet
            if kind == "fold":
                self.folded.append(seat)
            elif kind == "fight":
                if self.stake is None:
                    amt = action.get("stake")
                    top = min(MAX_STAKE, self.chips[seat])
                    if not isinstance(amt, int) or not 1 <= amt <= top:
                        raise GameError(f"Stake 1 to {top} chips.")
                    self.stake = amt
                    self.event("fight", f"{self.name(seat)} fights for {amt}.")
                else:
                    if self.chips[seat] < self.stake:
                        raise GameError("You can't cover the stake.")
                    self.event("join", f"{self.name(seat)} joins.")
                self.chips[seat] -= self.stake
                self.fighters.append(seat)
            else:
                raise GameError("Fight or fold.")
            self._advance(now)

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "reveal":
            self._next_round(now)
            return
        p = self.current()
        if self.phase == "act":
            self.act(p, {"type": "draw"}, now)
        if self.phase == "keep":
            self.act(p, {"type": "keep", "card": max(self.cards[p], self.drawn)}, now)
        elif self.phase == "bet":
            self.act(p, {"type": "fold"}, now)

    # ---- outcome ------------------------------------------------------------------------------
    def results(self) -> list[dict]:
        order = sorted(range(self.n), key=lambda p: -self.chips[p])
        out, rank, prev = [], 0, None
        for i, p in enumerate(order):
            if self.chips[p] != prev:
                rank, prev = i + 1, self.chips[p]
            out.append({"seat": p, "rank": rank, "score": self.chips[p], "won": rank == 1, "label": f"{self.chips[p]} chips"})
        return out

    def view(self, seat: int | None) -> dict:
        me = seat if seat is not None and 0 <= seat < self.n else None
        live = self.phase != "reveal" and not self.finished
        return {
            "phase": self.phase,
            "round": self.round,
            "rounds": self.rounds,
            "lead": self.lead(),
            "order": self.order,
            "current": self.current() if live else None,
            "seeds": self.seeds,
            "pile": len(self.pile),
            "card": self.cards.get(me) if me is not None else None,
            "drawn": self.drawn if me is not None and self.phase == "keep" and live and me == self.current() else None,
            "moves": {str(p): m for p, m in self.moves.items()},
            "stake": self.stake,
            "fighters": self.fighters,
            "folded": self.folded,
            "chips": self.chips,
            "last": self.last,
            "maxStake": MAX_STAKE,
            "bonus": BONUS,
            "time": self.opts["turn"],
        }

    # ---- bots ---------------------------------------------------------------------------------
    def _strength(self, seat: int) -> float:
        card = self.cards[seat]
        top = max(self.seeds) if self.seeds else 0
        return card + (0.8 * top if card <= 6 else 0.3 * top if card <= 9 else 0)

    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat not in self.awaiting():
            return None
        card = self.cards[seat]
        if self.phase == "act":
            if card <= 5 and self.rng.random() < 0.6:
                return {"type": "sow"}
            return {"type": "draw"}
        if self.phase == "keep":
            keep = max(card, self.drawn)
            if keep <= 4 and self.rng.random() < 0.5:
                keep = min(card, self.drawn)  # stay low and hope for the seeds
            return {"type": "keep", "card": keep}
        s = self._strength(seat) + self.rng.uniform(-2, 2)
        if self.stake is None:
            if s >= 11:
                return {"type": "fight", "stake": max(1, min(MAX_STAKE, self.chips[seat], int((s - 9) // 2)))}
            return {"type": "fold"}
        if self.chips[seat] >= self.stake and (s >= 13 or (s >= 10.5 and self.stake <= 2)):
            return {"type": "fight"}
        return {"type": "fold"}
