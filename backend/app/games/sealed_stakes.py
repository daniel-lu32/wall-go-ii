"""Sealed Stakes: every bet is fixed before the first tile is shown.

Each player has tiles 0-9 (even ones black, odd ones white) and 30 chips.
Before play, both secretly set the order they'll play their tiles in and how
much they'll stake on each round: at least 1 a round, all 30 used. Each round
both tiles' colours and both stakes are shown. Equal stakes: the tiles are
compared at once. Otherwise the lower staker calls, paying the difference out
of their winnings and then their later stakes, or folds, losing their stake
with both tiles unseen. The higher tile takes both stakes. Most chips wins.
"""

from __future__ import annotations

from .base import Game, GameError, option

TILES = 10
CHIPS = 30
ROUNDS = 10
PAUSE = 3.5


def colour(t: int) -> str:
    return "black" if t % 2 == 0 else "white"


class SealedStakes(Game):
    id = "sealed-stakes"
    min_players = 2
    max_players = 2
    options_schema = {"plan": option(180, [90, 120, 180, 300]), "turn": option(30, [15, 20, 30, 45, 60])}

    def setup(self, now: float) -> None:
        self.phase = "plan"
        self.order: list[list[int] | None] = [None, None]
        self.stakes: list[list[int] | None] = [None, None]
        self.bank = [0, 0]
        self.round = 0
        self.history: list[dict] = []
        self.lower: int | None = None
        self.event("open", "Order your ten tiles and spread 30 chips across the rounds.")
        self.set_timer(now, self.opts["plan"])

    # ---- flow ---------------------------------------------------------------------------------
    def _next(self, now: float) -> None:
        if self.round >= ROUNDS:
            self._end()
            return
        self.round += 1
        i = self.round - 1
        self.tiles = [self.order[p][i] for p in (0, 1)]
        self.bets = [self.stakes[p][i] for p in (0, 1)]
        if self.bets[0] == self.bets[1]:
            self._showdown(now, "even")
            return
        self.lower = 0 if self.bets[0] < self.bets[1] else 1
        self.phase = "decide"
        self.set_timer(now, self.opts["turn"])

    def room_to_call(self, p: int) -> int:
        later = self.stakes[p][self.round :] if self.stakes[p] else []
        return self.bank[p] + sum(s - 1 for s in later)

    def _pay(self, p: int, d: int) -> None:
        take = min(self.bank[p], d)
        self.bank[p] -= take
        d -= take
        while d > 0:
            i = max((i for i in range(self.round, ROUNDS) if self.stakes[p][i] > 1), key=lambda i: (self.stakes[p][i], i))
            self.stakes[p][i] -= 1
            d -= 1

    def _showdown(self, now: float, how: str) -> None:
        a, b = self.tiles
        entry = {"round": self.round, "colours": [colour(a), colour(b)], "bets": list(self.bets), "how": how, "tiles": [a, b]}
        if a == b:
            for p in (0, 1):
                self.bank[p] += self.bets[p]
            entry["winner"] = None
            self.event("round", f"Round {self.round}: {a} against {b}, a tie. Stakes go back.")
        else:
            w = 0 if a > b else 1
            self.bank[w] += sum(self.bets)
            entry["winner"] = w
            self.event("round", f"Round {self.round}: {max(a, b)} beats {min(a, b)}. {self.name(w)} takes {sum(self.bets)}.")
        entry["pot"] = sum(self.bets)
        self.history.append(entry)
        self._pause(now)

    def _fold(self, now: float) -> None:
        lo = self.lower
        hi = 1 - lo
        self.bank[hi] += sum(self.bets)
        self.history.append({"round": self.round, "colours": [colour(t) for t in self.tiles], "bets": list(self.bets), "how": "fold", "tiles": None, "winner": hi, "pot": sum(self.bets), "folder": lo})
        self.event("round", f"Round {self.round}: {self.name(lo)} folds. {self.name(hi)} takes {sum(self.bets)}.")
        self._pause(now)

    def _pause(self, now: float) -> None:
        self.lower = None
        self.phase = "reveal"
        self.set_timer(now, PAUSE)

    def _end(self) -> None:
        a, b = self.bank
        self.event("end", "A draw: chips are level." if a == b else f"{self.name(0 if a > b else 1)} wins, {max(a, b)} chips to {min(a, b)}.")
        self.finish()

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "plan":
            return [p for p in (0, 1) if self.order[p] is None]
        if self.phase == "decide":
            return [self.lower]
        return []

    # ---- actions ------------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The match is over.")
        kind = action.get("type")
        if kind == "plan":
            if self.phase != "plan":
                raise GameError("Plans are sealed.")
            order, stakes = action.get("order"), action.get("stakes")
            if not isinstance(order, list) or sorted(order) != list(range(TILES)):
                raise GameError("Use each tile 0-9 exactly once.")
            if not isinstance(stakes, list) or len(stakes) != ROUNDS or not all(isinstance(s, int) and s >= 1 for s in stakes) or sum(stakes) != CHIPS:
                raise GameError(f"Stake at least 1 a round, {CHIPS} in all.")
            self.order[seat], self.stakes[seat] = list(order), list(stakes)
            if all(o is not None for o in self.order):
                self.event("sealed", "Both plans are sealed.")
                self._next(now)
        elif kind == "unplan":
            if self.phase == "plan":
                self.order[seat] = self.stakes[seat] = None
        elif kind in ("call", "fold"):
            if self.phase != "decide" or seat != self.lower:
                raise GameError("It isn't your call.")
            if kind == "fold":
                self._fold(now)
                return
            d = self.bets[1 - seat] - self.bets[seat]
            if self.room_to_call(seat) < d:
                raise GameError("You can't cover the difference.")
            self._pay(seat, d)
            self.bets[seat] += d
            self._showdown(now, "call")
        else:
            raise GameError("Unknown action.")

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "plan":
            for p in (0, 1):
                if self.order[p] is None:
                    self.order[p], self.stakes[p] = self._make_plan()
            self.event("sealed", "Time: plans are sealed.")
            self._next(now)
        elif self.phase == "decide":
            self._fold(now)
        else:
            self._next(now)

    # ---- outcome ------------------------------------------------------------------------------
    def results(self) -> list[dict]:
        a, b = self.bank
        return [{"seat": p, "rank": 1 if self.bank[p] >= self.bank[1 - p] else 2, "score": self.bank[p], "won": self.bank[p] > self.bank[1 - p], "label": f"{self.bank[p]} chips"} for p in (0, 1)]

    def view(self, seat: int | None) -> dict:
        me = seat if seat in (0, 1) else None
        done = self.finished
        cur = None
        if self.phase == "decide" and not done:
            cur = {"round": self.round, "colours": [colour(t) for t in self.tiles], "bets": list(self.bets), "lower": self.lower, "diff": abs(self.bets[0] - self.bets[1])}
        played = self.round if self.phase != "plan" else 0
        left = [sum(self.stakes[p][played:]) if self.stakes[p] else CHIPS for p in (0, 1)]
        return {
            "phase": self.phase,
            "round": self.round,
            "rounds": ROUNDS,
            "chips": CHIPS,
            "bank": self.bank,
            "left": left,
            "sealed": [self.order[p] is not None for p in (0, 1)],
            "current": cur,
            "history": [dict(h, tiles=h["tiles"] if h["tiles"] is not None or not done else None) for h in self.history],
            "me": None if me is None else {"order": self.order[me], "stakes": self.stakes[me], "room": self.room_to_call(me) if self.stakes[me] else 0, "tile": self.tiles[me] if self.phase == "decide" else None},
            "reveal": [self.order[p] for p in (0, 1)] if done else None,
            "plan": self.opts["plan"],
            "time": self.opts["turn"],
        }

    # ---- bots ---------------------------------------------------------------------------------
    def _make_plan(self) -> tuple[list[int], list[int]]:
        order = list(range(TILES))
        self.rng.shuffle(order)
        weights = [0.6 + t * 0.55 + self.rng.random() * 1.5 for t in order]
        extra = CHIPS - ROUNDS
        raw = [w / sum(weights) * extra for w in weights]
        stakes = [1 + int(x) for x in raw]
        for i in sorted(range(ROUNDS), key=lambda i: raw[i] - int(raw[i]), reverse=True)[: CHIPS - sum(stakes)]:
            stakes[i] += 1
        return order, stakes

    def win_odds(self, seat: int) -> tuple[float, float]:
        """Chance my tile beats / ties theirs, from their colour and the tiles they've shown."""
        mine = self.tiles[seat]
        shown = {h["tiles"][1 - seat] for h in self.history if h.get("tiles")}
        pool = [t for t in range(TILES) if colour(t) == colour(self.tiles[1 - seat]) and t not in shown]
        if not pool:
            return 0.5, 0.0
        return sum(t < mine for t in pool) / len(pool), sum(t == mine for t in pool) / len(pool)

    def bot_action(self, seat: int) -> dict | None:
        if self.finished:
            return None
        if self.phase == "plan" and self.order[seat] is None:
            order, stakes = self._make_plan()
            return {"type": "plan", "order": order, "stakes": stakes}
        if self.phase == "decide" and seat == self.lower:
            win, tie = self.win_odds(seat)
            hi, lo = self.bets[1 - seat], self.bets[seat]
            avg = max(1.0, self.view(None)["left"][1 - seat] / max(1, ROUNDS - self.round + 1))
            win = max(0.0, win - 0.05 * (hi / avg - 1))  # a big stake hints at a big tile
            lose = max(0.0, 1 - win - tie)
            if self.room_to_call(seat) >= hi - lo and win * hi - lose * hi > -lo:
                return {"type": "call"}
            return {"type": "fold"}
        return None
