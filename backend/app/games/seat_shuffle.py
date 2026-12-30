"""Seat Shuffle: sit five consecutive numbers side by side, in order.

Players sit in a circle. Each secretly holds a designation: a number from 1
to n-1, or X. Every round, players may swap seats (each player at most once
per round, and both must agree) and may claim a number out loud, truthfully
or not. When the round ends, everyone learns the length of the longest run
of neighbours, clockwise, holding consecutive numbers. If that run is five
or longer, its members win and whoever holds X comes last. Otherwise every
designation moves up by one (n-1 becomes X, X becomes 1) and play goes on.
"""

from __future__ import annotations

from .base import Game, GameError, need_int, need_seat, option

GOAL = 5


def runs(numbers_by_pos: list[int]) -> list[list[int]]:
    """Maximal clockwise runs of consecutive numbers, as lists of positions (X = 0 breaks a run)."""
    n = len(numbers_by_pos)
    best: list[list[int]] = []
    for start in range(n):
        prev = (start - 1) % n
        a, b = numbers_by_pos[prev], numbers_by_pos[start]
        if b == 0 or (a != 0 and a + 1 == b):
            continue  # not the start of a run
        run = [start]
        p = start
        while len(run) < n:
            q = (p + 1) % n
            if numbers_by_pos[q] != numbers_by_pos[p] + 1 or numbers_by_pos[q] == 0:
                break
            run.append(q)
            p = q
        best.append(run)
    return best


def longest(numbers_by_pos: list[int]) -> list[int]:
    rs = runs(numbers_by_pos)
    return max(rs, key=len) if rs else []


class SeatShuffle(Game):
    id = "seat-shuffle"
    min_players = 6
    max_players = 12
    options_schema = {
        "round": option(90, [45, 60, 90, 120, 180]),
        "rounds": option(12, [8, 12, 16]),
    }

    def setup(self, now: float) -> None:
        self.pos = list(range(self.n))  # pos[player] = seat position
        self.rng.shuffle(self.pos)
        nums = list(range(self.n))  # 0 = X
        self.rng.shuffle(nums)
        self.num = nums  # num[player]
        self.round = 0
        self.history: list[dict] = []
        self.winners: list[int] = []
        self.x_holder: int | None = None
        self.middle: int | None = None
        self._start_round(now)

    # ---- helpers ------------------------------------------------------------------------------
    def by_pos(self) -> list[int]:
        out = [0] * self.n
        for p in range(self.n):
            out[self.pos[p]] = self.num[p]
        return out

    def player_at(self, position: int) -> int:
        return self.pos.index(position)

    def label(self, k: int) -> str:
        return "X" if k == 0 else str(k)

    def _start_round(self, now: float) -> None:
        self.round += 1
        self.traded: set[int] = set()
        self.requests: dict[int, int] = {}  # from -> to
        self.ready: set[int] = set()
        self.claims: dict[int, int] = {}
        self.swaps: list[list[int]] = []
        self.refused: set[tuple[int, int]] = set()
        for p in range(self.n):
            self.event("number", f"Round {self.round}: you are {self.label(self.num[p])}.", to=[p])
        self.set_timer(now, self.opts["round"])

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        return [i for i in range(self.n) if i not in self.ready or any(t == i for t in self.requests.values())]

    # ---- actions ------------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The game is over.")
        kind = action.get("type")
        if kind == "request":
            t = need_seat(self, action, not_self=seat)
            if seat in self.traded or t in self.traded:
                raise GameError("Each player swaps at most once a round.")
            if self.requests.get(t) == seat:  # they asked us already
                self._swap(t, seat)
            else:
                self.requests[seat] = t
                self.event("ask", f"{self.name(seat)} would like to swap seats with you.", to=[t])
        elif kind in ("accept", "decline"):
            t = need_seat(self, action, not_self=seat)
            if self.requests.get(t) != seat:
                raise GameError("No such request.")
            if kind == "decline":
                del self.requests[t]
                self.refused.add((t, seat))
                self.event("no", f"{self.name(seat)} won't swap with you.", to=[t])
            else:
                if seat in self.traded or t in self.traded:
                    del self.requests[t]
                    raise GameError("One of you has already swapped this round.")
                self._swap(t, seat)
        elif kind == "cancel":
            self.requests.pop(seat, None)
        elif kind == "claim":
            k = need_int(action, "number", 0, self.n - 1)
            self.claims[seat] = k
            self.event("claim", f"{self.name(seat)} says they are {self.label(k)}.")
        elif kind == "ready":
            if action.get("value", True):
                self.ready.add(seat)
            else:
                self.ready.discard(seat)
        else:
            raise GameError("Swap, claim, or say you're ready.")
        if len(self.ready) == self.n and not self.requests:
            self._end_round(now)

    def _swap(self, a: int, b: int) -> None:
        self.requests.pop(a, None)
        self.requests.pop(b, None)
        for k in [k for k, v in self.requests.items() if v in (a, b)]:
            del self.requests[k]
        self.pos[a], self.pos[b] = self.pos[b], self.pos[a]
        self.traded |= {a, b}
        self.ready -= {a, b}
        self.swaps.append([a, b])
        self.event("swap", f"{self.name(a)} and {self.name(b)} swap seats.")

    def _end_round(self, now: float) -> None:
        layout = self.by_pos()
        run = longest(layout)
        self.history.append({"round": self.round, "longest": len(run), "swaps": self.swaps, "claims": {str(k): v for k, v in self.claims.items()}})
        if len(run) >= GOAL:
            self.winners = [self.player_at(p) for p in run]
            self.middle = self.winners[GOAL // 2] if len(run) == GOAL else self.winners[len(run) // 2]
            self.x_holder = self.num.index(0)
            nums = " ".join(self.label(layout[p]) for p in run)
            self.event("win", f"A run of {len(run)}: {nums}! {', '.join(self.name(w) for w in self.winners)} win. {self.name(self.x_holder)} held X.")
            self.finish()
            return
        self.event("count", f"End of round {self.round}: the longest run is {len(run)}. Everyone's number moves up one.")
        if self.round >= self.opts["rounds"]:
            self.x_holder = self.num.index(0)
            self.event("end", "Out of rounds. No run of five, so nobody wins.")
            self.finish()
            return
        self.num = [(k + 1) % self.n for k in self.num]
        self._start_round(now)

    def timeout(self, now: float) -> None:
        if not self.finished:
            self.requests = {}
            self._end_round(now)

    # ---- outcome ------------------------------------------------------------------------------
    def results(self) -> list[dict]:
        def tier(i: int) -> int:
            if i == self.middle:
                return 0
            if i in self.winners:
                return 1
            if self.winners and i == self.x_holder:
                return 3
            return 2

        order = sorted(range(self.n), key=tier)
        out, rank, prev = [], 0, None
        for pos, i in enumerate(order):
            if tier(i) != prev:
                rank, prev = pos + 1, tier(i)
            t = tier(i)
            label = {0: "centre of the run", 1: "in the run", 2: "outside the run", 3: "held X"}[t]
            out.append({"seat": i, "rank": rank, "score": {0: 2, 1: 1, 2: 0, 3: -1}[t], "won": t <= 1, "label": label})
        return out

    def view(self, seat: int | None) -> dict:
        me = seat if seat is not None and 0 <= seat < self.n else None
        done = self.finished
        return {
            "round": self.round,
            "rounds": self.opts["rounds"],
            "n": self.n,
            "pos": self.pos,
            "mine": self.num[me] if me is not None else None,
            "traded": sorted(self.traded),
            "ready": sorted(self.ready),
            "incoming": sorted(a for a, b in self.requests.items() if b == me),
            "outgoing": self.requests.get(me) if me is not None else None,
            "claims": {str(k): v for k, v in self.claims.items()},
            "history": self.history,
            "numbers": self.num if done else None,
            "winners": self.winners,
            "middle": self.middle,
            "xHolder": self.x_holder if done else None,
            "time": self.opts["round"],
        }

    # ---- bots ---------------------------------------------------------------------------------
    def _believed(self, seat: int) -> list[int | None]:
        """Numbers by position as this player believes them: own number plus everyone's claims."""
        out: list[int | None] = [None] * self.n
        for p in range(self.n):
            k = self.num[p] if p == seat else self.claims.get(p)
            out[self.pos[p]] = k
        return out

    def _score_layout(self, layout: list[int | None], seat: int, at: int) -> int:
        """Length of the believed run through position `at` (unknowns don't count)."""
        k = layout[at]
        if not k:
            return 0
        length, p = 1, at
        while length < self.n:
            q = (p - 1) % self.n
            if layout[q] is None or layout[q] == 0 or layout[q] != layout[p] - 1:
                break
            length, p = length + 1, q
        p = at
        while length < self.n:
            q = (p + 1) % self.n
            if layout[q] is None or layout[q] == 0 or layout[q] != layout[p] + 1:
                break
            length, p = length + 1, q
        return length

    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat not in self.awaiting():
            return None
        incoming = [a for a, b in self.requests.items() if b == seat]
        if seat not in self.claims:
            return {"type": "claim", "number": self.num[seat]}
        belief = self._believed(seat)
        here = self._score_layout(belief, seat, self.pos[seat])
        if incoming:
            a = incoming[0]
            if seat in self.traded or a in self.traded:
                return {"type": "decline", "target": a}
            trial = list(belief)
            trial[self.pos[seat]], trial[self.pos[a]] = trial[self.pos[a]], trial[self.pos[seat]]
            mine_after = self._score_layout(trial, seat, self.pos[a])
            theirs_after = self._score_layout(trial, a, self.pos[seat])
            ok = mine_after >= here or theirs_after > 1 and self.rng.random() < 0.6
            return {"type": "accept" if ok and self.num[seat] != 0 else "decline", "target": a}
        if seat not in self.traded and seat not in self.requests and self.num[seat] != 0:
            best, gain = None, here
            for j in range(self.n):
                if j == seat or j in self.traded or (seat, j) in self.refused:
                    continue
                trial = list(belief)
                trial[self.pos[seat]], trial[self.pos[j]] = trial[self.pos[j]], trial[self.pos[seat]]
                s = self._score_layout(trial, seat, self.pos[j])
                if s > gain:
                    best, gain = j, s
            if best is not None:
                return {"type": "request", "target": best}
        if seat not in self.ready:
            return {"type": "ready"}
        return None
