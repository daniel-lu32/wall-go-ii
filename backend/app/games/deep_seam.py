"""Deep Seam: dig for the crowd, keep what's left, and mind the bombs.

Players form small crews. Crews take turns at the seam. Before a crew digs,
every other player secretly orders an amount of ore (0-50). The crew draws
ore one piece at a time (gold 5, silver 3, copper 1) and may stop whenever
it likes; a third bomb collapses the tunnel. Then:
  - Collapse: the crew gets nothing; the orders are paid from the bank.
  - Haul covers every order: each order is paid, the crew splits the rest.
  - Haul falls short: no orders are paid, and the crew splits it all.
Greed is punished: whenever orders are paid, the biggest order is handed to
the smallest. Most ore wins.
"""

from __future__ import annotations

from .base import Game, GameError, option

ORE = {"gold": 5, "silver": 3, "copper": 1, "bomb": 0}
BAG = {"gold": 8, "silver": 12, "copper": 18, "bomb": 10}
BUST = 3
MAX_ORDER = 50


class DeepSeam(Game):
    id = "deep-seam"
    min_players = 4
    max_players = 12
    options_schema = {"rounds": option(2, [1, 2, 3]), "turn": option(30, [15, 20, 30, 45])}

    def setup(self, now: float) -> None:
        seats = list(range(self.n))
        self.rng.shuffle(seats)
        crews = max(2, round(self.n / 3))
        self.crews = [sorted(seats[i::crews]) for i in range(crews)]
        self.crew_of = {p: i for i, c in enumerate(self.crews) for p in c}
        self.ore = [0] * self.n
        self.session = 0
        self.total_sessions = crews * self.opts["rounds"]
        self.history: list[dict] = []
        self.event("open", f"{crews} crews draw lots for the seam.")
        self._next_session(now)

    def crew(self) -> int:
        return (self.session - 1) % len(self.crews)

    def miners(self) -> list[int]:
        return self.crews[self.crew()]

    def watchers(self) -> list[int]:
        return [p for p in range(self.n) if self.crew_of[p] != self.crew()]

    # ---- flow ---------------------------------------------------------------------------------
    def _next_session(self, now: float) -> None:
        if self.session >= self.total_sessions:
            self.event("end", "The mine closes.")
            self.finish()
            return
        self.session += 1
        self.bag = [k for k, v in BAG.items() for _ in range(v)]
        self.rng.shuffle(self.bag)
        self.drawn: list[str] = []
        self.orders: dict[int, int] = {}
        self.phase = "order"
        self.foreman_i = 0
        self.event("session", f"Crew {self.crew() + 1} ({', '.join(self.name(p) for p in self.miners())}) goes down. Place your orders.")
        self.set_timer(now, self.opts["turn"])

    def haul(self) -> int:
        return sum(ORE[o] for o in self.drawn)

    def bombs(self) -> int:
        return self.drawn.count("bomb")

    def foreman(self) -> int:
        m = self.miners()
        return m[self.foreman_i % len(m)]

    def _dig(self, now: float) -> None:
        self.phase = "dig"
        self.set_timer(now, self.opts["turn"])

    def _settle(self, now: float, collapsed: bool) -> None:
        miners, watchers = self.miners(), self.watchers()
        orders = {p: self.orders.get(p, 0) for p in watchers}
        need = sum(orders.values())
        haul = 0 if collapsed else self.haul()
        paid = collapsed or haul >= need
        gains = {p: 0 for p in range(self.n)}
        if paid:
            for p, o in orders.items():
                gains[p] += o
            live = {p: o for p, o in orders.items() if o > 0}
            if len(set(live.values())) > 1:
                hi, lo = max(live.values()), min(live.values())
                greedy = [p for p, o in live.items() if o == hi]
                modest = [p for p, o in live.items() if o == lo]
                pot = 0
                for p in greedy:
                    gains[p] -= hi
                    pot += hi
                for i, p in enumerate(modest):
                    gains[p] += pot // len(modest) + (1 if i < pot % len(modest) else 0)
        share = 0 if collapsed else (haul - need if paid else haul)
        for i, p in enumerate(miners):
            gains[p] += share // len(miners) + (1 if i < share % len(miners) else 0)
        for p, g in gains.items():
            self.ore[p] += g
        self.history.append({"session": self.session, "crew": self.crew(), "drawn": list(self.drawn), "haul": self.haul(), "collapsed": collapsed, "orders": {str(p): o for p, o in orders.items()}, "need": need, "paid": paid, "gains": {str(p): g for p, g in gains.items() if g}})
        if collapsed:
            self.event("collapse", f"Third bomb! The tunnel collapses. The crew gets nothing; the bank pays {need} in orders.")
        elif paid:
            self.event("covered", f"The crew hauls {haul}, covering {need} in orders, and keeps {share}.")
        else:
            self.event("short", f"The crew hauls {haul}, short of {need} in orders. No orders paid; the crew keeps it all.")
        self._next_session(now)

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "order":
            return [p for p in self.watchers() if p not in self.orders]
        return [self.foreman()]

    # ---- actions ------------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The mine is closed.")
        kind = action.get("type")
        if kind == "order":
            if self.phase != "order" or seat not in self.watchers():
                raise GameError("Orders are closed.")
            amt = action.get("amount")
            if not isinstance(amt, int) or not 0 <= amt <= MAX_ORDER:
                raise GameError(f"Order between 0 and {MAX_ORDER}.")
            self.orders[seat] = amt
            if all(p in self.orders for p in self.watchers()):
                self.event("orders", "Every order is in. The crew starts digging.")
                self._dig(now)
        elif kind in ("dig", "stop"):
            if self.phase != "dig" or seat not in self.miners():
                raise GameError("It isn't your crew's dig.")
            if kind == "stop":
                self._settle(now, False)
                return
            piece = self.bag.pop()
            self.drawn.append(piece)
            self.foreman_i += 1
            if self.bombs() >= BUST:
                self._settle(now, True)
                return
            if not self.bag:
                self._settle(now, False)
                return
            self.set_timer(now, self.opts["turn"])
        else:
            raise GameError("Order, dig or stop.")

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "order":
            for p in self.watchers():
                self.orders.setdefault(p, 0)
            self._dig(now)
        else:
            self._settle(now, False)

    # ---- outcome ------------------------------------------------------------------------------
    def results(self) -> list[dict]:
        order = sorted(range(self.n), key=lambda p: -self.ore[p])
        out, rank, prev = [], 0, None
        for i, p in enumerate(order):
            if self.ore[p] != prev:
                rank, prev = i + 1, self.ore[p]
            out.append({"seat": p, "rank": rank, "score": self.ore[p], "won": rank == 1, "label": f"{self.ore[p]} ore"})
        return out

    def view(self, seat: int | None) -> dict:
        me = seat if seat is not None and 0 <= seat < self.n else None
        return {
            "phase": self.phase,
            "session": self.session,
            "sessions": self.total_sessions,
            "crews": self.crews,
            "crew": self.crew(),
            "foreman": self.foreman() if self.phase == "dig" and not self.finished else None,
            "drawn": self.drawn,
            "haul": self.haul(),
            "bombs": self.bombs(),
            "bust": BUST,
            "left": {k: v - self.drawn.count(k) for k, v in BAG.items()},
            "ordered": sorted(self.orders) if self.phase == "order" else sorted(self.watchers()),
            "myOrder": self.orders.get(me) if me is not None else None,
            "ore": self.ore,
            "history": self.history[-6:],
            "values": ORE,
            "maxOrder": MAX_ORDER,
            "time": self.opts["turn"],
        }

    # ---- bots ---------------------------------------------------------------------------------
    def bot_action(self, seat: int) -> dict | None:
        if self.finished:
            return None
        if self.phase == "order" and seat in self.watchers() and seat not in self.orders:
            fair = 30 / max(1, len(self.watchers()))
            return {"type": "order", "amount": max(1, min(MAX_ORDER, int(self.rng.gauss(fair * 1.2, fair * 0.6))))}
        if self.phase == "dig" and seat == self.foreman():
            guess = 30 / max(1, len(self.watchers())) * 1.2 * len(self.watchers())
            h, b = self.haul(), self.bombs()
            if b >= BUST - 1 and h >= 6:
                return {"type": "stop"}
            if h >= guess * (1.25 if b == 0 else 1.05):
                return {"type": "stop"}
            if b == BUST - 2 and h >= guess * 0.85 and self.rng.random() < 0.4:
                return {"type": "stop"}
            return {"type": "dig"}
        return None
