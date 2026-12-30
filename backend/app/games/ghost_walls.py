"""Ghost Walls: race across a maze whose walls you can't see.

A seven-by-seven board hides 32 walls between its squares. Both players start
on the bottom corners and race to the opposite top corner. Each turn you take
up to three steps; walk into a hidden wall and the siren sounds, the wall
flashes for a moment, and you go back to your start. Once per game you may
take a double turn of up to six steps. Everyone sees every move, so watching
your opponent's mistakes (and remembering them) is half the game.
"""

from __future__ import annotations

import heapq

from .base import Game, GameError, option

SIZE = 7
WALLS = 32
STEPS = 3
DOUBLE = 6
MAX_TURNS = 80
BOT_RECALL = 0.75
DIRS = {"U": (-1, 0), "D": (1, 0), "L": (0, -1), "R": (0, 1)}

Cell = tuple[int, int]
Edge = tuple[Cell, Cell]


def edge(a: Cell, b: Cell) -> Edge:
    return (a, b) if a < b else (b, a)


def all_edges() -> list[Edge]:
    out = []
    for r in range(SIZE):
        for c in range(SIZE):
            if r + 1 < SIZE:
                out.append(((r, c), (r + 1, c)))
            if c + 1 < SIZE:
                out.append(((r, c), (r, c + 1)))
    return out


def neighbours(cell: Cell) -> list[Cell]:
    r, c = cell
    return [(r + dr, c + dc) for dr, dc in DIRS.values() if 0 <= r + dr < SIZE and 0 <= c + dc < SIZE]


def distance(start: Cell, goal: Cell, walls: set[Edge]) -> int | None:
    seen, frontier, d = {start}, [start], 0
    while frontier:
        if goal in frontier:
            return d
        nxt = []
        for cell in frontier:
            for n in neighbours(cell):
                if n not in seen and edge(cell, n) not in walls:
                    seen.add(n)
                    nxt.append(n)
        frontier, d = nxt, d + 1
    return None


class GhostWalls(Game):
    id = "ghost-walls"
    min_players = 2
    max_players = 2
    options_schema = {
        "turn": option(30, [20, 30, 45, 60]),
        "memory": option("vanish", ["vanish", "stay"]),
    }

    def setup(self, now: float) -> None:
        self.starts: list[Cell] = [(SIZE - 1, 0), (SIZE - 1, SIZE - 1)]
        self.goals: list[Cell] = [(0, SIZE - 1), (0, 0)]
        edges = all_edges()
        best, best_gap = None, 99
        for _ in range(3000):  # both players get an equally long shortest route
            walls = set(self.rng.sample(edges, WALLS))
            d0, d1 = distance(self.starts[0], self.goals[0], walls), distance(self.starts[1], self.goals[1], walls)
            if d0 is None or d1 is None or max(d0, d1) > 18:
                continue
            if abs(d0 - d1) < best_gap:
                best, best_gap = walls, abs(d0 - d1)
                if best_gap == 0:
                    break
        assert best is not None
        self.walls: set[Edge] = best
        self.pos: list[Cell] = list(self.starts)
        self.turn = self.rng.randrange(2)
        self.left = STEPS
        self.trail: list[Cell] = [self.pos[self.turn]]
        self.last_trail: dict | None = None
        self.doubled = [False, False]
        self.hits: list[dict] = []
        self.open_seen: set[Edge] = set()
        self.recall: list[set[Edge]] = [set(), set()]
        self.turns = 0
        self.winner: int | None = None
        self.reason = ""
        self.event("start", f"{self.name(self.turn)} goes first.")
        self.set_timer(now, self.opts["turn"])

    # ---- turn flow ----------------------------------------------------------------------------
    def awaiting(self) -> list[int]:
        return [] if self.finished else [self.turn]

    def _end_turn(self, now: float, hit: bool = False) -> None:
        self.last_trail = {"by": self.turn, "cells": [list(c) for c in self.trail], "hit": hit}
        self.turns += 1
        if self.turns >= MAX_TURNS:
            d = [distance(self.pos[p], self.goals[p], self.walls) or 0 for p in range(2)]
            if d[0] == d[1]:
                self._finish(None, f"Out of turns, both {d[0]} steps from home: a draw.")
            else:
                w = 0 if d[0] < d[1] else 1
                self._finish(w, f"Out of turns. {self.name(w)} was closer to the goal.")
            return
        self.turn = 1 - self.turn
        self.left = STEPS
        self.trail = [self.pos[self.turn]]
        self.set_timer(now, self.opts["turn"])

    def _finish(self, winner: int | None, reason: str) -> None:
        self.winner = winner
        self.reason = reason
        self.event("end", reason)
        self.finish()

    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The race is over.")
        if seat != self.turn:
            raise GameError("Not your turn.")
        kind = action.get("type")
        if kind == "double":
            if self.doubled[seat]:
                raise GameError("You've already used your double turn.")
            if len(self.trail) > 1:
                raise GameError("Use it before your first step.")
            self.doubled[seat] = True
            self.left = DOUBLE
            self.event("double", f"{self.name(seat)} takes a double turn: six steps.")
        elif kind == "step":
            d = DIRS.get(action.get("dir"))
            if d is None:
                raise GameError("Step up, down, left or right.")
            r, c = self.pos[seat]
            nxt = (r + d[0], c + d[1])
            if not (0 <= nxt[0] < SIZE and 0 <= nxt[1] < SIZE):
                raise GameError("That's the edge of the board.")
            e = edge(self.pos[seat], nxt)
            if e in self.walls:
                self.hits.append({"id": len(self.hits) + 1, "wall": [*e[0], *e[1]], "by": seat})
                for p in range(2):  # the walker remembers for sure; the watcher usually does
                    if p == seat or self.rng.random() < BOT_RECALL:
                        self.recall[p].add(e)
                self.trail.append(nxt)
                self.pos[seat] = self.starts[seat]
                self.event("siren", f"Siren! {self.name(seat)} walks into a wall and goes back to the start.")
                self._end_turn(now, hit=True)
                return
            self.open_seen.add(e)
            self.pos[seat] = nxt
            self.trail.append(nxt)
            self.left -= 1
            if nxt == self.goals[seat]:
                self.last_trail = {"by": seat, "cells": [list(c) for c in self.trail], "hit": False}
                self._finish(seat, f"{self.name(seat)} reaches the far corner!")
                return
            if self.left == 0:
                self._end_turn(now)
        elif kind == "end":
            self._end_turn(now)
        else:
            raise GameError("Step, double, or end your turn.")

    def timeout(self, now: float) -> None:
        if not self.finished:
            self._end_turn(now)

    # ---- outcome ------------------------------------------------------------------------------
    def results(self) -> list[dict]:
        out = []
        for p in range(2):
            hits = sum(1 for h in self.hits if h["by"] == p)
            if self.winner is None:
                out.append({"seat": p, "rank": 1, "score": 0, "won": False, "label": f"draw · {hits} sirens"})
            else:
                won = p == self.winner
                out.append({"seat": p, "rank": 1 if won else 2, "score": int(won), "won": won, "label": f"{'reached the goal' if won else 'lost the race'} · {hits} sirens"})
        return out

    def view(self, seat: int | None) -> dict:
        stay = self.opts["memory"] == "stay"
        return {
            "size": SIZE,
            "pos": [list(p) for p in self.pos],
            "starts": [list(p) for p in self.starts],
            "goals": [list(p) for p in self.goals],
            "turn": self.turn,
            "left": self.left,
            "doubled": self.doubled,
            "trail": [list(c) for c in self.trail],
            "lastTrail": self.last_trail,
            "lastHit": self.hits[-1] if self.hits else None,
            "known": [h["wall"] for h in self.hits] if stay else [],
            "sirens": [sum(1 for h in self.hits if h["by"] == p) for p in range(2)],
            "winner": self.winner,
            "reason": self.reason,
            "turns": self.turns,
            "maxTurns": MAX_TURNS,
            "time": self.opts["turn"],
            "memory": self.opts["memory"],
            "maze": [[*e[0], *e[1]] for e in sorted(self.walls)] if self.finished else None,
        }

    # ---- bots ---------------------------------------------------------------------------------
    def _plan(self, seat: int) -> list[Cell]:
        """Cheapest route home over walls this bot remembers, trusting squares it has seen walked."""
        start, goal = self.pos[seat], self.goals[seat]
        noise = {e: self.rng.random() * 0.2 for e in all_edges()}
        best = {start: 0.0}
        prev: dict[Cell, Cell] = {}
        heap = [(0.0, start)]
        while heap:
            d, cell = heapq.heappop(heap)
            if cell == goal:
                break
            if d > best.get(cell, 1e9):
                continue
            for n in neighbours(cell):
                e = edge(cell, n)
                if e in self.recall[seat]:
                    continue
                nd = d + (1.0 if e in self.open_seen else 1.3) + noise[e]
                if nd < best.get(n, 1e9):
                    best[n], prev[n] = nd, cell
                    heapq.heappush(heap, (nd, n))
        if goal not in prev:
            return []
        path, cell = [], goal
        while cell != start:
            path.append(cell)
            cell = prev[cell]
        return path[::-1]

    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat != self.turn:
            return None
        path = self._plan(seat)
        if not path:
            self.recall[seat] = set()  # memory got muddled; start afresh
            return {"type": "end"}
        if not self.doubled[seat] and len(self.trail) == 1:
            ahead = [edge(a, b) for a, b in zip([self.pos[seat], *path], path)][:DOUBLE]
            if all(e in self.open_seen for e in ahead) or (self.turns >= 8 and self.rng.random() < 0.3):
                return {"type": "double"}
        r, c = self.pos[seat]
        nr, nc = path[0]
        d = next(k for k, (dr, dc) in DIRS.items() if (r + dr, c + dc) == (nr, nc))
        return {"type": "step", "dir": d}
