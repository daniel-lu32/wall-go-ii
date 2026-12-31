"""Strange Sums: work out what the mystery sign does before anyone else.

Each round the sign ✦ hides a rule that turns two numbers into one (a ✦ b could
be a² + b², or b written after a, or something stranger), and a question is put
to the table: x ✦ y = ? Players take turns testing a pair of numbers of their
choice, and the result is shown to everyone. Anyone may answer at any moment:
right scores a point and ends the round; wrong costs a point and that player sits
out the rest of the round. Once per game each player may test in secret, and once
may answer double or nothing. If the tests run out, everyone gets a last call.
"""

from __future__ import annotations

from math import gcd
from typing import Callable

from .base import Game, GameError, need_int, option

LO, HI = 1, 20
MAX_ANSWER = 10**9
PAUSE = 6.0
LAST_CALL = 20


def _glue(*xs: int) -> int:
    return int("".join(str(abs(x)) for x in xs))


Rule = tuple[str, str, int, Callable[[int, int], int]]
RULES: list[Rule] = [
    ("plus-times", "a + b + a × b", 1, lambda a, b: a + b + a * b),
    ("twice-a", "2 × a + b", 1, lambda a, b: 2 * a + b),
    ("double-sum", "2 × (a + b)", 1, lambda a, b: 2 * (a + b)),
    ("square-plus", "a² + b", 1, lambda a, b: a * a + b),
    ("times-minus", "a × b − a − b", 1, lambda a, b: a * b - a - b),
    ("glue", "b written after a", 1, lambda a, b: _glue(a, b)),
    ("glue-back", "a written after b", 1, lambda a, b: _glue(b, a)),
    ("squares", "a² + b²", 2, lambda a, b: a * a + b * b),
    ("diff-squares", "a² − b²", 2, lambda a, b: a * a - b * b),
    ("sum-squared", "(a + b)²", 2, lambda a, b: (a + b) ** 2),
    ("sum-product", "a + b, then a × b, written together", 2, lambda a, b: _glue(a + b, a * b)),
    ("product-sum", "a × b, then a + b, written together", 2, lambda a, b: _glue(a * b, a + b)),
    ("gap-sum", "the gap between a and b, then a + b, written together", 2, lambda a, b: _glue(abs(a - b), a + b)),
    ("mirror", "a × b with its digits reversed", 2, lambda a, b: int(str(a * b)[::-1])),
    ("digit-sum", "the digit sum of a × b", 2, lambda a, b: sum(map(int, str(a * b)))),
    ("times-max", "a × b + the larger of the two", 2, lambda a, b: a * b + max(a, b)),
    ("lcm", "the smallest number both a and b divide into", 3, lambda a, b: a * b // gcd(a, b)),
    ("gcd-sum", "(a + b) × the biggest number dividing both", 3, lambda a, b: (a + b) * gcd(a, b)),
    ("last-digit", "the last digit of a to the power b", 3, lambda a, b: pow(a, b, 10)),
    ("square-glue", "a², then b², written together", 3, lambda a, b: _glue(a * a, b * b)),
    ("remainder", "the remainder when a is divided by b", 3, lambda a, b: a % b),
    ("run-sum", "every whole number from a to b, added up", 3, lambda a, b: (a + b) * (abs(a - b) + 1) // 2),
    ("big-square", "the larger number squared, minus the smaller", 3, lambda a, b: max(a, b) ** 2 - min(a, b)),
]
BY_KEY = {r[0]: r for r in RULES}


class StrangeSums(Game):
    id = "strange-sums"
    min_players = 2
    max_players = 8
    options_schema = {
        "rounds": option(6, [4, 6, 8]),
        "tests": option(10, [8, 10, 12]),
        "turn": option(30, [20, 30, 45, 60]),
    }

    def setup(self, now: float) -> None:
        picks = self.rng.sample(RULES, self.opts["rounds"])
        picks.sort(key=lambda r: (r[2], self.rng.random()))  # easier signs first
        self.plan = [r[0] for r in picks]
        self.scores = [0] * self.n
        self.secret_left = [True] * self.n
        self.double_left = [True] * self.n
        self.round = 0
        self.past: list[dict] = []
        self.event("open", f"{self.opts['rounds']} mystery signs to crack.")
        self._next_round(now)

    # ---- flow ---------------------------------------------------------------------------------
    def rule(self) -> Rule:
        return BY_KEY[self.plan[self.round - 1]]

    def calc(self, a: int, b: int) -> int:
        return self.rule()[3](a, b)

    def _next_round(self, now: float) -> None:
        if self.round >= self.opts["rounds"]:
            self.event("end", "Every sign has been cracked or abandoned.")
            self.finish()
            return
        self.round += 1
        while True:
            x, y = self.rng.randint(2, 15), self.rng.randint(2, 15)
            a, b = self.rng.randint(LO, 9), self.rng.randint(LO, 9)
            if x != y and (a, b) != (x, y):
                break
        self.target = (x, y)
        self.answer = self.calc(x, y)
        self.hints: list[dict] = [{"by": None, "a": a, "b": b, "value": self.calc(a, b), "secret": False}]
        self.tests = 0
        self.active = (self.round - 1) % self.n
        self.locked: set[int] = set()
        self.passed: set[int] = set()
        self.winner: int | None = None
        self.phase = "test"
        # how many clues each bot wants before trusting its deduction
        level = self.rule()[2]
        self.patience = [3 + level + self.rng.randint(0, 2) for _ in range(self.n)]
        self.event("round", f"Sign {self.round}: what is {x} ✦ {y}? To start you off, {a} ✦ {b} = {self.hints[0]['value']}.")
        self.set_timer(now, self.opts["turn"])

    def _advance_turn(self, now: float) -> None:
        if self.tests >= self.opts["tests"]:
            self._last_call(now)
            return
        for step in range(1, self.n + 1):
            p = (self.active + step) % self.n
            if p not in self.locked:
                self.active = p
                break
        self.set_timer(now, self.opts["turn"])

    def _last_call(self, now: float) -> None:
        self.phase = "last"
        self.passed = set()
        self.event("last", "No more tests. Last call: answer now or pass.")
        self.set_timer(now, LAST_CALL)
        if not self.awaiting():
            self._reveal(now)

    def _reveal(self, now: float) -> None:
        self.phase = "reveal"
        text = self.rule()[1]
        self.past.append(
            {
                "round": self.round,
                "rule": text,
                "target": list(self.target),
                "answer": self.answer,
                "winner": self.winner,
                "hints": [h for h in self.hints],
            }
        )
        if self.winner is None:
            self.event("reveal", f"Nobody cracked it: a ✦ b was {text}, so {self.target[0]} ✦ {self.target[1]} = {self.answer}.")
        else:
            self.event("reveal", f"The sign was {text}.")
        self.set_timer(now, PAUSE)

    # ---- contract -----------------------------------------------------------------------------
    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "test":
            # the tester, plus computer players who may want to answer
            out = [self.active]
            out += [p for p in range(self.n) if p != self.active and p not in self.locked and self.seats[p].bot]
            return out
        if self.phase == "last":
            return [p for p in range(self.n) if p not in self.locked and p not in self.passed]
        return []

    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The game is over.")
        kind = action.get("type")
        if kind == "test":
            if self.phase != "test":
                raise GameError("Testing is over for this sign.")
            if seat != self.active:
                raise GameError("It isn't your turn to test.")
            a, b = need_int(action, "a", LO, HI), need_int(action, "b", LO, HI)
            secret = bool(action.get("secret"))
            if secret and not self.secret_left[seat]:
                raise GameError("You've already used your secret test.")
            value = self.calc(a, b)
            self.hints.append({"by": seat, "a": a, "b": b, "value": value, "secret": secret})
            self.tests += 1
            if secret:
                self.secret_left[seat] = False
                self.event("test", f"{self.name(seat)} tests in secret.")
                self.event("secret", f"In secret: {a} ✦ {b} = {value}.", to=[seat])
            else:
                self.event("test", f"{self.name(seat)} tests {a} ✦ {b} = {value}.")
            self._advance_turn(now)
        elif kind == "answer":
            if self.phase not in ("test", "last"):
                raise GameError("Wait for the next sign.")
            if seat in self.locked:
                raise GameError("You're out of this round.")
            value = need_int(action, "value", -MAX_ANSWER, MAX_ANSWER)
            double = bool(action.get("double"))
            if double and not self.double_left[seat]:
                raise GameError("You've already played double or nothing.")
            if double:
                self.double_left[seat] = False
            stake = 2 if double else 1
            x, y = self.target
            if value == self.answer:
                self.scores[seat] += stake
                self.winner = seat
                self.event("right", f"{self.name(seat)} answers {x} ✦ {y} = {value}{' (double)' if double else ''}. Right! +{stake}.")
                self._reveal(now)
                return
            self.scores[seat] -= stake
            self.locked.add(seat)
            self.event("wrong", f"{self.name(seat)} answers {value}{' (double)' if double else ''}. Wrong: −{stake}, and out for this sign.")
            if len(self.locked) == self.n:
                self._reveal(now)
            elif self.phase == "test" and seat == self.active:
                self._advance_turn(now)
            elif self.phase == "last" and not self.awaiting():
                self._reveal(now)
        elif kind == "pass":
            if self.phase != "last":
                raise GameError("You can only pass at the last call.")
            self.passed.add(seat)
            if not self.awaiting():
                self._reveal(now)
        else:
            raise GameError("Test a pair of numbers, or answer.")

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "test":
            a, b = self.rng.randint(LO, 9), self.rng.randint(LO, 9)
            self.act(self.active, {"type": "test", "a": a, "b": b}, now)
        elif self.phase == "last":
            self._reveal(now)
        elif self.phase == "reveal":
            self._next_round(now)

    def results(self) -> list[dict]:
        out = []
        for p in range(self.n):
            rank = 1 + sum(1 for q in range(self.n) if self.scores[q] > self.scores[p])
            s = self.scores[p]
            out.append({"seat": p, "rank": rank, "score": s, "won": rank == 1, "label": f"{s} point{'s' if abs(s) != 1 else ''}"})
        return out

    def view(self, seat: int | None) -> dict:
        me = seat if seat is not None and 0 <= seat < self.n else None
        phase = "over" if self.finished else self.phase
        open_all = phase in ("reveal", "over")
        hints = []
        for h in self.hints:
            if h["secret"] and not open_all and h["by"] != me:
                hints.append({"by": h["by"], "a": None, "b": None, "value": None, "secret": True})
            else:
                hints.append(h)
        return {
            "phase": phase,
            "round": self.round,
            "rounds": self.opts["rounds"],
            "target": list(self.target),
            "hints": hints,
            "active": self.active if phase == "test" else None,
            "tests": self.tests,
            "maxTests": self.opts["tests"],
            "locked": sorted(self.locked),
            "passed": sorted(self.passed),
            "scores": self.scores,
            "secretLeft": self.secret_left,
            "doubleLeft": self.double_left,
            "rule": self.rule()[1] if open_all else None,
            "answer": self.answer if open_all else None,
            "winner": self.winner,
            "past": [{k: v for k, v in p.items() if k != "hints"} for p in self.past],
            "range": [LO, HI],
            "time": {"test": self.opts["turn"], "last": LAST_CALL, "reveal": PAUSE}.get(phase),
        }

    # ---- bots ---------------------------------------------------------------------------------
    def _clues(self, seat: int) -> list[dict]:
        return [h for h in self.hints if not h["secret"] or h["by"] == seat]

    def _candidates(self, seat: int) -> list[Rule]:
        clues = self._clues(seat)
        return [r for r in RULES if all(r[3](h["a"], h["b"]) == h["value"] for h in clues)]

    def _guess(self, seat: int) -> dict | None:
        """An answer this bot is willing to give now, or None."""
        cands = self._candidates(seat)
        if not cands:
            return None
        x, y = self.target
        answers: dict[int, int] = {}
        for r in cands:
            v = r[3](x, y)
            answers[v] = answers.get(v, 0) + 1
        best = max(answers, key=lambda v: answers[v])
        clues = len(self._clues(seat))
        sure = len(answers) == 1
        if self.phase == "last":
            if sure or (len(answers) == 2 and self.rng.random() < 0.5):
                return {"type": "answer", "value": best, "double": sure and self.double_left[seat] and self.rng.random() < 0.5}
            return {"type": "pass"}
        if sure and clues >= self.patience[seat] and self.rng.random() < 0.45:
            return {"type": "answer", "value": best, "double": self.double_left[seat] and self.rng.random() < 0.4}
        if len(answers) == 2 and clues >= self.patience[seat] + 2 and self.rng.random() < 0.1:
            return {"type": "answer", "value": best}
        return None

    def _probe(self, seat: int) -> dict:
        cands = self._candidates(seat) or list(RULES)
        best, spread = None, -1
        for _ in range(30):
            a, b = self.rng.randint(LO, 12), self.rng.randint(LO, 12)
            outs = len({r[3](a, b) for r in cands})
            if outs > spread:
                best, spread = (a, b), outs
        assert best is not None
        secret = self.secret_left[seat] and len(cands) <= 4 and self.rng.random() < 0.5
        return {"type": "test", "a": best[0], "b": best[1], "secret": secret}

    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat not in self.awaiting():
            return None
        if self.phase == "last":
            return self._guess(seat)
        answer = self._guess(seat)
        if answer is not None:
            return answer
        if seat == self.active:
            return self._probe(seat)
        return None
