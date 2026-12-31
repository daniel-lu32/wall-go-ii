"""Hand Picked: play rock-paper-scissors against a stranger while your rival bets on it.

Twelve spectators each hide a throw: four rocks, four papers, four scissors.
Each duelist is secretly told a few of them. Roles alternate every round.
The challenger picks an unused spectator and a throw, in the open; the bettor
calls the result: win, lose or draw (for the challenger). A right call takes
the stake from the challenger; a wrong one pays the stake to them.
The spectator's throw is then revealed for good. Ten rounds, stakes rising
1, 2, 3. Most chips wins; run out and you lose on the spot.
"""

from __future__ import annotations

from .base import Game, GameError, option

THROWS = ("rock", "paper", "scissors")
BEATS = {"rock": "scissors", "paper": "rock", "scissors": "paper"}
LOSES_TO = {v: k for k, v in BEATS.items()}
CALLS = ("win", "lose", "draw")
CROWD = 12
STAKES = [1, 1, 1, 1, 2, 2, 2, 2, 3, 3]
PAUSE = 3.5


def outcome(throw: str, hand: str) -> str:
    if throw == hand:
        return "draw"
    return "win" if BEATS[throw] == hand else "lose"


def throw_for(result: str, hand: str) -> str:
    return {"draw": hand, "win": LOSES_TO[hand], "lose": BEATS[hand]}[result]


class HandPicked(Game):
    id = "hand-picked"
    min_players = 2
    max_players = 2
    options_schema = {"tips": option(3, [2, 3, 4]), "chips": option(15, [10, 15, 20]), "turn": option(20, [15, 20, 30, 45])}

    def setup(self, now: float) -> None:
        self.hands = [t for t in THROWS for _ in range(CROWD // 3)]
        self.rng.shuffle(self.hands)
        order = list(range(CROWD))
        self.rng.shuffle(order)
        k = self.opts["tips"]
        self.tips = [sorted(order[:k]), sorted(order[k : 2 * k])]
        self.used: list[int] = []
        self.chips = [self.opts["chips"]] * 2
        self.first = self.rng.randrange(2)
        self.round = 0
        self.history: list[dict] = []
        self.last: dict | None = None
        self.event("open", f"Twelve spectators, four of each throw. Each of you knows {k} of them.")
        self._next_round(now)

    # ---- flow ---------------------------------------------------------------------------------
    def challenger(self) -> int:
        return (self.first + self.round - 1) % 2

    def bettor(self) -> int:
        return 1 - self.challenger()

    def stake(self) -> int:
        return STAKES[min(self.round, len(STAKES)) - 1]

    def _next_round(self, now: float) -> None:
        if self.round >= len(STAKES) or min(self.chips) <= 0:
            self.finish()
            return
        self.round += 1
        self.phase = "pick"
        self.pick: tuple[int, str] | None = None
        self.set_timer(now, self.opts["turn"])

    def _resolve(self, now: float, call: str) -> None:
        c, b = self.challenger(), self.bettor()
        spec, throw = self.pick
        hand = self.hands[spec]
        res = outcome(throw, hand)
        right = call == res
        s = self.stake()
        if right:
            amt = min(s, self.chips[c])
            self.chips[c] -= amt
            self.chips[b] += amt
        else:
            amt = min(s, self.chips[b])
            self.chips[b] -= amt
            self.chips[c] += amt
        self.used.append(spec)
        self.last = {"round": self.round, "challenger": c, "spectator": spec, "throw": throw, "hand": hand, "call": call, "result": res, "right": right, "amount": amt}
        self.history.append(self.last)
        who = self.name(b) if right else self.name(c)
        self.event("reveal", f"Spectator {spec + 1} shows {hand}: a {res} for {self.name(c)}. {self.name(b)} called {call}, so {who} takes {amt}.")
        self.phase = "reveal"
        self.deadline = now + PAUSE

    def awaiting(self) -> list[int]:
        if self.finished or self.phase == "reveal":
            return []
        return [self.challenger()] if self.phase == "pick" else [self.bettor()]

    # ---- actions ------------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The duel is over.")
        kind = action.get("type")
        if kind == "pick":
            if self.phase != "pick" or seat != self.challenger():
                raise GameError("It isn't your pick.")
            spec = action.get("spectator")
            throw = action.get("throw")
            if not isinstance(spec, int) or not 0 <= spec < CROWD or spec in self.used:
                raise GameError("Pick a spectator who hasn't played yet.")
            if throw not in THROWS:
                raise GameError("Throw rock, paper or scissors.")
            self.pick = (spec, throw)
            self.phase = "bet"
            self.event("pick", f"{self.name(seat)} plays {throw} against spectator {spec + 1}. Stake {self.stake()}.")
            self.set_timer(now, self.opts["turn"])
        elif kind == "bet":
            if self.phase != "bet" or seat != self.bettor():
                raise GameError("It isn't your call.")
            call = action.get("call")
            if call not in CALLS:
                raise GameError("Call win, lose or draw.")
            self._resolve(now, call)
        else:
            raise GameError("Pick or bet.")

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "reveal":
            self._next_round(now)
        elif self.phase == "pick":
            free = [i for i in range(CROWD) if i not in self.used]
            self.act(self.challenger(), {"type": "pick", "spectator": self.rng.choice(free), "throw": self.rng.choice(THROWS)}, now)
        else:
            self._resolve(now, self.rng.choice(CALLS))

    # ---- outcome ------------------------------------------------------------------------------
    def results(self) -> list[dict]:
        out = []
        for p in range(2):
            rank = 1 if self.chips[p] >= self.chips[1 - p] else 2
            out.append({"seat": p, "rank": rank, "score": self.chips[p], "won": rank == 1, "label": f"{self.chips[p]} chips"})
        return out

    def view(self, seat: int | None) -> dict:
        me = seat if seat in (0, 1) else None
        known = set(self.tips[me]) if me is not None else set()
        crowd = []
        for i in range(CROWD):
            shown = i in self.used or self.finished
            crowd.append({"hand": self.hands[i] if shown else None, "used": i in self.used, "tip": self.hands[i] if i in known and not shown else None})
        left = {t: CROWD // 3 - sum(1 for i in self.used if self.hands[i] == t) for t in THROWS}
        return {
            "phase": self.phase,
            "round": self.round,
            "rounds": len(STAKES),
            "stake": self.stake(),
            "stakes": STAKES,
            "challenger": self.challenger(),
            "bettor": self.bettor(),
            "crowd": crowd,
            "left": left,
            "pick": {"spectator": self.pick[0], "throw": self.pick[1]} if self.pick and self.phase != "pick" else None,
            "last": self.last,
            "chips": self.chips,
            "history": self.history[-10:],
            "time": self.opts["turn"],
        }

    # ---- bots ---------------------------------------------------------------------------------
    def _unknown_counts(self, seat: int, exclude: int | None = None) -> dict[str, int]:
        """Throws still unaccounted for from this seat's point of view."""
        counts = {t: CROWD // 3 for t in THROWS}
        for i in range(CROWD):
            if i in self.used or (i in self.tips[seat] and i != exclude):
                counts[self.hands[i]] -= 1
        return counts

    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat not in self.awaiting():
            return None
        if self.phase == "pick":
            free = [i for i in range(CROWD) if i not in self.used]
            mine = [i for i in free if i in self.tips[seat]]
            if mine and self.rng.random() < 0.55:
                spec = self.rng.choice(mine)
                return {"type": "pick", "spectator": spec, "throw": throw_for(self.rng.choice(CALLS), self.hands[spec])}
            pool = [i for i in free if i not in self.tips[seat]] or free
            return {"type": "pick", "spectator": self.rng.choice(pool), "throw": self.rng.choice(THROWS)}
        spec, throw = self.pick
        if spec in self.tips[seat]:
            return {"type": "bet", "call": outcome(throw, self.hands[spec])}
        counts = self._unknown_counts(seat)
        odds = {outcome(throw, h): n for h, n in counts.items()}
        if self.rng.random() < 0.75:
            best = max(odds.values())
            return {"type": "bet", "call": self.rng.choice([c for c, n in odds.items() if n == best])}
        return {"type": "bet", "call": self.rng.choice(CALLS)}
