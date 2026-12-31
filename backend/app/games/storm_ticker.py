"""Storm Ticker: every price move is fixed in advance; everyone holds rumours.

Four companies trade for a set number of days. Every price change is decided
before the first trade, and each player is dealt private tips about some of
them: some exact, some only the direction, some only the size. Each day,
everyone secretly sets how many shares of each company they want to hold.
Sales go through first; then buys are filled in a rotating order from the
dealer's limited stock (no one may hold more than 7 of a company). Then the
day's moves hit. Most money, cash plus shares, wins.
"""

from __future__ import annotations

from .base import Game, GameError, option

COMPANIES = ["Amber", "Cobalt", "Jade", "Ruby"]
START_CASH = 10
MAX_HOLD = 7
TIPS = 3


class StormTicker(Game):
    id = "storm-ticker"
    min_players = 3
    max_players = 12
    options_schema = {"days": option(6, [4, 6, 8]), "turn": option(45, [30, 45, 60, 90])}

    def setup(self, now: float) -> None:
        k = len(COMPANIES)
        self.days = self.opts["days"]
        self.prices = [self.rng.randint(3, 7) for _ in range(k)]
        self.history = [list(self.prices)]
        self.moves = [[self._move() for _ in range(k)] for _ in range(self.days)]
        self.pool = [max(6, 2 * self.n) for _ in range(k)]
        self.cash = [START_CASH] * self.n
        self.hold = [[0] * k for _ in range(self.n)]
        self.tips = [self._deal_tips() for _ in range(self.n)]
        self.day = 0
        self.first = self.rng.randrange(self.n)
        self.last: dict | None = None
        self.event("open", f"The market opens. You have ${START_CASH} and {TIPS} tips.")
        self._open_day(now)

    def _move(self) -> int:
        r = self.rng.random()
        if r < 0.12:
            return self.rng.choice([-6, -5, 5, 6])  # a storm
        return self.rng.choice([-3, -2, -1, 0, 1, 2, 3, 4])  # a gentle upward drift

    def _deal_tips(self) -> list[dict]:
        cells = [(d, c) for d in range(self.days) for c in range(len(COMPANIES))]
        out = []
        for d, c in self.rng.sample(cells, TIPS):
            kind = self.rng.choice(["exact", "exact", "direction", "size"])
            m = self.moves[d][c]
            tip = {"day": d + 1, "company": c, "kind": kind}
            if kind == "exact":
                tip["move"] = m
            elif kind == "direction":
                tip["dir"] = "up" if m > 0 else "down" if m < 0 else "flat"
            else:
                tip["size"] = abs(m)
            out.append(tip)
        return sorted(out, key=lambda t: (t["day"], t["company"]))

    # ---- flow ---------------------------------------------------------------------------------
    def _open_day(self, now: float) -> None:
        self.day += 1
        self.orders: dict[int, list[int]] = {}
        self.set_timer(now, self.opts["turn"])

    def _settle(self, now: float) -> None:
        k = len(COMPANIES)
        fills = {p: [0] * k for p in range(self.n)}
        # sales first
        for p, want in self.orders.items():
            for c in range(k):
                sell = self.hold[p][c] - want[c]
                if sell > 0:
                    self.hold[p][c] -= sell
                    self.cash[p] += sell * self.prices[c]
                    self.pool[c] += sell
                    fills[p][c] -= sell
        # then buys, in a rotating order
        order = [(self.first + i) % self.n for i in range(self.n)]
        for p in order:
            want = self.orders.get(p)
            if not want:
                continue
            for c in range(k):
                buy = want[c] - self.hold[p][c]
                if buy <= 0:
                    continue
                buy = min(buy, self.pool[c], self.cash[p] // self.prices[c])
                if buy > 0:
                    self.hold[p][c] += buy
                    self.cash[p] -= buy * self.prices[c]
                    self.pool[c] -= buy
                    fills[p][c] += buy
        self.first = (self.first + 1) % self.n
        # the day's weather
        m = self.moves[self.day - 1]
        before = list(self.prices)
        self.prices = [max(1, self.prices[c] + m[c]) for c in range(k)]
        self.history.append(list(self.prices))
        self.last = {"day": self.day, "moves": [self.prices[c] - before[c] for c in range(k)], "fills": {str(p): f for p, f in fills.items()}}
        self.event("close", f"Day {self.day} closes: " + ", ".join(f"{COMPANIES[c]} {before[c]}→{self.prices[c]}" for c in range(k)) + ".")
        if self.day >= self.days:
            self.event("end", "The market closes for good. Shares are cashed in.")
            self.finish()
            return
        self._open_day(now)

    def worth(self, p: int) -> int:
        return self.cash[p] + sum(h * pr for h, pr in zip(self.hold[p], self.prices))

    def awaiting(self) -> list[int]:
        return [] if self.finished else [p for p in range(self.n) if p not in self.orders]

    # ---- actions ------------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The market is closed.")
        kind = action.get("type")
        if kind == "unorder":
            self.orders.pop(seat, None)
            return
        if kind != "order":
            raise GameError("Place an order.")
        want = action.get("hold")
        k = len(COMPANIES)
        if not isinstance(want, list) or len(want) != k or not all(isinstance(x, int) and 0 <= x <= MAX_HOLD for x in want):
            raise GameError(f"Hold between 0 and {MAX_HOLD} of each company.")
        # must be affordable at today's prices if every buy were filled
        cash = self.cash[seat] + sum(max(0, self.hold[seat][c] - want[c]) * self.prices[c] for c in range(k))
        cost = sum(max(0, want[c] - self.hold[seat][c]) * self.prices[c] for c in range(k))
        if cost > cash:
            raise GameError(f"That costs ${cost}; you'd only have ${cash}.")
        self.orders[seat] = list(want)
        if len(self.orders) == self.n:
            self._settle(now)

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        for p in range(self.n):
            self.orders.setdefault(p, list(self.hold[p]))
        self._settle(now)

    # ---- outcome ------------------------------------------------------------------------------
    def results(self) -> list[dict]:
        w = [self.worth(p) for p in range(self.n)]
        order = sorted(range(self.n), key=lambda p: -w[p])
        out, rank, prev = [], 0, None
        for i, p in enumerate(order):
            if w[p] != prev:
                rank, prev = i + 1, w[p]
            out.append({"seat": p, "rank": rank, "score": w[p], "won": rank == 1, "label": f"${w[p]}"})
        return out

    def view(self, seat: int | None) -> dict:
        me = seat if seat is not None and 0 <= seat < self.n else None
        done = self.finished
        return {
            "companies": COMPANIES,
            "day": self.day,
            "days": self.days,
            "prices": self.prices,
            "history": self.history,
            "pool": self.pool,
            "maxHold": MAX_HOLD,
            "ordered": sorted(self.orders),
            "firstBuyer": self.first,
            "last": None if not self.last else {"day": self.last["day"], "moves": self.last["moves"], "mine": self.last["fills"].get(str(me)) if me is not None else None},
            "me": None if me is None else {"cash": self.cash[me], "hold": self.hold[me], "tips": self.tips[me], "order": self.orders.get(me), "worth": self.worth(me)},
            "worths": [self.worth(p) for p in range(self.n)] if done else None,
            "holds": self.hold if done else None,
            "moves": self.moves if done else None,
            "time": self.opts["turn"],
        }

    # ---- bots ---------------------------------------------------------------------------------
    def _expect(self, p: int, day: int, c: int) -> float:
        for t in self.tips[p]:
            if t["day"] == day and t["company"] == c:
                if t["kind"] == "exact":
                    return t["move"]
                if t["kind"] == "direction":
                    return {"up": 2.5, "down": -2.5, "flat": 0.0}[t["dir"]]
                return 0.0
        return 0.5  # the market's drift

    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat in self.orders:
            return None
        k = len(COMPANIES)
        gain = [self._expect(seat, self.day, c) + 0.4 * self._expect(seat, self.day + 1, c) for c in range(k)]
        want = list(self.hold[seat])
        cash = self.cash[seat]
        for c in range(k):
            if gain[c] < 0 and want[c]:
                cash += want[c] * self.prices[c]
                want[c] = 0
        for c in sorted(range(k), key=lambda c: -gain[c] / self.prices[c]):
            if gain[c] <= 0.3 or (gain[c] < 0.8 and self.rng.random() < 0.5):
                break
            room = min(MAX_HOLD - want[c], cash // self.prices[c])
            if room > 0:
                want[c] += room
                cash -= room * self.prices[c]
        return {"type": "order", "hold": want}
