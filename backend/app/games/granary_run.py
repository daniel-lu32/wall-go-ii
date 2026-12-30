"""Granary Run: send tickets to a rich land or a poor one, in secret.

Two lands are open each round: the Valley (6 loaves) and the Ridge (3). Every
player holds five tickets for the whole game and secretly sends any number of
them to either land each round (extra tickets can be bought for a loaf each).
Each land's loaves are split evenly per ticket, remainders lost. Only the
ticket totals per land are announced. Most bread after five rounds wins.
"""

from __future__ import annotations

from .base import Game, GameError, need_int, option, standard_results

LANDS = [("valley", 6), ("ridge", 3)]


class GranaryRun(Game):
    id = "granary-run"
    min_players = 3
    max_players = 13
    options_schema = {
        "rounds": option(5, [3, 5, 7]),
        "tickets": option(5, [3, 5, 7]),
        "extra": option(True, [True, False]),
        "turn": option(45, [20, 30, 45, 60, 90, 120]),
    }

    def setup(self, now: float) -> None:
        self.tickets = [self.opts["tickets"]] * self.n
        self.bought = [0] * self.n  # extra tickets bought (cost a loaf each)
        self.bread = [0] * self.n
        self.round = 0
        self.history: list[dict] = []
        self.mine: list[list[list[int]]] = [[] for _ in range(self.n)]  # per seat, per round: [valley, ridge]
        self._next_round(now)

    def _next_round(self, now: float) -> None:
        if self.round >= self.opts["rounds"]:
            self.finish()
            return
        self.round += 1
        self.orders: dict[int, list[int]] = {}
        self.set_timer(now, self.opts["turn"])

    def awaiting(self) -> list[int]:
        return [] if self.finished else [i for i in range(self.n) if i not in self.orders]

    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The game is over.")
        if action.get("type") != "send":
            raise GameError("Send your tickets.")
        if seat in self.orders:
            raise GameError("You've already sent your tickets this round.")
        v = need_int(action, "valley", 0, 99)
        r = need_int(action, "ridge", 0, 99)
        total = v + r
        extra = max(0, total - self.tickets[seat])
        if extra and not self.opts["extra"]:
            raise GameError(f"You only have {self.tickets[seat]} ticket{'s' if self.tickets[seat] != 1 else ''} left.")
        if total > self.tickets[seat] + 6:
            raise GameError("That's more tickets than any land could use.")
        self.tickets[seat] -= total - extra
        self.bought[seat] += extra
        self.orders[seat] = [v, r]
        self.mine[seat].append([v, r])
        if not self.awaiting():
            self._settle(now)

    def _settle(self, now: float) -> None:
        totals = [sum(o[k] for o in self.orders.values()) for k in range(2)]
        shares = [LANDS[k][1] // totals[k] if totals[k] else 0 for k in range(2)]
        for seat, o in self.orders.items():
            self.bread[seat] += o[0] * shares[0] + o[1] * shares[1]
        self.history.append({"round": self.round, "tickets": totals, "share": shares})
        self.event(
            "round",
            f"Round {self.round}: {totals[0]} ticket{'s' if totals[0] != 1 else ''} to the Valley ({shares[0]} loaf each), "
            f"{totals[1]} to the Ridge ({shares[1]} each).",
        )
        self._next_round(now)

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        for i in self.awaiting():
            self.orders[i] = [0, 0]
            self.mine[i].append([0, 0])
        self._settle(now)

    def score(self, seat: int) -> int:
        return self.bread[seat] - self.bought[seat]

    def view(self, seat: int | None) -> dict:
        done = self.finished
        return {
            "round": self.round,
            "rounds": self.opts["rounds"],
            "lands": [{"id": k, "loaves": v} for k, v in LANDS],
            "history": self.history,
            "sent": sorted(self.orders) if not done else [],
            "myTickets": self.tickets[seat] if seat is not None else None,
            "myBread": self.bread[seat] if seat is not None else None,
            "myBought": self.bought[seat] if seat is not None else None,
            "myOrders": self.mine[seat] if seat is not None else None,
            "myOrder": self.orders.get(seat) if seat is not None and not done else None,
            "extra": self.opts["extra"],
            "scores": [self.score(i) for i in range(self.n)] if done else None,
            "allOrders": self.mine if done else None,
        }

    def results(self) -> list[dict]:
        return standard_results([self.score(i) for i in range(self.n)])

    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat in self.orders:
            return None
        left_rounds = self.opts["rounds"] - self.round + 1
        have = self.tickets[seat]
        use = 0 if have == 0 else max(1 if self.rng.random() < 0.8 else 0, round(have / left_rounds))
        use = min(use, have)
        if left_rounds == 1:
            use = have
        # More players crowd the Valley; lean toward the Ridge as the table grows.
        p_valley = 0.75 if self.n <= 4 else 0.6 if self.n <= 7 else 0.5
        v = sum(1 for _ in range(use) if self.rng.random() < p_valley)
        return {"type": "send", "valley": v, "ridge": use - v}
