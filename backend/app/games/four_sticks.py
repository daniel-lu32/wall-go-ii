"""Four Sticks: a tactical race on a cross-shaped track, with thrown sticks you choose.

Two competitors (seats 0 and 1) race; seats 2 and 3, if present, partner
them in that order. Everyone has two pieces. Every throw uses four sticks:
each team supplies two (with four players, one each), and every player
secretly chooses whether their stick lands marked or blank. Count the blanks:

    0 blanks: 5 spaces and throw again    1 blank: back 1 space
    2 blanks: 2 spaces                    3 blanks: 3 spaces
    4 blanks: 4 spaces and throw again

The mover then moves one piece (pieces stacked together move as one). A move
that ends on a corner or the centre takes the shortcut next time. Landing on
anyone else's piece, partner included, sends it back to the start. Moving
back off the first square, or reaching the start again, brings a piece home.
The first competitor with both pieces home wins, with their partner.
"""

from __future__ import annotations

from .base import Game, GameError, need_int, option

LINE_A = ["o5", "a1", "a2", "c", "a3", "a4", "o15"]
LINE_B = ["o10", "b1", "b2", "c", "b3", "b4", "home"]
VALUES = {0: 5, 1: -1, 2: 2, 3: 3, 4: 4}  # blanks -> move
NAMES = {5: "five", -1: "back one", 2: "two", 3: "three", 4: "four"}


def step(pos: str, line: str) -> str:
    if line == "a":
        return LINE_A[LINE_A.index(pos) + 1]
    if line == "b":
        return LINE_B[LINE_B.index(pos) + 1]
    i = int(pos[1:])
    return "home" if i == 19 else f"o{i + 1}"


def advance(pos: str | None, line: str, n: int) -> tuple[str, str, list[str]]:
    """Move n steps forward from pos (None = start). Returns (pos, line, stations passed)."""
    if pos is None:
        pos, line = "o0", "outer"
    elif pos == "o5" and line == "outer":
        line = "a"
    elif pos == "o10" and line == "outer":
        line = "b"
    elif pos == "c":
        line = "b"
    passed = []
    for _ in range(n):
        pos = step(pos, line)
        if pos == "home":
            break
        passed.append(pos)
        if line == "a" and pos == "o15":
            line = "outer"
    return pos, line, passed


def line_of(trail: list[str]) -> str:
    """Which line a piece is on, from where it has been."""
    if not trail:
        return "outer"
    pos = trail[-1]
    if pos.startswith("a"):
        return "a"
    if pos.startswith("b"):
        return "b"
    if pos == "c":
        prev = trail[-2] if len(trail) > 1 else ""
        return "a" if prev.startswith("a") or prev == "o5" else "b"
    return "outer"


def remaining(pos: str | None, line: str) -> int:
    if pos == "home":
        return 0
    steps, p, ln = 0, pos, line
    while True:
        p, ln, _ = advance(p, ln, 1)
        steps += 1
        if p == "home" or steps > 40:
            return steps


class FourSticks(Game):
    id = "four-sticks"
    min_players = 2
    max_players = 4
    options_schema = {
        "turn": option(20, [10, 15, 20, 30]),
        "limit": option(60, [40, 60, 80]),
    }

    def setup(self, now: float) -> None:
        self.team = [i % 2 for i in range(self.n)]
        # pieces[seat] = [{"pos": None|station|"home", "trail": [...]}, ...]
        self.pieces = [[{"pos": None, "trail": []} for _ in range(2)] for _ in range(self.n)]
        self.sticks = []  # how many sticks each seat throws
        for i in range(self.n):
            mates = [j for j in range(self.n) if self.team[j] == self.team[i]]
            self.sticks.append(2 // len(mates))
        self.order = list(range(self.n))
        self.mover = 0
        self.turns = 0
        self.throws: dict[int, int] = {}
        self.last_throw: dict | None = None
        self.value: int | None = None
        self.again = False
        self.winner: int | None = None
        self.log: list[dict] = []
        self._new_throw(now)

    # ---- helpers ------------------------------------------------------------------------
    def piece_line(self, p: dict) -> str:
        return line_of(p["trail"])

    def options_for(self, seat: int, value: int) -> list[dict]:
        out, seen = [], set()
        for k, p in enumerate(self.pieces[seat]):
            if p["pos"] == "home":
                continue
            key = p["pos"] if p["pos"] is not None else "start"
            if key in seen:
                continue
            seen.add(key)
            if value < 0:
                if p["pos"] is None:
                    continue
                dest = p["trail"][-2] if len(p["trail"]) > 1 else "home"
            else:
                dest, _, _ = advance(p["pos"], self.piece_line(p), value)
            out.append({"piece": k, "from": p["pos"], "to": dest})
        return out

    def _new_throw(self, now: float) -> None:
        self.phase = "throw"
        self.throws = {}
        self.set_timer(now, self.opts["turn"])

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "throw":
            return [i for i in range(self.n) if i not in self.throws]
        return [self.mover]

    # ---- actions ------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The game is over.")
        if self.phase == "throw":
            if action.get("type") != "throw" or seat in self.throws:
                raise GameError("Choose how your sticks land.")
            self.throws[seat] = need_int(action, "marked", 0, self.sticks[seat])
            if not self.awaiting():
                self._reveal(now)
            return
        if seat != self.mover or action.get("type") != "move":
            raise GameError("Waiting for the mover.")
        k = need_int(action, "piece", 0, 1)
        if k not in [o["piece"] for o in self.options_for(seat, self.value or 0)]:
            raise GameError("That piece can't make this move.")
        self._move(seat, k, now)

    def _reveal(self, now: float) -> None:
        marked = sum(self.throws.values())
        total = sum(self.sticks)
        blanks = total - marked
        self.value = VALUES[blanks]
        self.again = blanks in (0, 4)
        self.last_throw = {"mover": self.mover, "throws": {str(k): v for k, v in self.throws.items()}, "blanks": blanks, "value": self.value}
        extra = " and throws again" if self.again else ""
        self.event("throw", f"{blanks} blank{'s' if blanks != 1 else ''}: {self.name(self.mover)} moves {NAMES[self.value]}{extra}.")
        opts = self.options_for(self.mover, self.value)
        if not opts:
            self.event("stuck", f"{self.name(self.mover)} has nothing to move.")
            self._after_move(now)
            return
        if len(opts) == 1:
            self._move(self.mover, opts[0]["piece"], now)
            return
        self.phase = "move"
        self.set_timer(now, self.opts["turn"])

    def _move(self, seat: int, k: int, now: float) -> None:
        p = self.pieces[seat][k]
        start = p["pos"]
        group = [q for q in self.pieces[seat] if q["pos"] == start and q["pos"] is not None] if start is not None else [p]
        if self.value is not None and self.value < 0:
            trail = p["trail"][:-1]
            dest = trail[-1] if trail else "home"
        else:
            dest, _, passed = advance(start, self.piece_line(p), self.value or 0)
            trail = p["trail"] + passed
        for q in group:
            q["pos"] = dest
            q["trail"] = [] if dest == "home" else list(trail)
        captured = []
        if dest != "home":
            for j in range(self.n):
                if j == seat:
                    continue
                for q in self.pieces[j]:
                    if q["pos"] == dest:
                        q["pos"], q["trail"] = None, []
                        captured.append(j)
        moved = "a stack" if len(group) > 1 else "a piece"
        where = "home" if dest == "home" else "on"
        self.log.append({"turn": self.turns, "seat": seat, "value": self.value, "from": start, "to": dest, "captured": captured, "stack": len(group)})
        text = f"{self.name(seat)} brings {moved} home." if dest == "home" else f"{self.name(seat)} moves {moved} {where} the board."
        if captured:
            text += " " + ", ".join(sorted({self.name(j) for j in captured})) + " sent back to the start!"
        self.event("move", text)
        if seat < 2 and all(q["pos"] == "home" for q in self.pieces[seat]):
            self.winner = seat
            self.event("end", f"Both of {self.name(seat)}'s pieces are home. {self.name(seat)} wins!")
            self.finish()
            return
        self._after_move(now)

    def _after_move(self, now: float) -> None:
        self.turns += 1
        if self.turns >= self.opts["limit"]:
            self.winner = self._leader()
            self.event("end", "The turn limit is reached." + (f" {self.name(self.winner)} is closest to home and wins." if self.winner is not None else " Dead level: a draw."))
            self.finish()
            return
        if not self.again:
            self.mover = self.order[(self.order.index(self.mover) + 1) % self.n]
        self.value = None
        self._new_throw(now)

    def _leader(self) -> int | None:
        def dist(seat: int) -> int:
            return sum(remaining(q["pos"], self.piece_line(q)) if q["pos"] is not None else 20 for q in self.pieces[seat])

        a, b = dist(0), dist(1)
        return None if a == b else (0 if a < b else 1)

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "throw":
            for i in self.awaiting():
                self.throws[i] = self.rng.randint(0, self.sticks[i])
            self._reveal(now)
        else:
            self._move(self.mover, self.options_for(self.mover, self.value or 0)[0]["piece"], now)

    # ---- outcome ------------------------------------------------------------------------
    def results(self) -> list[dict]:
        out = []
        for i in range(self.n):
            won = self.winner is not None and self.team[i] == self.team[self.winner]
            rank = 1 if (won or self.winner is None) else 2
            home = sum(1 for q in self.pieces[i] if q["pos"] == "home")
            role = "competitor" if i < 2 else "partner"
            out.append({"seat": i, "rank": rank, "score": int(won), "won": won, "label": f"{role} · {home}/2 home"})
        return out

    def view(self, seat: int | None) -> dict:
        throwing = self.phase == "throw" and not self.finished
        return {
            "phase": self.phase,
            "team": self.team,
            "sticks": self.sticks,
            "pieces": [[{"pos": q["pos"]} for q in ps] for ps in self.pieces],
            "mover": self.mover,
            "value": self.value,
            "again": self.again,
            "thrown": sorted(self.throws) if throwing else [],
            "myThrow": self.throws.get(seat) if throwing and seat is not None else None,
            "lastThrow": self.last_throw,
            "options": self.options_for(self.mover, self.value) if self.phase == "move" and seat == self.mover and not self.finished and self.value is not None else [],
            "turns": self.turns,
            "limit": self.opts["limit"],
            "log": self.log[-20:],
            "winner": self.winner,
            "time": self.opts["turn"],
        }

    # ---- bots ---------------------------------------------------------------------------
    def _rate(self, seat: int, o: dict) -> float:
        score = 0.0
        to = o["to"]
        if to == "home":
            score += 8
        elif to in ("o5", "o10", "c"):
            score += 3
        if to not in ("home",):
            for j in range(self.n):
                if j == seat:
                    continue
                if any(q["pos"] == to for q in self.pieces[j]):
                    score += 6 if self.team[j] != self.team[seat] else -6
        if o["from"] is None:
            score += 1
        return score + self.rng.random()

    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat not in self.awaiting():
            return None
        if self.phase == "throw":
            mine = self.team[seat] == self.team[self.mover]
            p_blank = 0.7 if mine else 0.4
            blanks = sum(1 for _ in range(self.sticks[seat]) if self.rng.random() < p_blank)
            return {"type": "throw", "marked": self.sticks[seat] - blanks}
        opts = self.options_for(seat, self.value or 0)
        best = max(opts, key=lambda o: self._rate(seat, o))
        return {"type": "move", "piece": best["piece"]}
