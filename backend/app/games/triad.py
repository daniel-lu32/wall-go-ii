"""Triad: find sets of three on a nine-tile board, then call it empty.

Each tile has a shape, a shape colour and a background (three options each).
Three tiles form a triad when, for every one of those features, they are all
the same or all different. Players take turns: name a new triad (+1), declare
that none are left (+3 if right, and the board is replaced), or pass. A wrong
call costs a point. Several rounds; the most points wins.
"""

from __future__ import annotations

import itertools

from .base import Game, GameError, option, standard_results

TILES = [(s, c, b) for s in range(3) for c in range(3) for b in range(3)]


def is_triad(a: tuple, b: tuple, c: tuple) -> bool:
    return all((x + y + z) % 3 == 0 for x, y, z in zip(a, b, c))


def all_triads(board: list[tuple]) -> set[tuple[int, int, int]]:
    return {t for t in itertools.combinations(range(len(board)), 3) if is_triad(*(board[i] for i in t))}


class Triad(Game):
    id = "triad"
    min_players = 2
    max_players = 6
    options_schema = {
        "rounds": option(10, [3, 5, 7, 10]),
        "turn": option(15, [10, 15, 20, 30, 45]),
    }

    def setup(self, now: float) -> None:
        self.scores = [0] * self.n
        self.round = 0
        self.first = self.rng.randrange(self.n)
        self._new_round(now)

    def _new_round(self, now: float) -> None:
        if self.round >= self.opts["rounds"]:
            self.finish()
            return
        self.round += 1
        while True:
            self.board = self.rng.sample(TILES, 9)
            self.solutions = all_triads(self.board)
            if self.solutions:  # every board has at least one triad
                break
        self.found: list[dict] = []
        self.turn = (self.first + self.round - 1) % self.n
        self.idle = 0  # consecutive passes
        self.event("round", f"Round {self.round}: a new board.")
        self.set_timer(now, self.opts["turn"])

    def awaiting(self) -> list[int]:
        return [] if self.finished else [self.turn]

    def _next(self, now: float) -> None:
        self.turn = (self.turn + 1) % self.n
        self.set_timer(now, self.opts["turn"])

    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished or seat != self.turn:
            raise GameError("It is not your turn.")
        kind = action.get("type")
        if kind == "call":
            tiles = action.get("tiles")
            if not isinstance(tiles, list) or len(tiles) != 3 or len(set(tiles)) != 3:
                raise GameError("Choose three different tiles.")
            if not all(isinstance(t, int) and not isinstance(t, bool) and 0 <= t < 9 for t in tiles):
                raise GameError("Choose tiles on the board.")
            key = tuple(sorted(tiles))
            label = "-".join(str(t + 1) for t in key)
            already = any(tuple(f["tiles"]) == key for f in self.found)
            self.idle = 0
            if key in self.solutions and not already:
                self.scores[seat] += 1
                self.found.append({"tiles": list(key), "by": seat})
                self.event("triad", f"{self.name(seat)} finds {label}. +1", seat=seat, tiles=list(key), ok=True)
            else:
                self.scores[seat] -= 1
                why = "already found" if already else "not a triad"
                self.event("miss", f"{self.name(seat)} calls {label}: {why}. −1", seat=seat, tiles=list(key), ok=False)
            self._next(now)
        elif kind == "none":
            self.idle = 0
            if len(self.found) == len(self.solutions):
                self.scores[seat] += 3
                self.event("clear", f"{self.name(seat)} calls the board empty, correctly. +3", seat=seat, ok=True)
                self._new_round(now)
            else:
                self.scores[seat] -= 1
                self.event("clearmiss", f"{self.name(seat)} calls the board empty, but a triad remains. −1", seat=seat, ok=False)
                self._next(now)
        elif kind == "pass":
            self.idle += 1
            if self.idle >= 3 * self.n:
                missed = len(self.solutions) - len(self.found)
                self.event("stall", f"Nobody calls for three turns each. {missed} triad{'s' if missed != 1 else ''} went unfound.")
                self._reveal_and_next(now)
            else:
                self._next(now)
        else:
            raise GameError("Call a triad, call the board empty, or pass.")

    def _reveal_and_next(self, now: float) -> None:
        self._new_round(now)

    def timeout(self, now: float) -> None:
        if not self.finished:
            self.act(self.turn, {"type": "pass"}, now)

    def view(self, seat: int | None) -> dict:
        return {
            "round": self.round,
            "rounds": self.opts["rounds"],
            "board": [list(t) for t in self.board],
            "found": self.found,
            "scores": list(self.scores),
            "turn": None if self.finished else self.turn,
            "idle": self.idle,
            "idleLimit": 3 * self.n,
            # how many triads the board had is only told once the game is over
            "total": len(self.solutions) if self.finished else None,
        }

    def results(self) -> list[dict]:
        return standard_results(self.scores)

    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat != self.turn:
            return None
        found = {tuple(f["tiles"]) for f in self.found}
        left = sorted(self.solutions - found)
        roll = self.rng.random()
        if left:
            if roll < 0.55:
                return {"type": "call", "tiles": list(self.rng.choice(left))}
            if roll < 0.6:  # a near miss
                return {"type": "call", "tiles": self.rng.sample(range(9), 3)}
            return {"type": "pass"}
        if roll < 0.65:
            return {"type": "none"}
        return {"type": "pass"}
