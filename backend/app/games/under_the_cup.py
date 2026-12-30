"""Under the Cup: two duelists bet on symbols hidden by everyone else.

Seats 0 and 1 are the duelists; any other players are hiders. Before play,
each hider secretly puts a sun, moon or star under each of their cups (one cup
per round; with no hiders the house fills them) and backs one duelist.

Each round the first bettor stakes at most half of the rival's chips, then the
second must stake at least twice that. Both secretly name a symbol. A right
call pays three times the stake; a wrong one loses it. After ten rounds, or
when a duelist is broke, the richer duelist wins, along with the hiders who
backed them.
"""

from __future__ import annotations

from .base import Game, GameError, need_int, option

SYMBOLS = ["sun", "moon", "star"]


class UnderTheCup(Game):
    id = "under-the-cup"
    min_players = 2
    max_players = 10
    options_schema = {
        "rounds": option(10, [6, 8, 10, 12]),
        "chips": option(4, [4, 6, 10]),
        "turn": option(30, [15, 20, 30, 45, 60]),
    }

    def setup(self, now: float) -> None:
        R = self.opts["rounds"]
        self.chips = [self.opts["chips"]] * 2
        self.hiders = list(range(2, self.n))
        order = list(self.hiders)
        self.rng.shuffle(order)
        # owner[r] = seat that hides cup r (None = the house)
        self.owner: list[int | None] = [order[r % len(order)] if order else None for r in range(R)]
        self.cups: list[str | None] = [None if o is not None else self.rng.choice(SYMBOLS) for o in self.owner]
        self.backing: dict[int, int] = {}
        self.round = 0
        self.history: list[dict] = []
        self.first = self.rng.randrange(2)
        self.bets: list[dict | None] = [None, None]
        if self.hiders:
            self.phase = "hide"
            self.event("hide", "The hiders fill their cups and pick a duelist to back.")
            self.set_timer(now, max(45, self.opts["turn"] * 2))
        else:
            self._next_round(now)

    # ---- flow ---------------------------------------------------------------------
    def _next_round(self, now: float) -> None:
        if self.round >= self.opts["rounds"] or min(self.chips) <= 0:
            self.phase = "done"
            self.finish()
            return
        self.round += 1
        self.phase = "bet"
        self.bets = [None, None]
        self.bettor = self.first if self.round % 2 == 1 else 1 - self.first
        self.set_timer(now, self.opts["turn"])

    def first_bettor(self) -> int:
        return self.first if self.round % 2 == 1 else 1 - self.first

    def limits(self, seat: int) -> tuple[int, int]:
        """(min, max) stake for `seat` right now."""
        mine = self.chips[seat]
        if seat == self.first_bettor():
            return 1, max(1, min(mine, self.chips[1 - seat] // 2))
        need = 2 * self.bets[1 - seat]["amount"]
        return min(need, mine), mine

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "hide":
            return [h for h in self.hiders if not self._hider_done(h)]
        return [self.bettor]

    def _hider_done(self, h: int) -> bool:
        mine = [r for r, o in enumerate(self.owner) if o == h]
        return h in self.backing and all(self.cups[r] is not None for r in mine)

    # ---- actions ------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The game is over.")
        kind = action.get("type")
        if self.phase == "hide":
            if seat not in self.hiders:
                raise GameError("Wait for the hiders.")
            if kind != "hide":
                raise GameError("Fill your cups first.")
            symbols = action.get("symbols")
            back = need_int(action, "back", 0, 1)
            mine = [r for r, o in enumerate(self.owner) if o == seat]
            if not isinstance(symbols, list) or len(symbols) != len(mine) or any(s not in SYMBOLS for s in symbols):
                raise GameError("Choose a symbol for each of your cups.")
            for r, sym in zip(mine, symbols):
                self.cups[r] = sym
            self.backing[seat] = back
            self.event("ready", f"{self.name(seat)} has filled their cups.")
            if not self.awaiting():
                self.event("start", "All cups are filled. The duel begins.")
                self._next_round(now)
            return
        if self.phase != "bet" or seat != self.bettor:
            raise GameError("It is not your turn to bet.")
        if kind != "bet":
            raise GameError("Place a bet.")
        lo, hi = self.limits(seat)
        amount = need_int(action, "amount", 1, 10_000)
        if not lo <= amount <= hi:
            raise GameError(f"Bet between {lo} and {hi}.")
        symbol = action.get("symbol")
        if symbol not in SYMBOLS:
            raise GameError("Pick sun, moon or star.")
        self.bets[seat] = {"amount": amount, "symbol": symbol}
        self.event("bet", f"{self.name(seat)} stakes {amount}.", seat=seat, amount=amount)
        if self.bets[1 - seat] is None:
            self.bettor = 1 - seat
            self.set_timer(now, self.opts["turn"])
            return
        self._reveal(now)

    def _reveal(self, now: float) -> None:
        r = self.round - 1
        cup = self.cups[r]
        changes = []
        for s in (0, 1):
            b = self.bets[s]
            delta = 2 * b["amount"] if b["symbol"] == cup else -b["amount"]
            self.chips[s] += delta
            changes.append(delta)
        hidden_by = self.owner[r]
        who = self.name(hidden_by) if hidden_by is not None else "the house"
        self.history.append({"round": self.round, "cup": cup, "by": hidden_by, "bets": [dict(b) for b in self.bets], "delta": changes})
        self.event(
            "reveal",
            f"Round {self.round}: {who} hid a {cup}. "
            + ", ".join(f"{self.name(s)} {'+' if d > 0 else ''}{d}" for s, d in enumerate(changes)),
            cup=cup,
        )
        self._next_round(now)

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "hide":
            for h in self.awaiting():
                mine = [r for r, o in enumerate(self.owner) if o == h]
                for r in mine:
                    if self.cups[r] is None:
                        self.cups[r] = self.rng.choice(SYMBOLS)
                self.backing.setdefault(h, self.rng.randrange(2))
            self.event("start", "Time's up: empty cups were filled at random. The duel begins.")
            self._next_round(now)
            return
        seat = self.bettor
        lo, _ = self.limits(seat)
        self.event("timeout", f"{self.name(seat)} ran out of time and stakes the minimum on a random symbol.")
        self.act(seat, {"type": "bet", "amount": lo, "symbol": self.rng.choice(SYMBOLS)}, now)

    # ---- views --------------------------------------------------------------------
    def view(self, seat: int | None) -> dict:
        R = self.opts["rounds"]
        done = self.finished
        my_rounds = [r for r, o in enumerate(self.owner) if o == seat] if seat is not None else []
        bets = []
        for s in (0, 1):
            b = self.bets[s] if self.phase == "bet" else None
            if b is None:
                bets.append(None)
            else:
                bets.append({"amount": b["amount"], "symbol": b["symbol"] if s == seat else None})
        return {
            "phase": self.phase,
            "round": self.round,
            "rounds": R,
            "chips": list(self.chips),
            "bettor": self.bettor if self.phase == "bet" and not done else None,
            "firstBettor": self.first_bettor() if self.phase == "bet" else None,
            "limits": list(self.limits(seat)) if self.phase == "bet" and seat == getattr(self, "bettor", None) and not done else None,
            "bets": bets,
            "owner": list(self.owner),
            # your own cups, and every cup already lifted
            "cups": [c if (r < self.round - (1 if self.phase == "bet" else 0) or done or r in my_rounds) else None for r, c in enumerate(self.cups)],
            "myRounds": my_rounds,
            "backing": {str(k): v for k, v in self.backing.items()} if done else ({str(seat): self.backing[seat]} if seat in self.backing else {}),
            "ready": [h for h in self.hiders if self._hider_done(h)],
            "history": self.history,
        }

    def results(self) -> list[dict]:
        c = self.chips
        w = None if c[0] == c[1] else (0 if c[0] > c[1] else 1)
        out = []
        for s in range(self.n):
            if s < 2:
                won = w == s
                out.append({"seat": s, "rank": 1 if w is None or won else 2, "score": c[s], "won": won, "label": f"{c[s]} chips"})
            else:
                backed = self.backing.get(s)
                won = w is not None and backed == w
                out.append({"seat": s, "rank": 1 if won else 2, "score": 1 if won else 0, "won": won, "label": f"backed {self.name(backed) if backed is not None else 'nobody'}"})
        return out

    # ---- bot ----------------------------------------------------------------------
    def bot_action(self, seat: int) -> dict | None:
        if self.finished:
            return None
        if self.phase == "hide":
            if seat not in self.hiders or self._hider_done(seat):
                return None
            mine = [r for r, o in enumerate(self.owner) if o == seat]
            return {"type": "hide", "symbols": [self.rng.choice(SYMBOLS) for _ in mine], "back": self.rng.randrange(2)}
        if seat != self.bettor:
            return None
        lo, hi = self.limits(seat)
        if seat == self.first_bettor():
            amount = self.rng.randint(lo, hi)
        else:
            amount = lo if self.rng.random() < 0.75 else self.rng.randint(lo, hi)
        return {"type": "bet", "amount": amount, "symbol": self.rng.choice(SYMBOLS)}
