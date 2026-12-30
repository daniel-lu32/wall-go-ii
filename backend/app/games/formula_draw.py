"""Formula Draw: build a twenty-card deck, then open or pass blind.

Everyone starts with the same house deck of ten numbers and ten signs, and
a few coins to buy richer decks. Each player builds a deck of exactly twenty
cards, choosing which way up each card goes; every deck has its own back
pattern, and the pattern shows which way up a card sits. The deck is then
shuffled (up to two reshuffles allowed) and dealt face down one card at a
time: open it into the next of ten slots, or pass it unseen. When the ten
slots are full, cards that break the number-sign alternation are struck out,
a leading sign gets a 0 in front, a trailing sign is dropped, and the formula
is worked out with × and ÷ first. Biggest result wins.
"""

from __future__ import annotations

from fractions import Fraction

from .base import Game, GameError, need_int, option

SIGNS = ("+", "−", "×", "÷")
DECKS = [
    [str(i) for i in range(10)] + ["−"] * 3 + ["÷"] * 3 + ["+"] * 2 + ["×"] * 2,
    ["0", "0", "1", "1", "2", "2", "3", "3", "7", "8"] + ["−"] * 3 + ["÷"] * 3 + ["+"] * 2 + ["×"] * 2,
    ["4", "4", "4", "5", "5", "5", "6", "6", "6", "9"] + ["×"] * 3 + ["÷"] * 3 + ["+"] * 2 + ["−"] * 2,
    ["7", "7", "7", "8", "8", "8", "9", "9", "9", "10"] + ["+"] * 3 + ["×"] * 3 + ["−"] * 2 + ["÷"] * 2,
]
DECK_NAMES = ["House", "Bronze", "Silver", "Gold"]
PRICES = [0, 1, 2, 3]
PER_DECK = 20
DECK_SIZE = 20
SLOTS = 10
RESHUFFLES = 2
SIGN_RANK = {"×": 0, "+": 1, "−": 2, "÷": 3}


def face(card: int) -> str:
    return DECKS[card // PER_DECK][card % PER_DECK]


def is_num(t: str) -> bool:
    return t not in SIGNS


def formula(line: list[str]) -> list[str]:
    kept: list[str] = []
    for t in line:
        if kept and is_num(kept[-1]) == is_num(t):
            continue
        kept.append(t)
    if kept and not is_num(kept[0]):
        kept.insert(0, "0")
    if kept and not is_num(kept[-1]):
        kept.pop()
    return kept


def evaluate(tokens: list[str]) -> Fraction:
    """× and ÷ first. Dividing by zero wipes the formula out (worth 0)."""
    if not tokens:
        return Fraction(0)
    terms = [Fraction(int(tokens[0]))]
    ops: list[str] = []
    for i in range(1, len(tokens) - 1, 2):
        op, num = tokens[i], Fraction(int(tokens[i + 1]))
        if op == "×":
            terms[-1] *= num
        elif op == "÷":
            if num == 0:
                return Fraction(0)
            terms[-1] /= num
        else:
            ops.append(op)
            terms.append(num)
    total = terms[0]
    for op, t in zip(ops, terms[1:], strict=True):
        total = total + t if op == "+" else total - t
    return total


def fmt(v: Fraction) -> str:
    if v.denominator == 1:
        return str(v.numerator)
    return f"{float(v):.2f}"


class FormulaDraw(Game):
    id = "formula-draw"
    min_players = 2
    max_players = 10
    options_schema = {
        "budget": option(3, [2, 3, 4, 6]),
        "build": option(150, [90, 120, 150, 240]),
        "draw": option(120, [60, 90, 120, 180]),
    }

    def setup(self, now: float) -> None:
        self.phase = "build"
        self.coins = [self.opts["budget"]] * self.n
        self.owned: list[set[int]] = [{0} for _ in range(self.n)]
        self.sel: list[dict[int, int]] = [{i: 0 for i in range(PER_DECK)} for _ in range(self.n)]
        self.locked: set[int] = set()
        self.order: list[list[tuple[int, int]]] = [[] for _ in range(self.n)]
        self.pos = [0] * self.n
        self.line: list[list[str]] = [[] for _ in range(self.n)]
        self.passed = [0] * self.n
        self.reshuffles = [RESHUFFLES] * self.n
        self.started: set[int] = set()
        self.final: list[dict] | None = None
        self.event("build", "Build your deck: exactly twenty cards. Buy richer decks if you like.")
        self.set_timer(now, self.opts["build"])

    # ---- helpers ------------------------------------------------------------------------------
    def finished_line(self, p: int) -> bool:
        return len(self.line[p]) >= SLOTS

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "build":
            return [p for p in range(self.n) if p not in self.locked]
        return [p for p in range(self.n) if not self.finished_line(p)]

    def _auto_pick(self, p: int, keep: dict[int, int] | None = None) -> dict[int, int]:
        """Best twenty from owned decks: highest numbers, then × + − ÷. Numbers upright, signs flipped."""
        pool = [d * PER_DECK + i for d in sorted(self.owned[p]) for i in range(PER_DECK)]
        chosen = dict(keep or {})
        nums = sorted((c for c in pool if is_num(face(c)) and c not in chosen), key=lambda c: -int(face(c)))
        signs = sorted((c for c in pool if not is_num(face(c)) and c not in chosen), key=lambda c: SIGN_RANK[face(c)])
        want_nums = max(0, DECK_SIZE // 2 - sum(1 for c in chosen if is_num(face(c))))
        for c in nums[:want_nums]:
            if len(chosen) < DECK_SIZE:
                chosen[c] = 0
        for c in signs:
            if len(chosen) >= DECK_SIZE:
                break
            chosen[c] = 1
        for c in nums[want_nums:]:
            if len(chosen) >= DECK_SIZE:
                break
            chosen[c] = 0
        return chosen

    def _start_draw(self, now: float) -> None:
        for p in range(self.n):
            if len(self.sel[p]) != DECK_SIZE:
                self.sel[p] = self._auto_pick(p, self.sel[p])
            cards = list(self.sel[p].items())
            self.rng.shuffle(cards)
            self.order[p] = cards
        self.phase = "draw"
        self.event("draw", "Decks shuffled. Open or pass, one card at a time.")
        self.set_timer(now, self.opts["draw"])

    def _reveal(self) -> None:
        out = []
        for p in range(self.n):
            toks = formula(self.line[p])
            v = evaluate(toks)
            out.append({"tokens": toks, "value": fmt(v), "num": float(v), "exact": [v.numerator, v.denominator]})
        self.final = out
        best = max(range(self.n), key=lambda p: Fraction(*out[p]["exact"]))
        self.event("result", f"{self.name(best)} tops the table with {out[best]['value']}.")
        self.phase = "done"
        self.finish()

    def _maybe_end(self) -> None:
        if all(self.finished_line(p) for p in range(self.n)):
            self._reveal()

    # ---- actions ------------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The game is over.")
        kind = action.get("type")
        if self.phase == "build":
            if kind == "lock":
                if action.get("value", True):
                    if len(self.sel[seat]) != DECK_SIZE:
                        raise GameError(f"Your deck needs exactly {DECK_SIZE} cards.")
                    self.locked.add(seat)
                    if len(self.locked) == self.n:
                        self._start_draw(now)
                else:
                    self.locked.discard(seat)
                return
            if seat in self.locked:
                raise GameError("Unlock your deck to change it.")
            if kind == "buy":
                d = need_int(action, "deck", 1, len(DECKS) - 1)
                if d in self.owned[seat]:
                    raise GameError("You already own that deck.")
                if self.coins[seat] < PRICES[d]:
                    raise GameError("You can't afford that deck.")
                self.coins[seat] -= PRICES[d]
                self.owned[seat].add(d)
                self.event("buy", f"{self.name(seat)} buys the {DECK_NAMES[d]} deck.")
            elif kind == "set":
                c = need_int(action, "card", 0, len(DECKS) * PER_DECK - 1)
                state = need_int(action, "state", 0, 2)
                if c // PER_DECK not in self.owned[seat]:
                    raise GameError("You don't own that deck.")
                if state == 0:
                    self.sel[seat].pop(c, None)
                else:
                    if c not in self.sel[seat] and len(self.sel[seat]) >= DECK_SIZE:
                        raise GameError(f"Your deck is full ({DECK_SIZE}). Take a card out first.")
                    self.sel[seat][c] = state - 1
            elif kind == "auto":
                self.sel[seat] = self._auto_pick(seat)
            elif kind == "clear":
                self.sel[seat] = {}
            else:
                raise GameError("Buy decks, pick cards, then lock in.")
            return
        if self.phase != "draw":
            raise GameError("Not now.")
        if self.finished_line(seat):
            raise GameError("Your formula is complete.")
        if kind == "reshuffle":
            if seat in self.started or not self.reshuffles[seat]:
                raise GameError("No reshuffles left.")
            self.reshuffles[seat] -= 1
            self.rng.shuffle(self.order[seat])
            self.event("reshuffle", f"{self.name(seat)} asks for a reshuffle.")
            return
        if kind not in ("open", "pass"):
            raise GameError("Open or pass.")
        left_after = DECK_SIZE - self.pos[seat] - 1
        slots_left = SLOTS - len(self.line[seat])
        if kind == "pass" and left_after < slots_left:
            raise GameError("You must open: every remaining card is needed to fill the line.")
        card, _flip = self.order[seat][self.pos[seat]]
        self.pos[seat] += 1
        self.started.add(seat)
        if kind == "open":
            self.line[seat].append(face(card))
        else:
            self.passed[seat] += 1
        self._maybe_end()

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "build":
            self.locked = set(range(self.n))
            self._start_draw(now)
            return
        for p in range(self.n):
            while not self.finished_line(p):
                card, _ = self.order[p][self.pos[p]]
                self.pos[p] += 1
                self.line[p].append(face(card))
        self._reveal()

    # ---- outcome ------------------------------------------------------------------------------
    def results(self) -> list[dict]:
        final = self.final or [{"exact": [0, 1], "value": "0", "num": 0.0} for _ in range(self.n)]

        def key(p: int) -> tuple:
            return (-Fraction(*final[p]["exact"]), -self.coins[p])

        order = sorted(range(self.n), key=key)
        out, rank, prev = [], 0, None
        for pos, p in enumerate(order):
            if key(p) != prev:
                rank, prev = pos + 1, key(p)
            out.append({"seat": p, "rank": rank, "score": round(final[p]["num"], 2), "won": rank == 1, "label": f"= {final[p]['value']}"})
        return out

    def view(self, seat: int | None) -> dict:
        me = seat if seat is not None and 0 <= seat < self.n else None
        drawing = self.phase in ("draw", "done")
        mine: dict = {}
        if me is not None:
            mine = {
                "coins": self.coins[me],
                "owned": sorted(self.owned[me]),
                "sel": {str(c): o for c, o in self.sel[me].items()},
                "backs": [{"deck": c // PER_DECK, "flip": o} for c, o in self.order[me][self.pos[me] :]] if drawing and not self.finished_line(me) else [],
                "reshuffles": self.reshuffles[me],
                "started": me in self.started,
            }
        previews = []
        for p in range(self.n):
            toks = formula(self.line[p])
            previews.append({"tokens": toks, "value": fmt(evaluate(toks))})
        return {
            "phase": self.phase,
            "decks": DECKS,
            "deckNames": DECK_NAMES,
            "prices": PRICES,
            "budget": self.opts["budget"],
            "me": mine or None,
            "locked": sorted(self.locked),
            "bought": [sorted(o - {0}) for o in self.owned],
            "lines": self.line if drawing else [[] for _ in range(self.n)],
            "passed": self.passed,
            "left": [DECK_SIZE - x for x in self.pos] if drawing else [DECK_SIZE] * self.n,
            "previews": previews if drawing else [],
            "final": self.final,
            "times": {"build": self.opts["build"], "draw": self.opts["draw"]},
        }

    # ---- bots ---------------------------------------------------------------------------------
    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat not in self.awaiting():
            return None
        if self.phase == "build":
            for d in (3, 2):
                if d not in self.owned[seat] and self.coins[seat] >= PRICES[d]:
                    return {"type": "buy", "deck": d}
            auto = self._auto_pick(seat)
            if self.sel[seat] != auto:
                return {"type": "auto"}
            return {"type": "lock"}
        card, _flip = self.order[seat][self.pos[seat]]
        t = face(card)  # a bot reads its own marking: numbers upright, signs flipped
        line = self.line[seat]
        want_num = not line or not is_num(line[-1])
        good = is_num(t) == want_num  # only the type, which the bot's own marking shows
        left_after = DECK_SIZE - self.pos[seat] - 1
        if good or left_after < SLOTS - len(line):
            return {"type": "open"}
        return {"type": "pass"}
