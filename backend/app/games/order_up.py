"""Order Up: order a dish, then call how many ordered the same as you.

Each round everyone secretly orders one of three dishes. Then, at an open
table, everyone calls how many players (themselves included) ordered the same
dish as them, picking a range: alone pays 5, two or three pays 3, four to six
pays 2, seven or more (but not everyone) pays 1, and everyone pays 4. Calls
are public and can be changed until the table closes. You may show your
order to anyone, and once per game you may show a fake one.
"""

from __future__ import annotations

from collections import Counter

from .base import Game, GameError, need_seat, option

DISHES = ["noodles", "dumplings", "curry"]


def bins_for(n: int) -> list[dict]:
    out = []
    for lo, hi, pts in [(1, 1, 5), (2, 3, 3), (4, 6, 2), (7, n - 1, 1), (n, n, 4)]:
        hi = min(hi, n) if lo == n else min(hi, n - 1)
        if lo <= hi:
            out.append({"lo": lo, "hi": hi, "points": pts})
    return out


class OrderUp(Game):
    id = "order-up"
    min_players = 5
    max_players = 12
    options_schema = {
        "rounds": option(4, [3, 4, 5, 6]),
        "table": option(90, [60, 90, 120, 180]),
    }

    def setup(self, now: float) -> None:
        self.bins = bins_for(self.n)
        self.points = [0] * self.n
        self.fake_used = [False] * self.n
        self.round = 0
        self.history: list[dict] = []
        self.heard: list[dict[int, str]] = [{} for _ in range(self.n)]  # what each player was shown, this round
        self._new_round(now)

    def _new_round(self, now: float) -> None:
        self.round += 1
        self.phase = "order"
        self.orders: dict[int, str] = {}
        self.calls: dict[int, int] = {}
        self.ready: set[int] = set()
        self.heard = [{} for _ in range(self.n)]
        self.event("round", f"Round {self.round}: place your order.")
        self.set_timer(now, 30)

    def _open_table(self, now: float) -> None:
        self.phase = "table"
        self.event("table", "Orders are in. Call how many ordered what you did.")
        self.set_timer(now, self.opts["table"])

    def _resolve(self, now: float) -> None:
        counts = Counter(self.orders.values())
        gained = [0] * self.n
        for p in range(self.n):
            c = counts[self.orders[p]]
            b = self.calls.get(p)
            if b is not None and self.bins[b]["lo"] <= c <= self.bins[b]["hi"]:
                gained[p] = self.bins[b]["points"]
                self.points[p] += gained[p]
        self.history.append({"round": self.round, "orders": [self.orders[p] for p in range(self.n)], "calls": [self.calls.get(p) for p in range(self.n)], "gained": gained})
        summary = ", ".join(f"{counts[d]} {d}" for d in DISHES)
        self.event("reveal", f"The kitchen says: {summary}.")
        if self.round >= self.opts["rounds"]:
            self.event("close", "The kitchen closes.")
            self.finish()
            return
        self._new_round(now)

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "order":
            return [p for p in range(self.n) if p not in self.orders]
        return [p for p in range(self.n) if p not in self.ready]

    # ---- actions ------------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The kitchen has closed.")
        kind = action.get("type")
        if kind == "order":
            if self.phase != "order":
                raise GameError("Orders are already in.")
            dish = action.get("dish")
            if dish not in DISHES:
                raise GameError("Pick a dish.")
            self.orders[seat] = dish
            if len(self.orders) == self.n:
                self._open_table(now)
        elif kind == "show":
            if self.phase != "table":
                raise GameError("Wait for the table to open.")
            target = need_seat(self, action, "target", not_self=seat)
            fake = action.get("fake")
            shown = self.orders[seat]
            if fake is not None:
                if fake not in DISHES or fake == shown:
                    raise GameError("Pick a different dish to fake.")
                if self.fake_used[seat]:
                    raise GameError("You've already used your fake.")
                self.fake_used[seat] = True
                shown = fake
            self.heard[target][seat] = shown
            self.event("show", f"{self.name(seat)} shows you their order: {shown}.", to=[target])
            self.event("show", f"You show {self.name(target)} {'a fake order: ' if fake else 'your order: '}{shown}.", to=[seat])
        elif kind == "call":
            if self.phase != "table":
                raise GameError("Wait for the table to open.")
            b = action.get("bin")
            if not isinstance(b, int) or not 0 <= b < len(self.bins):
                raise GameError("Pick a range.")
            self.calls[seat] = b
            self.ready.discard(seat)
        elif kind == "ready":
            if self.phase != "table" or seat not in self.calls:
                raise GameError("Make a call first.")
            self.ready.add(seat)
            if len(self.ready) == self.n:
                self._resolve(now)
        elif kind == "unready":
            self.ready.discard(seat)
        else:
            raise GameError("Order, show, call, or ready up.")

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "order":
            for p in range(self.n):
                self.orders.setdefault(p, self.rng.choice(DISHES))
            self._open_table(now)
        else:
            self._resolve(now)

    # ---- outcome ------------------------------------------------------------------------------
    def results(self) -> list[dict]:
        order = sorted(range(self.n), key=lambda p: -self.points[p])
        out, rank, prev = [], 0, None
        for pos, p in enumerate(order):
            if self.points[p] != prev:
                rank, prev = pos + 1, self.points[p]
            out.append({"seat": p, "rank": rank, "score": self.points[p], "won": rank == 1, "label": f"{self.points[p]} points"})
        return out

    def view(self, seat: int | None) -> dict:
        me = seat if seat is not None and 0 <= seat < self.n else None
        return {
            "phase": self.phase,
            "round": self.round,
            "rounds": self.opts["rounds"],
            "dishes": DISHES,
            "bins": self.bins,
            "ordered": sorted(self.orders) if self.phase == "order" else list(range(self.n)),
            "calls": [self.calls.get(p) for p in range(self.n)],
            "ready": sorted(self.ready),
            "points": self.points,
            "history": self.history[-6:],
            "me": None
            if me is None
            else {"order": self.orders.get(me), "fakeUsed": self.fake_used[me], "heard": {str(k): v for k, v in self.heard[me].items()}},
            "orderSecs": 30,
            "tableSecs": self.opts["table"],
        }

    # ---- bots ---------------------------------------------------------------------------------
    def _best_bin(self, seat: int) -> int:
        mine = self.orders[seat]
        heard = self.heard[seat]
        ps = []
        for p in range(self.n):
            if p == seat:
                continue
            if p in heard:
                ps.append(0.8 if heard[p] == mine else 0.1)
            else:
                ps.append(1 / 3)
        dist = [1.0]  # distribution of how many others share my dish
        for q in ps:
            nxt = [0.0] * (len(dist) + 1)
            for k, v in enumerate(dist):
                nxt[k] += v * (1 - q)
                nxt[k + 1] += v * q
            dist = nxt
        best, best_v = 0, -1.0
        for i, b in enumerate(self.bins):
            v = b["points"] * sum(dist[c - 1] for c in range(b["lo"], b["hi"] + 1) if 0 <= c - 1 < len(dist))
            if v > best_v:
                best, best_v = i, v
        return best

    def bot_action(self, seat: int) -> dict | None:
        if self.finished:
            return None
        if self.phase == "order":
            return {"type": "order", "dish": self.rng.choice(DISHES)} if seat not in self.orders else None
        if seat in self.ready:
            return None
        shown = self.__dict__.setdefault("_shown", set())
        if (seat, self.round) not in shown:
            shown.add((seat, self.round))
            if self.rng.random() < 0.6:
                target = self.rng.choice([p for p in range(self.n) if p != seat])
                if not self.fake_used[seat] and self.rng.random() < 0.25:
                    fake = self.rng.choice([d for d in DISHES if d != self.orders[seat]])
                    return {"type": "show", "target": target, "fake": fake}
                return {"type": "show", "target": target}
        b = self._best_bin(seat)
        if self.calls.get(seat) != b:
            return {"type": "call", "bin": b}
        return {"type": "ready"}
