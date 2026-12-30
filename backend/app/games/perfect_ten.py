"""Perfect Ten: buy numbers and signs at auction to write an equation equal to 10.

Every player holds cubes numbered 1 to 10, each usable once, as bids. Lots of
number and sign tiles come up in a published order (one is a mystery until
offered). Bid by playing a cube higher than the current bid; matching the top
bid voids the lot; every cube played on a lot is spent either way. Tiles you
win are added to the end of your expression, which must alternate number,
sign, number... The first player whose expression equals exactly 10 wins; if
nobody does, the closest complete expression wins.
"""

from __future__ import annotations

from fractions import Fraction

from .base import Game, GameError, need_int, option

LOTS: list[list[str]] = [
    ["1"], ["2"], ["3"], ["4"], ["5"], ["6"], ["+"], ["×"], ["−"], ["÷"], ["6"], ["7"],
    ["11"],  # the mystery lot
    ["1", "×"], ["2", "×"], ["3", "+"], ["4", "+"], ["8", "÷"], ["9", "÷"], ["10", "÷"],
    ["6", "−"], ["7", "−"], ["+"], ["10"],
]
MYSTERY = 12
SIGNS = {"+", "−", "×", "÷"}


def evaluate(tokens: list[str]) -> Fraction | None:
    """Value of a complete expression (number, sign, number, ...), with × and ÷ first."""
    if not tokens or len(tokens) % 2 == 0 or tokens[-1] in SIGNS:
        return None
    terms: list[Fraction] = [Fraction(int(tokens[0]))]
    ops: list[str] = []
    for i in range(1, len(tokens), 2):
        op, num = tokens[i], Fraction(int(tokens[i + 1]))
        if op == "×":
            terms[-1] *= num
        elif op == "÷":
            terms[-1] /= num
        else:
            ops.append(op)
            terms.append(num)
    total = terms[0]
    for op, t in zip(ops, terms[1:]):
        total = total + t if op == "+" else total - t
    return total


def fits(expr: list[str], lot: list[str]) -> bool:
    """Tiles must alternate: a number first, then sign, number, sign..."""
    want_number = len(expr) % 2 == 0
    for t in lot:
        is_num = t not in SIGNS
        if is_num != want_number:
            return False
        want_number = not want_number
    return True


def fmt(v: Fraction | None) -> str:
    if v is None:
        return "—"
    return str(v.numerator) if v.denominator == 1 else f"{v.numerator}/{v.denominator}"


class PerfectTen(Game):
    id = "perfect-ten"
    min_players = 2
    max_players = 8
    options_schema = {
        "window": option(10, [6, 8, 10, 15, 20]),  # seconds to beat or match a bid
    }

    def setup(self, now: float) -> None:
        self.cubes = [list(range(1, 11)) for _ in range(self.n)]
        self.expr: list[list[str]] = [[] for _ in range(self.n)]
        self.lot_no = -1
        self.sales: list[dict] = []
        self.winner: int | None = None
        self._next_lot(now)

    # ---- auction --------------------------------------------------------------------
    def _next_lot(self, now: float) -> None:
        self.lot_no += 1
        if self.lot_no >= len(LOTS):
            self.event("end", "The last lot is gone. Nobody made exactly ten; the closest wins.")
            self.finish()
            return
        self.bids: list[dict] = []  # {"seat", "cube"} in order
        self.passed: set[int] = set()
        lot = LOTS[self.lot_no]
        if self.lot_no == MYSTERY:
            self.event("mystery", f"The mystery lot is revealed: {' '.join(lot)}.")
        self.set_timer(now, self.opts["window"] + 4)

    def high(self) -> int:
        return max((b["cube"] for b in self.bids), default=0)

    def leader(self) -> int | None:
        return self.bids[-1]["seat"] if self.bids else None

    def can_bid(self, seat: int) -> bool:
        if self.finished or seat == self.leader() or seat in self.passed:
            return False
        if not fits(self.expr[seat], LOTS[self.lot_no]):
            return False
        return any(c >= self.high() for c in self.cubes[seat])

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        return [i for i in range(self.n) if self.can_bid(i)]

    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The auction is over.")
        kind = action.get("type")
        if kind == "pass":
            self.passed.add(seat)
            if not self.awaiting():
                self._close(now)
            return
        if kind != "bid":
            raise GameError("Bid a cube or pass.")
        cube = need_int(action, "cube", 1, 10)
        if not fits(self.expr[seat], LOTS[self.lot_no]):
            raise GameError("That lot doesn't fit your expression: numbers and signs must alternate.")
        if seat == self.leader():
            raise GameError("You already hold the top bid.")
        if cube not in self.cubes[seat]:
            raise GameError("You've already spent that cube.")
        if cube < self.high():
            raise GameError(f"Bid at least {self.high()} (equal voids the lot).")
        self.cubes[seat].remove(cube)
        self.bids.append({"seat": seat, "cube": cube})
        self.passed = set()  # a new bid reopens the lot to everyone
        if cube == self.high() and len(self.bids) > 1 and self.bids[-2]["cube"] == cube:
            self.event("void", f"{self.name(seat)} matches with a {cube}. The lot is void.", lot=self.lot_no)
            self.sales.append({"lot": self.lot_no, "winner": None, "bids": self.bids, "void": True})
            self._next_lot(now)
            return
        self.event("bid", f"{self.name(seat)} bids {cube}.", seat=seat, cube=cube)
        if not self.awaiting():
            self._close(now)
            return
        self.set_timer(now, self.opts["window"])

    def _close(self, now: float) -> None:
        lot = LOTS[self.lot_no]
        w = self.leader()
        if w is None:
            self.event("unsold", f"No bids: {' '.join(lot)} goes unsold.")
            self.sales.append({"lot": self.lot_no, "winner": None, "bids": [], "void": False})
            self._next_lot(now)
            return
        self.expr[w].extend(lot)
        self.sales.append({"lot": self.lot_no, "winner": w, "bids": self.bids, "void": False})
        value = evaluate(self.expr[w])
        self.event("sold", f"{self.name(w)} wins {' '.join(lot)} with a {self.high()}.", seat=w)
        if value == 10:
            self.winner = w
            self.event("ten", f"{self.name(w)} completes {' '.join(self.expr[w])} = 10!")
            self.finish()
            return
        self._next_lot(now)

    def timeout(self, now: float) -> None:
        if not self.finished:
            self._close(now)

    # ---- scoring ----------------------------------------------------------------------
    def distance(self, seat: int) -> Fraction | None:
        v = evaluate(self.expr[seat])
        return None if v is None else abs(v - 10)

    def results(self) -> list[dict]:
        def key(i: int) -> tuple:
            if self.winner == i:
                return (0, Fraction(0))
            d = self.distance(i)
            return (1, d) if d is not None else (2, Fraction(0))

        order = sorted(range(self.n), key=key)
        out, rank, prev = [], 0, None
        for pos, i in enumerate(order):
            k = key(i)
            if k != prev:
                rank, prev = pos + 1, k
            v = evaluate(self.expr[i])
            out.append({"seat": i, "rank": rank, "score": float(v) if v is not None else 0, "won": rank == 1, "label": f"{' '.join(self.expr[i]) or 'nothing'} = {fmt(v)}"})
        return out

    def view(self, seat: int | None) -> dict:
        done = self.finished
        lots = [lot if (i != MYSTERY or i <= self.lot_no or done) else ["?"] for i, lot in enumerate(LOTS)]
        return {
            "lots": lots,
            "lot": self.lot_no if not done else None,
            "bids": self.bids if not done else [],
            "high": self.high() if not done else 0,
            "leader": self.leader() if not done else None,
            "exprs": self.expr,
            "values": [fmt(evaluate(e)) for e in self.expr],
            "cubes": [len(c) for c in self.cubes],
            "myCubes": self.cubes[seat] if seat is not None else None,
            "canBid": self.can_bid(seat) if seat is not None else False,
            "fits": fits(self.expr[seat], LOTS[self.lot_no]) if seat is not None and not done else False,
            "sales": self.sales[-30:],
            "winner": self.winner,
            "window": self.opts["window"],
        }

    # ---- bot --------------------------------------------------------------------------
    def _worth(self, seat: int, lot: list[str]) -> float:
        """How much this lot helps (0..1)."""
        expr = self.expr[seat] + lot
        v = evaluate(expr)
        if v == 10:
            return 1.0
        before = self.distance(seat)
        if v is None:  # ends with a sign: judge by the best single number that could follow
            best = min((abs(evaluate(expr + [str(k)]) - 10) for k in range(1, 11)), default=Fraction(99))
            return 0.6 if best == 0 else 0.35 if best <= 2 else 0.15
        after = abs(v - 10)
        if before is None:
            return 0.5 if after <= 4 else 0.2
        return 0.6 if after < before else 0.05

    def bot_action(self, seat: int) -> dict | None:
        if not self.can_bid(seat):
            return None
        worth = self._worth(seat, LOTS[self.lot_no])
        need = self.high() if self.bids else 1
        options = sorted(c for c in self.cubes[seat] if c >= need)
        if not options:
            return {"type": "pass"}
        limit = 2 + worth * 9
        if self.rng.random() < worth and options[0] <= limit:
            # beat by the smallest cube that wins, rarely match to spoil
            above = [c for c in options if c > self.high()]
            if above and above[0] <= limit:
                return {"type": "bid", "cube": above[0]}
            if self.bids and self.high() in options and self.rng.random() < 0.3:
                return {"type": "bid", "cube": self.high()}
        return {"type": "pass"}
