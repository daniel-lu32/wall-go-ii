"""Color Brokers: buy access to colours, keep the change, and help a secret partner.

Players are secretly paired; only you know your partner. Everyone holds two
coloured blocks out of five colours, on show to all. On each turn one player
is the broker and a combination of three to five colours is drawn. The broker
has a budget of 5 points per colour (10 in the final round) to pay other
players for the colours they lack. Once every missing colour is covered by an
accepted deal, the providers are paid and the broker keeps the rest. A broker
who can't or won't finish takes one colour's worth instead. Highest pair
total wins; the lowest pair comes last.
"""

from __future__ import annotations

from .base import Game, GameError, need_int, need_seat, option

COLOURS = ["red", "blue", "green", "yellow", "white"]
SIZES = [3, 3, 3, 4, 4, 5]


class ColorBrokers(Game):
    id = "color-brokers"
    min_players = 4
    max_players = 12
    options_schema = {
        "rounds": option(2, [1, 2, 3]),
        "turn": option(45, [30, 45, 60, 90]),
    }

    def setup(self, now: float) -> None:
        seats = list(range(self.n))
        self.rng.shuffle(seats)
        self.teams: list[list[int]] = [seats[i : i + 2] for i in range(0, self.n - (self.n % 2) * 3, 2)]
        if self.n % 2:
            self.teams.append(seats[self.n - 3 :])
        self.team_of = {p: t for t, members in enumerate(self.teams) for p in members}
        lo, hi = (2 * self.n) // len(COLOURS), -(-(2 * self.n) // len(COLOURS))
        for _ in range(500):  # every colour held about equally often, so no combination is hopeless
            self.blocks = [sorted(self.rng.sample(COLOURS, 2), key=COLOURS.index) for _ in range(self.n)]
            counts = [sum(c in b for b in self.blocks) for c in COLOURS]
            if lo <= min(counts) and max(counts) <= hi:
                break
        self.points = [0] * self.n
        self.history: list[dict] = []
        self.round = 0
        self.order: list[int] = []
        self.turn = -1
        for p in range(self.n):
            mates = [self.name(q) for q in self.teams[self.team_of[p]] if q != p]
            self.event("partner", f"Your secret partner: {' and '.join(mates)}.", to=[p])
        self._next_round(now)

    # ---- helpers ------------------------------------------------------------------------------
    def rate(self) -> int:
        return 10 if self.round == self.opts["rounds"] else 5

    def missing(self) -> list[str]:
        return [c for c in self.combo if c not in self.blocks[self.broker]]

    def committed(self, skip: str | None = None) -> int:
        return sum(o["amount"] for c, o in self.offers.items() if c != skip and o["status"] in ("open", "accepted"))

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        out = {self.broker}
        out |= {o["provider"] for o in self.offers.values() if o["status"] == "open"}
        return sorted(out)

    # ---- flow ---------------------------------------------------------------------------------
    def _next_round(self, now: float) -> None:
        self.round += 1
        self.order = list(range(self.n))
        self.rng.shuffle(self.order)
        self.turn = -1
        self.event("round", f"Round {self.round}{' (final: 10 points per colour)' if self.rate() == 10 else ''}.")
        self._next_turn(now)

    def _next_turn(self, now: float) -> None:
        self.turn += 1
        if self.turn >= len(self.order):
            if self.round >= self.opts["rounds"]:
                self.finish()
                self.event("end", "The market closes. Pairs are revealed.")
                return
            self._next_round(now)
            return
        self.broker = self.order[self.turn]
        size = self.rng.choice(SIZES)
        self.combo = sorted(self.rng.sample(COLOURS, size), key=COLOURS.index)
        self.budget = self.rate() * size
        self.offers: dict[str, dict] = {}
        self.event("turn", f"{self.name(self.broker)} brokers {' + '.join(self.combo)} with {self.budget} points.")
        self.set_timer(now, self.opts["turn"])

    def _close(self, now: float, success: bool) -> None:
        b = self.broker
        record = {"round": self.round, "broker": b, "combo": self.combo, "budget": self.budget, "paid": [], "kept": 0, "done": success}
        if success:
            paid = 0
            for c, o in self.offers.items():
                if o["status"] == "accepted":
                    self.points[o["provider"]] += o["amount"]
                    paid += o["amount"]
                    record["paid"].append({"colour": c, "provider": o["provider"], "amount": o["amount"]})
            kept = self.budget - paid
            self.points[b] += kept
            record["kept"] = kept
            deals = ", ".join(f"{self.name(x['provider'])} {x['amount']} for {x['colour']}" for x in record["paid"])
            self.event("deal", f"{self.name(b)} completes the set: {deals}; keeps {kept}.")
        else:
            self.points[b] += self.rate()
            record["kept"] = self.rate()
            self.event("fallback", f"{self.name(b)} walks away with {self.rate()}.")
        self.history.append(record)
        self._next_turn(now)

    # ---- actions ------------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The game is over.")
        kind = action.get("type")
        if kind == "offer":
            if seat != self.broker:
                raise GameError("Only the broker makes offers.")
            colour = action.get("colour")
            if colour not in self.missing():
                raise GameError("You don't need that colour.")
            cur = self.offers.get(colour)
            if cur and cur["status"] == "accepted":
                raise GameError("That colour is already agreed.")
            provider = need_seat(self, action, key="provider", not_self=seat)
            if colour not in self.blocks[provider]:
                raise GameError("They don't hold that colour.")
            amount = need_int(action, "amount", 0, self.budget)
            if self.committed(skip=colour) + amount > self.budget:
                raise GameError(f"That would go over your budget of {self.budget}.")
            self.offers[colour] = {"provider": provider, "amount": amount, "status": "open"}
            self.event("ask", f"{self.name(seat)} offers you {amount} for your {colour}.", to=[provider])
        elif kind == "respond":
            colour = action.get("colour")
            o = self.offers.get(colour)
            if o is None or o["provider"] != seat or o["status"] != "open":
                raise GameError("No such offer.")
            o["status"] = "accepted" if action.get("accept") else "declined"
            if o["status"] == "accepted" and all(self.offers.get(c, {}).get("status") == "accepted" for c in self.missing()):
                self._close(now, True)
        elif kind == "fallback":
            if seat != self.broker:
                raise GameError("Only the broker can walk away.")
            self._close(now, False)
        else:
            raise GameError("Offer, answer, or walk away.")

    def timeout(self, now: float) -> None:
        if not self.finished:
            self._close(now, False)

    # ---- outcome ------------------------------------------------------------------------------
    def team_score(self, t: int) -> float:
        members = self.teams[t]
        return sum(self.points[p] for p in members) / len(members)

    def results(self) -> list[dict]:
        scores = {t: self.team_score(t) for t in range(len(self.teams))}
        order = sorted(range(self.n), key=lambda p: (-scores[self.team_of[p]], -self.points[p]))
        out, rank, prev = [], 0, None
        for pos, p in enumerate(order):
            key = scores[self.team_of[p]]
            if key != prev:
                rank, prev = pos + 1, key
            mates = [self.name(q) for q in self.teams[self.team_of[p]] if q != p]
            out.append(
                {
                    "seat": p,
                    "rank": rank,
                    "score": self.points[p],
                    "won": rank == 1,
                    "label": f"{self.points[p]} pts · with {' & '.join(mates)}",
                }
            )
        return out

    def view(self, seat: int | None) -> dict:
        me = seat if seat is not None and 0 <= seat < self.n else None
        done = self.finished
        return {
            "round": self.round,
            "rounds": self.opts["rounds"],
            "order": self.order,
            "turn": self.turn,
            "broker": None if done else self.broker,
            "combo": [] if done else self.combo,
            "budget": 0 if done else self.budget,
            "rate": self.rate(),
            "offers": {} if done else self.offers,
            "blocks": self.blocks,
            "points": self.points,
            "partners": [q for q in self.teams[self.team_of[me]] if q != me] if me is not None else [],
            "history": self.history[-15:],
            "teams": self.teams if done else None,
            "time": self.opts["turn"],
        }

    # ---- bots ---------------------------------------------------------------------------------
    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat not in self.awaiting():
            return None
        mates = set(self.teams[self.team_of[seat]]) - {seat}
        for c, o in self.offers.items():
            if o["provider"] == seat and o["status"] == "open":
                if self.broker in mates:
                    return {"type": "respond", "colour": c, "accept": True}
                share = self.budget / len(self.combo)
                ok = o["amount"] >= max(1, share * self.rng.uniform(0.3, 0.7))
                return {"type": "respond", "colour": c, "accept": ok}
        if seat != self.broker:
            return None
        need = [c for c in self.missing() if self.offers.get(c, {}).get("status") != "accepted"]
        share = self.budget // len(self.combo)
        for c in need:
            o = self.offers.get(c)
            if o and o["status"] == "open":
                continue
            holders = [p for p in range(self.n) if p != seat and c in self.blocks[p]]
            if not holders:
                return {"type": "fallback"}
            partner = [p for p in holders if p in mates]
            if partner:
                provider, amount = partner[0], share
            else:
                if o and o["status"] == "declined":
                    others = [p for p in holders if p != o["provider"]] or holders
                    provider, amount = self.rng.choice(others), o["amount"] + 1
                else:
                    provider, amount = self.rng.choice(holders), max(1, share - 2)
            amount = min(amount, self.budget - self.committed(skip=c))
            if amount < 1 or (o and o["status"] == "declined" and o["amount"] >= share):
                return {"type": "fallback"}
            return {"type": "offer", "colour": c, "provider": provider, "amount": amount}
        return None
