"""Market Day: price your two fruits, and only the cheapest stall sells.

Everyone runs a stall selling two kinds of fruit, and several stalls sell
each kind. Each round you secretly price both of yours from $1 to $5. For each
fruit, only the cheapest stall makes the sale: price times the number of
stalls selling that fruit, split if several tie at the lowest price. Prices
are announced after each round, so cartels form, and break. Once per game you
may hide one price from the announcement, and once you may swap one of your
fruits for another kind. After four rounds the richest stall wins.
"""

from __future__ import annotations

from .base import Game, GameError, need_int, option

FRUITS = ["apples", "pears", "grapes", "peaches", "oranges", "lemons", "cherries"]
ROUNDS = 4
PRICES = range(1, 6)


class MarketDay(Game):
    id = "market-day"
    min_players = 5
    max_players = 13
    options_schema = {"round": option(60, [45, 60, 90, 120])}

    def setup(self, now: float) -> None:
        f = max(3, min(len(FRUITS), (2 * self.n + 2) // 4))
        self.kinds = FRUITS[:f]
        slots = [self.kinds[i % f] for i in range(2 * self.n)]  # every kind sold by about the same number of stalls
        for _ in range(5000):
            self.rng.shuffle(slots)
            if all(slots[2 * i] != slots[2 * i + 1] for i in range(self.n)):
                break
        stalls = [sorted(slots[2 * i : 2 * i + 2], key=self.kinds.index) for i in range(self.n)]
        self.stalls: list[list[str]] = stalls
        self.money = [0] * self.n  # in cents
        self.round = 1
        self.prices: list[dict[str, int]] = [{} for _ in range(self.n)]
        self.locked: set[int] = set()
        self.secret_used = [False] * self.n
        self.swap_used = [False] * self.n
        self.secret: dict[int, str] = {}
        self.history: list[dict] = []
        self.event("open", "The market opens. Price your fruit.")
        self.set_timer(now, self.opts["round"])

    # ---- helpers ------------------------------------------------------------------------------
    def sellers(self, kind: str) -> list[int]:
        return [p for p in range(self.n) if kind in self.stalls[p]]

    def awaiting(self) -> list[int]:
        return [] if self.finished else [p for p in range(self.n) if p not in self.locked]

    def _resolve(self, now: float) -> None:
        sales: list[dict] = []
        earned = [0] * self.n
        for kind in self.kinds:
            who = self.sellers(kind)
            if not who:
                continue
            price = {p: self.prices[p].get(kind, 5) for p in who}
            low = min(price.values())
            winners = [p for p in who if price[p] == low]
            pot = low * 100 * len(who)
            for p in winners:
                earned[p] += pot // len(winners)
            sales.append(
                {
                    "kind": kind,
                    "sellers": who,
                    "prices": {str(p): price[p] for p in who},
                    "winners": winners,
                    "pot": pot,
                    "hidden": [p for p in who if self.secret.get(p) == kind],
                }
            )
        for p in range(self.n):
            self.money[p] += earned[p]
        self.history.append({"round": self.round, "sales": sales, "earned": earned})
        self.event("round", f"Round {self.round} is sold.")
        if self.round >= ROUNDS:
            self.event("close", "The market closes.")
            self.finish()
            return
        self.round += 1
        self.prices = [dict(p) for p in self.prices]  # last round's prices stay as the starting point
        self.locked = set()
        self.secret = {}
        self.set_timer(now, self.opts["round"])

    # ---- actions ------------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The market has closed.")
        kind = action.get("type")
        if seat in self.locked and kind != "unlock":
            raise GameError("You've locked in. Unlock to change anything.")
        if kind == "price":
            fruit = action.get("fruit")
            if fruit not in self.stalls[seat]:
                raise GameError("You don't sell that.")
            self.prices[seat][fruit] = need_int(action, "price", 1, 5)
        elif kind == "secret":
            fruit = action.get("fruit")
            if fruit is None:
                if self.secret.pop(seat, None) is not None:
                    self.secret_used[seat] = False
                return
            if fruit not in self.stalls[seat]:
                raise GameError("You don't sell that.")
            if self.secret_used[seat] and seat not in self.secret:
                raise GameError("You've already kept a price secret.")
            self.secret[seat] = fruit
            self.secret_used[seat] = True
        elif kind == "swap":
            if self.swap_used[seat]:
                raise GameError("You've already swapped once.")
            old, new = action.get("old"), action.get("new")
            if old not in self.stalls[seat] or new not in self.kinds or new in self.stalls[seat]:
                raise GameError("Swap one of your fruits for a kind you don't sell.")
            self.stalls[seat] = sorted([k for k in self.stalls[seat] if k != old] + [new], key=self.kinds.index)
            self.prices[seat].pop(old, None)
            if self.secret.get(seat) == old:
                self.secret[seat] = new
            self.swap_used[seat] = True
            self.event("swap", f"{self.name(seat)} stops selling {old} and starts selling {new}.")
        elif kind == "lock":
            for f in self.stalls[seat]:
                self.prices[seat].setdefault(f, 5)
            self.locked.add(seat)
            if len(self.locked) == self.n:
                self._resolve(now)
        elif kind == "unlock":
            self.locked.discard(seat)
        else:
            raise GameError("Set prices, then lock in.")

    def timeout(self, now: float) -> None:
        if not self.finished:
            self._resolve(now)

    # ---- outcome ------------------------------------------------------------------------------
    def results(self) -> list[dict]:
        order = sorted(range(self.n), key=lambda p: -self.money[p])
        out, rank, prev = [], 0, None
        for pos, p in enumerate(order):
            if self.money[p] != prev:
                rank, prev = pos + 1, self.money[p]
            out.append({"seat": p, "rank": rank, "score": round(self.money[p] / 100), "won": rank == 1, "label": f"${self.money[p] / 100:.2f}"})
        return out

    def view(self, seat: int | None) -> dict:
        me = seat if seat is not None and 0 <= seat < self.n else None
        done = self.finished
        history = []
        for h in self.history:
            sales = []
            for s in h["sales"]:
                hidden = [] if done else [p for p in s["hidden"] if p != me]
                sales.append(
                    {
                        "kind": s["kind"],
                        "sellers": s["sellers"],
                        "prices": {k: (None if int(k) in hidden else v) for k, v in s["prices"].items()},
                        "winners": [p for p in s["winners"] if p not in hidden],
                        "hiddenWin": any(p in hidden for p in s["winners"]),
                        "pot": s["pot"],
                        "secret": s["hidden"] if done else [p for p in s["hidden"] if p == me],
                    }
                )
            history.append({"round": h["round"], "sales": sales, "earned": h["earned"][me] if me is not None else None})
        return {
            "round": self.round,
            "rounds": ROUNDS,
            "kinds": self.kinds,
            "stalls": self.stalls,
            "locked": sorted(self.locked),
            "history": history,
            "me": None
            if me is None
            else {
                "prices": self.prices[me],
                "money": self.money[me],
                "secret": self.secret.get(me),
                "secretUsed": self.secret_used[me],
                "swapUsed": self.swap_used[me],
                "locked": me in self.locked,
            },
            "money": self.money if done else None,
            "time": self.opts["round"],
        }

    # ---- bots ---------------------------------------------------------------------------------
    def _last_price(self, p: int, kind: str) -> int | None:
        for h in reversed(self.history):
            for s in h["sales"]:
                if s["kind"] == kind and str(p) in s["prices"] and p not in s["hidden"]:
                    return s["prices"][str(p)]
        return None

    def _cartel_holds(self, seat: int, kind: str) -> bool:
        """Did last round's sale of this fruit go at $4 or more, as far as anyone could see?"""
        if not self.history:
            return True
        for s in self.history[-1]["sales"]:
            if s["kind"] == kind:
                seen = [v for k, v in s["prices"].items() if int(k) not in s["hidden"] or int(k) == seat]
                secret_win = any(p in s["hidden"] and p != seat for p in s["winners"])
                return not secret_win and bool(seen) and min(seen) >= 4
        return True

    def _best_price(self, seat: int, kind: str) -> tuple[int, float]:
        if seat % 2 == 1 and self._cartel_holds(seat, kind):  # half the bots keep prices up until crossed
            return (5 if self.rng.random() < 0.75 else 4), 0.0
        rivals = [p for p in self.sellers(kind) if p != seat]
        k = len(rivals) + 1
        greedy = seat % 3 == 0  # a third of the bots undercut by habit
        best, best_v = 5, -1.0
        for price in PRICES:
            v = 0.0
            for _ in range(40):
                theirs = []
                for p in rivals:
                    last = self._last_price(p, kind)
                    guess = (last if last is not None else self.rng.choice([3, 4, 4, 5, 5])) + self.rng.choice([-1, 0, 0, 0, 1])
                    theirs.append(max(1, min(5, guess)))
                low = min(theirs) if theirs else 6
                if price < low:
                    v += price * k
                elif price == low:
                    v += price * k / (1 + theirs.count(low))
            v /= 40
            v *= 1.15 if greedy and price < 5 else 1.0
            if v > best_v:
                best, best_v = price, v
        return best, best_v

    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat in self.locked:
            return None
        plans = self.__dict__.setdefault("_plans", {})
        plan = plans.get((seat, self.round))
        if plan is None:
            plan = {"swap": None, "prices": {}, "secret": None}
            if not self.swap_used[seat] and self.history and self.rng.random() < 0.4:
                last = {x["kind"]: x for x in self.history[-1]["sales"]}
                dead = [f for f in self.stalls[seat] if f in last and seat not in last[f]["winners"]]
                options = [k for k in self.kinds if k not in self.stalls[seat] and k in last]
                if dead and options:
                    best = max(options, key=lambda k: last[k]["pot"] / len(last[k]["sellers"]))
                    plan["swap"] = (dead[0], best)
            plans[(seat, self.round)] = plan
        if plan["swap"] and not self.swap_used[seat]:
            old, new = plan["swap"]
            if old in self.stalls[seat] and new not in self.stalls[seat]:
                return {"type": "swap", "old": old, "new": new}
        for f in self.stalls[seat]:
            if f not in plan["prices"]:
                plan["prices"][f] = self._best_price(seat, f)[0]
            if self.prices[seat].get(f) != plan["prices"][f]:
                return {"type": "price", "fruit": f, "price": plan["prices"][f]}
        if plan["secret"] is None:
            plan["secret"] = False
            if not self.secret_used[seat] and self.round >= 2 and self.rng.random() < 0.35:
                f = min(self.stalls[seat], key=lambda f: self.prices[seat].get(f, 5))
                if self.prices[seat].get(f, 5) <= 3:
                    return {"type": "secret", "fruit": f}
        return {"type": "lock"}
