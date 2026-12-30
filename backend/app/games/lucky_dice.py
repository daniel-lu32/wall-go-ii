"""Lucky Dice: rebuild your dice, call two totals, roll ten times.

Everyone takes a pouch: a standard die plus either an odd die (1-11) or an
even die (2-12). One extra die each can be rented from a shared, limited
stock, for a deposit that's lost unless you win. The dice come apart: from all the faces
you hold, assemble two six-sided dice however you like, then name two target
totals. Each of your ten rolls that lands on a target scores a point. Most
hits wins.
"""

from __future__ import annotations

from .base import Game, GameError, need_int, option

STANDARD = [1, 2, 3, 4, 5, 6]
ODD = [1, 3, 5, 7, 9, 11]
EVEN = [2, 4, 6, 8, 10, 12]
RENTALS = {"low": [3, 3, 4, 4, 5, 5], "high": [4, 4, 5, 5, 6, 6]}
ROLLS = 10
MAX_RENT = 1
DEPOSIT = 2
ROLL_SECONDS = 60


def distribution(d1: list[int], d2: list[int]) -> dict[int, int]:
    out: dict[int, int] = {}
    for a in d1:
        for b in d2:
            out[a + b] = out.get(a + b, 0) + 1
    return out


def best_targets(d1: list[int], d2: list[int]) -> tuple[list[int], int]:
    counts = [0] * 25
    for a in d1:
        for b in d2:
            counts[a + b] += 1
    first = max(range(25), key=lambda t: counts[t])
    second = max((t for t in range(2, 25) if t != first), key=lambda t: counts[t])
    return sorted([first, second]), counts[first] + counts[second]


class LuckyDice(Game):
    id = "lucky-dice"
    min_players = 2
    max_players = 12
    options_schema = {
        "build": option(150, [90, 120, 150, 240]),
    }

    def setup(self, now: float) -> None:
        size = self.n // 2 + 1
        stock = ["low", "high"] * ((size + 1) // 2)
        self.rng.shuffle(stock)
        self.stock = stock[:size]
        self.pouch: list[str | None] = [None] * self.n
        self.rented: list[list[str]] = [[] for _ in range(self.n)]
        self.dice: list[list[list[int]] | None] = [None] * self.n  # two lists of face indices
        self.targets: list[list[int] | None] = [None] * self.n
        self.locked: set[int] = set()
        self.rolls: list[list[dict]] = [[] for _ in range(self.n)]
        self._plans: dict[int, tuple] = {}
        self.phase = "build"
        self.event("build", "Choose a pouch, rent dice if you dare, rebuild your dice, and call two totals.")
        self.set_timer(now, self.opts["build"])

    # ---- helpers ------------------------------------------------------------------------------
    def pool(self, p: int) -> list[dict]:
        """Every face this player holds, with where it came from."""
        out = [{"v": v, "src": "standard"} for v in STANDARD]
        if self.pouch[p]:
            out += [{"v": v, "src": self.pouch[p]} for v in (ODD if self.pouch[p] == "odd" else EVEN)]
        for kind in self.rented[p]:
            out += [{"v": v, "src": kind} for v in RENTALS[kind]]
        return out

    def faces(self, p: int) -> tuple[list[int], list[int]] | None:
        if self.dice[p] is None:
            return None
        pool = self.pool(p)
        return [pool[i]["v"] for i in self.dice[p][0]], [pool[i]["v"] for i in self.dice[p][1]]

    def chance(self, p: int) -> int:
        f = self.faces(p)
        if f is None or self.targets[p] is None:
            return 0
        dist = distribution(*f)
        return sum(dist.get(t, 0) for t in self.targets[p])

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "build":
            return [p for p in range(self.n) if p not in self.locked]
        return [p for p in range(self.n) if len(self.rolls[p]) < ROLLS]

    def _optimise(self, p: int, restarts: int = 3) -> tuple[list[list[int]], list[int]]:
        """Hill-climb a split of this player's faces into two dice, with the best two targets."""
        pool = self.pool(p)
        idx = list(range(len(pool)))
        best_split, best_targets_, best_score = None, None, -1
        for _ in range(restarts):
            self.rng.shuffle(idx)
            d1, d2, spare = idx[:6], idx[6:12], idx[12:]
            vals = lambda ids: [pool[i]["v"] for i in ids]  # noqa: E731
            targets, score = best_targets(vals(d1), vals(d2))
            improved = True
            while improved:
                improved = False
                groups = [d1, d2, spare]
                for ga in range(3):
                    for gb in range(ga + 1, 3):
                        if ga == 1 and gb == 2 and not spare:
                            continue
                        for ia in range(len(groups[ga])):
                            for ib in range(len(groups[gb])):
                                groups[ga][ia], groups[gb][ib] = groups[gb][ib], groups[ga][ia]
                                t, s = best_targets(vals(d1), vals(d2))
                                if s > score:
                                    score, targets, improved = s, t, True
                                else:
                                    groups[ga][ia], groups[gb][ib] = groups[gb][ib], groups[ga][ia]
            if score > best_score:
                best_split, best_targets_, best_score = [sorted(d1), sorted(d2)], targets, score
        return best_split, best_targets_

    def _start_rolls(self, now: float) -> None:
        for p in range(self.n):
            if self.pouch[p] is None:
                self.pouch[p] = self.rng.choice(["odd", "even"])
            if self.dice[p] is None or self.targets[p] is None:
                split, targets = self._optimise(p) if self.dice[p] is None else (self.dice[p], best_targets(*self.faces(p))[0])
                self.dice[p] = split
                if self.targets[p] is None:
                    self.targets[p] = targets
        self.phase = "roll"
        self.event("roll", "Dice in hand. Ten rolls each.")
        self.set_timer(now, ROLL_SECONDS)

    def _roll(self, p: int) -> None:
        a, b = self.faces(p)
        x, y = self.rng.choice(a), self.rng.choice(b)
        hit = x + y in self.targets[p]
        self.rolls[p].append({"a": x, "b": y, "total": x + y, "hit": hit})

    def _maybe_end(self) -> None:
        if all(len(r) >= ROLLS for r in self.rolls):
            top = max(self.hits(p) for p in range(self.n))
            winners = [p for p in range(self.n) if self.hits(p) == top]
            self.event("end", f"{' & '.join(self.name(p) for p in winners)} hit {top} of {ROLLS}.")
            self.phase = "done"
            self.finish()

    def hits(self, p: int) -> int:
        return sum(1 for r in self.rolls[p] if r["hit"])

    # ---- actions ------------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The game is over.")
        kind = action.get("type")
        if self.phase == "build":
            if kind == "lock":
                if action.get("value", True):
                    if self.pouch[seat] is None or self.dice[seat] is None:
                        raise GameError("Take a pouch first.")
                    if self.targets[seat] is None:
                        self.targets[seat] = best_targets(*self.faces(seat))[0]
                    self.locked.add(seat)
                    if len(self.locked) == self.n:
                        self._start_rolls(now)
                else:
                    self.locked.discard(seat)
                return
            if seat in self.locked:
                raise GameError("Unlock to change your dice.")
            if kind == "pouch":
                choice = action.get("pouch")
                if choice not in ("odd", "even"):
                    raise GameError("Odd or even?")
                if self.pouch[seat] is not None:
                    raise GameError("You've already taken a pouch.")
                self.pouch[seat] = choice
                self.dice[seat] = [list(range(6)), list(range(6, 12))]
            elif kind == "rent":
                if self.pouch[seat] is None:
                    raise GameError("Take a pouch first.")
                if len(self.rented[seat]) >= MAX_RENT:
                    raise GameError("One rental each.")
                if not self.stock:
                    raise GameError("The rental stock is empty.")
                kind_ = self.stock.pop()
                self.rented[seat].append(kind_)
                self.event("rent", f"{self.name(seat)} rents a die. {len(self.stock)} left in stock.")
                self.event("rented", f"You drew a {kind_} die: {', '.join(map(str, RENTALS[kind_]))}.", to=[seat])
            elif kind == "build":
                if self.pouch[seat] is None:
                    raise GameError("Take a pouch first.")
                size = len(self.pool(seat))
                d1, d2 = action.get("d1"), action.get("d2")
                if not (isinstance(d1, list) and isinstance(d2, list)) or len(d1) != 6 or len(d2) != 6:
                    raise GameError("Each die needs exactly six faces.")
                ids = [*d1, *d2]
                if any(not isinstance(i, int) or isinstance(i, bool) or not 0 <= i < size for i in ids) or len(set(ids)) != 12:
                    raise GameError("Use each face once.")
                self.dice[seat] = [sorted(d1), sorted(d2)]
            elif kind == "targets":
                t = action.get("targets")
                if not isinstance(t, list) or len(t) != 2 or len(set(t)) != 2:
                    raise GameError("Name two different totals.")
                if any(not isinstance(x, int) or isinstance(x, bool) or not 2 <= x <= 24 for x in t):
                    raise GameError("Totals run from 2 to 24.")
                self.targets[seat] = sorted(t)
            else:
                raise GameError("Build your dice.")
            return
        if self.phase != "roll" or kind != "roll":
            raise GameError("Roll!")
        if len(self.rolls[seat]) >= ROLLS:
            raise GameError("You've rolled ten times.")
        count = 1 if not action.get("all") else ROLLS - len(self.rolls[seat])
        for _ in range(count):
            self._roll(seat)
        self._maybe_end()

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "build":
            self.locked = set(range(self.n))
            self._start_rolls(now)
            return
        for p in range(self.n):
            while len(self.rolls[p]) < ROLLS:
                self._roll(p)
        self._maybe_end()

    # ---- outcome ------------------------------------------------------------------------------
    def results(self) -> list[dict]:
        hits = [self.hits(p) for p in range(self.n)]
        top = max(hits)
        score = [h if h == top else h - DEPOSIT * len(self.rented[p]) for p, h in enumerate(hits)]
        order = sorted(range(self.n), key=lambda p: (hits[p] != top, -score[p]))
        out, rank, prev = [], 0, None
        for pos, p in enumerate(order):
            key = (hits[p] != top, -score[p])
            if key != prev:
                rank, prev = pos + 1, key
            label = f"{hits[p]}/{ROLLS} hits" + (f" · −{DEPOSIT} deposit" if hits[p] != top and self.rented[p] else "")
            out.append({"seat": p, "rank": rank, "score": score[p], "won": hits[p] == top, "label": label})
        return out

    def view(self, seat: int | None) -> dict:
        me = seat if seat is not None and 0 <= seat < self.n else None
        reveal = self.phase != "build"
        mine = None
        if me is not None:
            mine = {
                "pool": self.pool(me),
                "dice": self.dice[me],
                "targets": self.targets[me],
                "chance": self.chance(me),
            }
        return {
            "phase": self.phase,
            "stock": len(self.stock),
            "maxRent": MAX_RENT,
            "deposit": DEPOSIT,
            "pouches": self.pouch,
            "rentals": [len(r) for r in self.rented],
            "locked": sorted(self.locked),
            "me": mine,
            "faces": [self.faces(p) for p in range(self.n)] if reveal else None,
            "allTargets": self.targets if reveal else None,
            "rolls": self.rolls,
            "hits": [self.hits(p) for p in range(self.n)],
            "rollsEach": ROLLS,
            "times": {"build": self.opts["build"], "roll": ROLL_SECONDS},
        }

    # ---- bots ---------------------------------------------------------------------------------
    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat not in self.awaiting():
            return None
        if self.phase == "roll":
            return {"type": "roll"}
        if self.pouch[seat] is None:
            return {"type": "pouch", "pouch": self.rng.choice(["odd", "even"])}
        if not self.rented[seat] and self.stock and self.rng.random() < 0.4:
            return {"type": "rent"}
        key = (self.pouch[seat], tuple(self.rented[seat]))
        if self._plans.get(seat, (None,))[0] != key:
            if self.rng.random() < 0.5:  # a casual bot keeps its dice as dealt and just picks totals
                dice = [list(range(6)), list(range(6, 12))]
                vals = self.pool(seat)
                plan = (dice, best_targets([vals[i]["v"] for i in dice[0]], [vals[i]["v"] for i in dice[1]])[0])
            else:
                plan = self._optimise(seat, restarts=1)
            self._plans[seat] = (key, plan)
        split, targets = self._plans[seat][1]
        if self.dice[seat] != split:
            return {"type": "build", "d1": split[0], "d2": split[1]}
        if self.targets[seat] != targets:
            return {"type": "targets", "targets": targets}
        return {"type": "lock"}
