"""Five Lamps: a nine-round duel of secret bids from a pool of 99 points.

Each round the leader bids first, in secret, from their remaining points; the
follower sees only its colour (white for 10 or more, black for 9 or less) and
answers. The higher bid wins the round, and both bids are spent either way.
Nobody learns the other's bids, only who won, and five lamps per player that
show their remaining points in bands of twenty. Most rounds won after nine
wins; a tie replays the match.
"""

from __future__ import annotations

from .base import TURN_CHOICES, Game, GameError, need_int, option

POINTS = 99
ROUNDS = 9
WHITE_AT = 10
MAX_REPLAYS = 2


def colour(bid: int) -> str:
    return "white" if bid >= WHITE_AT else "black"


def lamps(points: int) -> int:
    return 0 if points <= 0 else min(5, points // 20 + 1)


def band(lit: int) -> tuple[int, int]:
    """The range of points a number of lit lamps allows."""
    if lit == 0:
        return (0, 0)
    return (1 if lit == 1 else (lit - 1) * 20, min(POINTS, lit * 20 - 1))


class FiveLamps(Game):
    id = "five-lamps"
    min_players = 2
    max_players = 2
    options_schema = {"turn": option(30, TURN_CHOICES)}

    def setup(self, now: float) -> None:
        self.replay = 0
        self.archive: list[list[dict]] = []
        self.leader = self.rng.randrange(2)
        self._deal(now)
        self.event("start", f"{self.name(self.leader)} leads the first round.")

    def _deal(self, now: float) -> None:
        self.points = [POINTS, POINTS]
        self.scores = [0, 0]
        self.round = 1
        self.bids: list[int | None] = [None, None]
        self.history: list[dict] = []
        self.set_timer(now, self.opts["turn"])

    # ---- flow ---------------------------------------------------------------------------------
    def to_move(self) -> int | None:
        if self.finished:
            return None
        if self.bids[self.leader] is None:
            return self.leader
        if self.bids[1 - self.leader] is None:
            return 1 - self.leader
        return None

    def awaiting(self) -> list[int]:
        s = self.to_move()
        return [] if s is None else [s]

    def act(self, seat: int, action: dict, now: float) -> None:
        if action.get("type") != "bid":
            raise GameError("Place a bid.")
        if seat != self.to_move():
            raise GameError("It is not your turn.")
        self._bid(seat, need_int(action, "amount", 0, self.points[seat]), now)

    def timeout(self, now: float) -> None:
        seat = self.to_move()
        if seat is None:
            return
        self.event("timeout", f"{self.name(seat)} ran out of time and bids nothing.")
        self._bid(seat, 0, now)

    def _bid(self, seat: int, amount: int, now: float) -> None:
        self.bids[seat] = amount  # points come off when the round resolves, so the lamps can't give a bid away
        first = self.bids[1 - seat] is None
        verb = "leads with" if first else "answers with"
        self.event("bid", f"{self.name(seat)} {verb} a {colour(amount)} bid.", seat=seat, colour=colour(amount))
        if first:
            self.set_timer(now, self.opts["turn"])
            return
        a, b = self.bids
        assert a is not None and b is not None
        self.points[0] -= a
        self.points[1] -= b
        winner = 0 if a > b else 1 if b > a else None
        self.history.append({"round": self.round, "leader": self.leader, "bids": [a, b], "winner": winner})
        if winner is None:
            self.event("round", f"Round {self.round} is a draw.")
        else:
            self.scores[winner] += 1
            self.leader = winner
            self.event("round", f"{self.name(winner)} wins round {self.round}.")
        self.bids = [None, None]
        remaining = ROUNDS - self.round
        self.round += 1
        if remaining == 0 or abs(self.scores[0] - self.scores[1]) > remaining:
            self.archive.append(list(self.history))
            if self.scores[0] == self.scores[1]:
                if self.replay < MAX_REPLAYS:
                    self.replay += 1
                    self.event("replay", f"Tied {self.scores[0]}-{self.scores[1]}. The match is replayed with fresh points.")
                    self._deal(now)
                    return
                self.event("end", "Still tied after the replays: the match is drawn.")
            else:
                w = 0 if self.scores[0] > self.scores[1] else 1
                self.event("end", f"{self.name(w)} wins the match {self.scores[w]}-{self.scores[1 - w]}.")
            self.finish()
            return
        self.set_timer(now, self.opts["turn"])

    # ---- views --------------------------------------------------------------------------------
    def view(self, seat: int | None) -> dict:
        history = [
            {
                "round": h["round"],
                "leader": h["leader"],
                "colours": [colour(b) for b in h["bids"]],
                "bids": [b if (self.finished or seat == i) else None for i, b in enumerate(h["bids"])],
                "winner": h["winner"],
            }
            for h in self.history
        ]
        return {
            "round": min(self.round, ROUNDS),
            "rounds": ROUNDS,
            "leader": self.leader,
            "toMove": self.to_move(),
            "scores": list(self.scores),
            "lamps": [lamps(p) for p in self.points],
            "table": [colour(b) if b is not None else None for b in self.bids],
            "history": history,
            "replay": self.replay,
            "points": self.points[seat] if seat in (0, 1) else None,
            "mine": self.bids[seat] if seat in (0, 1) else None,
            "whiteAt": WHITE_AT,
            "start": POINTS,
            "archive": self.archive if self.finished else None,
            "time": self.opts["turn"],
        }

    def results(self) -> list[dict]:
        s = self.scores
        if s[0] == s[1]:
            return [{"seat": i, "rank": 1, "score": s[i], "won": False} for i in range(2)]
        w = 0 if s[0] > s[1] else 1
        return [{"seat": i, "rank": 1 if i == w else 2, "score": s[i], "won": i == w} for i in range(2)]

    # ---- bot ----------------------------------------------------------------------------------
    def bot_action(self, seat: int) -> dict | None:
        if seat != self.to_move():
            return None
        mine = self.points[seat]
        need = max(1, (ROUNDS // 2 + 1) - self.scores[seat])
        worth = mine / need  # what each win I still need can cost
        opp = 1 - seat
        _, hi = band(lamps(self.points[opp]))
        if self.bids[1 - seat] is None:
            r = self.rng.random()
            if r < 0.2 or mine < 3:
                bid = self.rng.randint(0, min(mine, 4))  # throw the round cheaply
            elif r < 0.35:
                bid = min(mine, 9)  # the biggest black: beats a cheap answer
            else:
                bid = min(mine, max(WHITE_AT, round(worth * self.rng.uniform(0.6, 1.25))))
            return {"type": "bid", "amount": bid}
        if colour(self.bids[opp] or 0) == "black":  # the colour is all a follower sees
            options = list(range(0, min(mine, 9) + 1))
            if mine >= WHITE_AT and WHITE_AT <= worth * 1.3:
                return {"type": "bid", "amount": WHITE_AT}  # any black bid loses to ten
            weights = [1.0 if b > 4 else 0.4 for b in options]
            return {"type": "bid", "amount": self.rng.choices(options, weights)[0]}
        opp_need = max(1, (ROUNDS // 2 + 1) - self.scores[opp])
        top = max(WHITE_AT, min(hi, round(WHITE_AT + 1.5 * hi / opp_need)))
        guesses = range(WHITE_AT, top + 1)
        best, best_v = 0, 0.0
        for b in range(0, mine + 1):
            win = sum(1 for g in guesses if b > g) / len(guesses)
            tie = sum(1 for g in guesses if b == g) / len(guesses)
            v = (win + 0.4 * tie) * worth * 1.6 - b + self.rng.random() * 2
            if v > best_v:
                best, best_v = b, v
        return {"type": "bid", "amount": best}
