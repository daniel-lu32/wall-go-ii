"""Snap Sums: memorise sixteen squares, then race to build the number.

A 4x4 grid hides ten digits and six operators. Everyone sees it for a few
seconds; then it turns face down. A target number is drawn. The first to buzz
names three squares in order (digit, operator, digit) that make the target.
The squares are flipped for all to see: right scores a point, wrong locks the
buzzer out and hands everyone else the chance. First to the goal wins.
"""

from __future__ import annotations

from collections import defaultdict
from fractions import Fraction

from .base import Game, GameError, option

LABELS = "ABCDEFGHIJKLMNOP"
SIZE = 16
OPS = {"+", "-", "×", "÷"}
HUNT = 30.0
STEAL = 20.0
ANSWER = 10.0
PAUSE = 3.0
TICK = 1.0
MAX_TARGETS = 30


def evaluate(a: str, op: str, b: str) -> Fraction | None:
    if not (a.isdigit() and b.isdigit()) or op not in OPS:
        return None
    x, y = int(a), int(b)
    if op == "+":
        return Fraction(x + y)
    if op == "-":
        return Fraction(x - y)
    if op == "×":
        return Fraction(x * y)
    return Fraction(x, y) if y else None


def solutions(cells: dict[int, str] | list[str]) -> dict[int, list[tuple[int, int, int]]]:
    """Every target (1-99) reachable from the known squares, with the triples that make it."""
    known = dict(enumerate(cells)) if isinstance(cells, list) else cells
    digits = [i for i, c in known.items() if c.isdigit()]
    ops = [i for i, c in known.items() if c in OPS]
    out: dict[int, list[tuple[int, int, int]]] = defaultdict(list)
    for a in digits:
        for b in ops:
            for c in digits:
                if c == a:
                    continue
                v = evaluate(known[a], known[b], known[c])
                if v is not None and v.denominator == 1 and 1 <= v <= 99:
                    out[int(v)].append((a, b, c))
    return out


class SnapSums(Game):
    id = "snap-sums"
    min_players = 2
    max_players = 6
    options_schema = {"memorize": option(10, [5, 10, 15, 20, 30]), "goal": option(7, [5, 7, 10])}

    def setup(self, now: float) -> None:
        cells = [str(self.rng.randint(1, 9)) for _ in range(10)] + ["+", "-", "×", "÷"] + [self.rng.choice("+-×") for _ in range(2)]
        self.rng.shuffle(cells)
        self.cells = cells
        self.all_solutions = solutions(cells)
        self.score = [0] * self.n
        self.used: list[int] = []
        self.target: int | None = None
        self.locked: set[int] = set()
        self.buzzer: int | None = None
        self.flipped: list[int] = []
        self.last: dict | None = None
        self.clock = now
        self.hunt_end = now
        self.memory = [self._remember(p) for p in range(self.n)]
        self.plans: dict[int, tuple[float, tuple[int, int, int]]] = {}
        self.phase = "memorize"
        self.event("open", f"Memorise the grid: {self.opts['memorize']} seconds.")
        self.set_timer(now, self.opts["memorize"])

    # ---- bot memory ---------------------------------------------------------------------------
    def _remember(self, p: int) -> dict[int, str]:
        keep = 0.55 + 0.2 * self.rng.random()
        mem = {}
        for i, c in enumerate(self.cells):
            if self.rng.random() < keep:
                if self.rng.random() < 0.08:  # misremembered
                    c = str(min(9, max(1, int(c) + self.rng.choice((-1, 1))))) if c.isdigit() else self.rng.choice(sorted(OPS - {c}))
                mem[i] = c
        return mem

    def _see(self, squares: list[int]) -> None:
        for p in range(self.n):
            for i in squares:
                if self.rng.random() < 0.9:
                    self.memory[p][i] = self.cells[i]

    def _plan(self) -> None:
        self.plans = {}
        for p in range(self.n):
            if p in self.locked:
                continue
            found = solutions(self.memory[p]).get(self.target)
            if found:
                think = self.rng.uniform(3.0, 9.0) * (1.4 if len(self.all_solutions[self.target]) == 1 else 1.0)
                self.plans[p] = (self.clock + think, self.rng.choice(found))

    # ---- flow ---------------------------------------------------------------------------------
    def _draw(self, now: float) -> None:
        options = sorted(v for v in self.all_solutions if v not in self.used)
        if not options or len(self.used) >= MAX_TARGETS:
            self._end()
            return
        self.target = self.rng.choice(options)
        self.used.append(self.target)
        self.locked = set()
        self.flipped = []
        self.event("target", f"Target {len(self.used)}: make {self.target}.")
        self._hunt(now, HUNT)

    def _hunt(self, now: float, length: float) -> None:
        self.phase = "hunt"
        self.buzzer = None
        self.clock = now
        self.hunt_end = now + length
        self._plan()
        self.set_timer(now, min(TICK, length))

    def _buzz(self, seat: int, now: float) -> None:
        self.phase = "answer"
        self.buzzer = seat
        self.event("buzz", f"{self.name(seat)} buzzes!")
        self.set_timer(now, ANSWER)

    def _answer(self, seat: int, squares: list[int] | None, now: float) -> None:
        expr = None
        right = False
        if squares:
            a, b, c = (self.cells[i] for i in squares)
            v = evaluate(a, b, c)
            right = v is not None and v == self.target
            expr = f"{a} {b} {c}"
            self.flipped = list(squares)
            self._see(squares)
        self.last = {"seat": seat, "squares": squares or [], "right": right, "expr": expr, "target": self.target}
        if right:
            self.score[seat] += 1
            self.event("right", f"{self.name(seat)}: {expr} = {self.target}. Point! ({self.score[seat]})")
        else:
            self.locked.add(seat)
            self.event("wrong", f"{self.name(seat)}: {expr + ' is not ' + str(self.target) if expr else 'no answer'}. Locked out.")
        self.phase = "result"
        self.buzzer = None
        self.set_timer(now, PAUSE)

    def _give_up(self, now: float) -> None:
        a, b, c = self.rng.choice(self.all_solutions[self.target])
        self.flipped = [a, b, c]
        self._see(self.flipped)
        self.last = {"seat": None, "squares": self.flipped, "right": False, "expr": f"{self.cells[a]} {self.cells[b]} {self.cells[c]}", "target": self.target}
        self.event("miss", f"Nobody got it: {self.last['expr']} = {self.target}.")
        self.locked = set(range(self.n))
        self.phase = "result"
        self.set_timer(now, PAUSE)

    def _after_result(self, now: float) -> None:
        if max(self.score) >= self.opts["goal"]:
            self._end()
            return
        if self.last and self.last["right"] or len(self.locked) >= self.n:
            self._draw(now)
        else:
            self.flipped = []
            self._hunt(now, STEAL)

    def _end(self) -> None:
        top = max(self.score)
        winners = [p for p in range(self.n) if self.score[p] == top]
        self.event("end", f"{' and '.join(self.name(p) for p in winners)} win{'s' if len(winners) == 1 else ''} with {top}.")
        self.finish()

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "hunt":
            return [p for p in range(self.n) if p not in self.locked]
        if self.phase == "answer":
            return [self.buzzer]
        return []

    # ---- actions ------------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The match is over.")
        kind = action.get("type")
        if kind == "buzz":
            if self.phase != "hunt":
                raise GameError("Too late: someone else buzzed.")
            if seat in self.locked:
                raise GameError("You're locked out of this one.")
            self._buzz(seat, now)
        elif kind == "answer":
            if self.phase != "answer" or seat != self.buzzer:
                raise GameError("You haven't buzzed.")
            squares = action.get("squares")
            if not isinstance(squares, list) or len(squares) != 3 or len(set(squares)) != 3 or not all(isinstance(i, int) and 0 <= i < SIZE for i in squares):
                raise GameError("Name three different squares.")
            self._answer(seat, squares, now)
        else:
            raise GameError("Buzz, then answer.")

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "memorize":
            self._draw(now)
        elif self.phase == "hunt":
            self.clock = now
            if now >= self.hunt_end - 1e-6:
                self._give_up(now)
            else:
                self.set_timer(now, min(TICK, self.hunt_end - now))
        elif self.phase == "answer":
            self._answer(self.buzzer, None, now)
        else:
            self._after_result(now)

    # ---- outcome ------------------------------------------------------------------------------
    def results(self) -> list[dict]:
        order = sorted(range(self.n), key=lambda p: -self.score[p])
        out, rank, prev = [], 0, None
        for pos, p in enumerate(order):
            if self.score[p] != prev:
                rank, prev = pos + 1, self.score[p]
            out.append({"seat": p, "rank": rank, "score": self.score[p], "won": rank == 1, "label": f"{self.score[p]} point{'s' if self.score[p] != 1 else ''}"})
        return out

    def view(self, seat: int | None) -> dict:
        show_all = self.phase == "memorize" or self.finished
        return {
            "phase": self.phase,
            "cells": [c if show_all or i in self.flipped else None for i, c in enumerate(self.cells)],
            "labels": LABELS,
            "flipped": self.flipped,
            "target": self.target,
            "count": len(self.used),
            "buzzer": self.buzzer,
            "locked": sorted(self.locked),
            "score": self.score,
            "goal": self.opts["goal"],
            "huntEnds": self.hunt_end if self.phase == "hunt" else None,
            "last": self.last,
            "memorize": self.opts["memorize"],
            "steal": len(self.locked) > 0 and self.phase == "hunt",
        }

    # ---- bots ---------------------------------------------------------------------------------
    def bot_action(self, seat: int) -> dict | None:
        if self.finished:
            return None
        if self.phase == "hunt" and seat not in self.locked:
            plan = self.plans.get(seat)
            if plan and self.clock >= plan[0]:
                return {"type": "buzz"}
            return None
        if self.phase == "answer" and seat == self.buzzer:
            plan = self.plans.get(seat)
            if plan:
                return {"type": "answer", "squares": list(plan[1])}
            return {"type": "answer", "squares": self.rng.sample(range(SIZE), 3)}
        return None
