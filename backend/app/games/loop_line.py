"""Loop Line: lay track in turns; whoever closes the loop wins.

Two station tiles sit in the middle of the board with an open end each. On
your turn, lay one to three tiles from one open end, all in a single row or
column; each tile is a straight or a quarter turn. Close the loop and you win.
There are only sixteen tiles: if you believe the loop can no longer be closed
with what's left, declare it. If you're right you win, and if it can still be
done you lose.
"""

from __future__ import annotations

from collections import deque

from .base import Game, GameError, option

SIZE = 9
SUPPLY = 16
DIRS = {"N": (-1, 0), "E": (0, 1), "S": (1, 0), "W": (0, -1)}
OPP = {"N": "S", "S": "N", "E": "W", "W": "E"}

Cell = tuple[int, int]


def step(cell: Cell, d: str) -> Cell:
    return (cell[0] + DIRS[d][0], cell[1] + DIRS[d][1])


def on_board(cell: Cell) -> bool:
    return 0 <= cell[0] < SIZE and 0 <= cell[1] < SIZE


class Track:
    """The tiles on the board and the two open ends of the line."""

    def __init__(self) -> None:
        mid = SIZE // 2
        a, b = (mid, mid - 1), (mid, mid)
        self.tiles: dict[Cell, dict] = {a: {"sides": ["W", "E"], "by": -1}, b: {"sides": ["W", "E"], "by": -1}}
        self.ends: list[tuple[Cell, str]] = [(a, "W"), (b, "E")]
        self.supply = SUPPLY
        self.closed = False

    def copy(self) -> "Track":
        t = Track.__new__(Track)
        t.tiles = dict(self.tiles)
        t.ends = list(self.ends)
        t.supply = self.supply
        t.closed = self.closed
        return t

    def lay(self, end: int, exits: list[str], by: int) -> list[Cell]:
        """Lay tiles from an open end; raises GameError if illegal. Returns the cells used."""
        if not 1 <= len(exits) <= 3:
            raise GameError("Lay one to three tiles.")
        if len(exits) > self.supply:
            raise GameError(f"Only {self.supply} tiles left.")
        cell, d = self.ends[end]
        cells = []
        for k, e in enumerate(exits):
            if e not in DIRS:
                raise GameError("Each tile needs an exit: N, E, S or W.")
            nxt = step(cell, d)
            if not on_board(nxt) or nxt in self.tiles or nxt in cells:
                raise GameError("That square isn't free.")
            if e == OPP[d]:
                raise GameError("A tile can't turn back on itself.")
            cells.append(nxt)
            self.tiles[nxt] = {"sides": [OPP[d], e], "by": by}
            cell, d = nxt, e
            other_cell, other_d = self.ends[1 - end]
            if step(cell, d) == other_cell and other_d == OPP[d]:
                if k != len(exits) - 1:
                    raise GameError("The loop closes there: stop at that tile.")
                self.closed = True
        if len({r for r, _ in cells}) > 1 and len({c for _, c in cells}) > 1:
            raise GameError("Tiles laid in one turn must share a row or a column.")
        self.ends[end] = (cell, d)
        self.supply -= len(exits)
        return cells

    def tiles_to_close(self) -> int | None:
        """The fewest tiles that could close the loop, ignoring turns, or None if it can't be done."""
        (ca, da), (cb, db) = self.ends
        start, goal = step(ca, da), step(cb, db)
        if start == cb and goal == ca:
            return 0
        for c in (start, goal):
            if not on_board(c) or c in self.tiles:
                return None
        seen = {start: 1}
        queue = deque([start])
        while queue:
            c = queue.popleft()
            if c == goal:
                return seen[c]
            for d in DIRS:
                n = step(c, d)
                if on_board(n) and n not in self.tiles and n not in seen:
                    seen[n] = seen[c] + 1
                    queue.append(n)
        return None

    def closable(self) -> bool:
        k = self.tiles_to_close()
        return k is not None and k <= self.supply

    def moves(self) -> list[tuple[int, list[str]]]:
        out = []
        for end in (0, 1):
            cell, d = self.ends[end]

            def grow(cell: Cell, d: str, exits: list[str], cells: list[Cell]) -> None:
                nxt = step(cell, d)
                if len(exits) >= min(3, self.supply) or not on_board(nxt) or nxt in self.tiles or nxt in cells:
                    return
                for e in DIRS:
                    if e == OPP[d]:
                        continue
                    path = cells + [nxt]
                    if len({r for r, _ in path}) > 1 and len({c for _, c in path}) > 1:
                        continue
                    out.append((end, exits + [e]))
                    oc, od = self.ends[1 - end]
                    if not (step(nxt, e) == oc and od == OPP[e]):
                        grow(nxt, e, exits + [e], path)

            grow(cell, d, [], [])
        return out


class LoopLine(Game):
    id = "loop-line"
    min_players = 2
    max_players = 2
    options_schema = {"turn": option(45, [30, 45, 60, 90])}

    def setup(self, now: float) -> None:
        self.track = Track()
        self.turn = self.rng.randrange(2)
        self.last: list[list[int]] = []
        self.winner: int | None = None
        self.reason = ""
        self.declared: dict | None = None
        self.event("start", f"{self.name(self.turn)} lays the first track.")
        self.set_timer(now, self.opts["turn"])

    def awaiting(self) -> list[int]:
        return [] if self.finished else [self.turn]

    def _end(self, winner: int, reason: str) -> None:
        self.winner = winner
        self.reason = reason
        self.event("end", reason)
        self.finish()

    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The line is finished.")
        if seat != self.turn:
            raise GameError("Not your turn.")
        kind = action.get("type")
        if kind == "lay":
            end = action.get("end")
            exits = action.get("exits")
            if end not in (0, 1) or not isinstance(exits, list):
                raise GameError("Pick an open end and lay some tiles.")
            trial = self.track.copy()
            cells = trial.lay(end, [str(e) for e in exits], seat)
            self.track = trial
            self.last = [list(c) for c in cells]
            n = len(cells)
            if trial.closed:
                self._end(seat, f"{self.name(seat)} lays the last {n} and closes the loop!")
                return
            self.event("lay", f"{self.name(seat)} lays {n} tile{'s' if n > 1 else ''}. {trial.supply} left.")
            self.turn = 1 - seat
            self.set_timer(now, self.opts["turn"])
        elif kind == "declare":
            k = self.track.tiles_to_close()
            self.declared = {"by": seat, "need": k, "supply": self.track.supply}
            if k is None or k > self.track.supply:
                why = "the ends can't meet" if k is None else f"it needs {k} tiles and only {self.track.supply} are left"
                self._end(seat, f"{self.name(seat)} declares the loop impossible, and it is: {why}.")
            else:
                self._end(1 - seat, f"{self.name(seat)} declares the loop impossible, but {k} tile{'s' if k > 1 else ''} could still close it.")
        else:
            raise GameError("Lay track or declare.")

    def timeout(self, now: float) -> None:
        if not self.finished:
            self.event("timeout", f"{self.name(self.turn)} ran out of time; a move is made for them.")
            self.act(self.turn, self._choose(self.turn), now)

    def results(self) -> list[dict]:
        return [
            {"seat": p, "rank": 1 if p == self.winner else 2, "score": int(p == self.winner), "won": p == self.winner, "label": ("closed the loop" if self.track.closed else "called it right" if self.declared and self.declared["by"] == p else "won the call") if p == self.winner else "lost"}
            for p in range(2)
        ]

    def view(self, seat: int | None) -> dict:
        t = self.track
        return {
            "size": SIZE,
            "tiles": [{"r": r, "c": c, "sides": v["sides"], "by": v["by"]} for (r, c), v in sorted(t.tiles.items())],
            "ends": [{"r": c[0], "c": c[1], "d": d} for c, d in t.ends],
            "supply": t.supply,
            "turn": self.turn,
            "last": self.last,
            "winner": self.winner,
            "reason": self.reason,
            "declared": self.declared,
            "time": self.opts["turn"],
            "need": t.tiles_to_close() if self.finished else None,
        }

    # ---- bot ----------------------------------------------------------------------------------
    def _choose(self, seat: int) -> dict:
        t = self.track
        if not t.closable():
            return {"type": "declare"}
        moves = t.moves()
        if not moves:
            return {"type": "declare"}
        safe, rest = [], []
        for end, exits in moves:
            t2 = t.copy()
            t2.lay(end, exits, seat)
            if t2.closed:
                return {"type": "lay", "end": end, "exits": exits}
            if not t2.closable():
                continue  # they'd declare and win
            if any(self._closes(t2, m) for m in t2.moves()):
                rest.append((end, exits))
                continue
            safe.append((end, exits, t2.tiles_to_close() or 0))
        if safe:
            # keep the loop reachable but out of their reach: prefer leaving four to six to go
            self.rng.shuffle(safe)
            end, exits, _ = min(safe, key=lambda m: abs(m[2] - 5) + self.rng.random())
            return {"type": "lay", "end": end, "exits": exits}
        end, exits = self.rng.choice(rest or moves)
        return {"type": "lay", "end": end, "exits": exits}

    @staticmethod
    def _closes(t: Track, move: tuple[int, list[str]]) -> bool:
        t2 = t.copy()
        try:
            t2.lay(move[0], move[1], 0)
        except GameError:
            return False
        return t2.closed

    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat != self.turn:
            return None
        return self._choose(seat)
