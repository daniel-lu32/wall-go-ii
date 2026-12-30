"""Outbreak: shake hands to score, unless the hand belongs to a zombie.

A few players are secretly zombies. Each period, players offer and accept
handshakes (never twice with the same person). Two humans shaking both score
a point; a zombie's handshake turns a human into a zombie; two zombies, no
effect. Each player has one cure, usable in the period they were bitten
(original zombies have none). After every period the table learns how many
humans are left. If everyone ends a zombie, the original zombies win;
otherwise the highest-scoring human does.
"""

from __future__ import annotations

from .base import Game, GameError, need_seat, option


class Outbreak(Game):
    id = "outbreak"
    min_players = 5
    max_players = 12
    options_schema = {
        "periods": option(3, [2, 3, 4]),
        "length": option(120, [60, 90, 120, 180, 240]),
    }

    def setup(self, now: float) -> None:
        k = 1 if self.n <= 6 else 2 if self.n <= 10 else 3
        self.initial = set(self.rng.sample(range(self.n), k))
        self.zombie = set(self.initial)
        self.points = [0] * self.n
        self.cures = [0 if i in self.initial else 1 for i in range(self.n)]
        self.bitten_in: dict[int, int] = {}  # seat -> period bitten
        self.shaken: set[frozenset] = set()
        self.log: list[dict] = []  # public: who shook whom, per period
        self.private: list[list[dict]] = [[] for _ in range(self.n)]
        self.counts: list[dict] = []
        self.period = 0
        self._next_period(now)

    def _next_period(self, now: float) -> None:
        if self.period >= self.opts["periods"]:
            self.finish()
            return
        self.period += 1
        self.offers: set[tuple[int, int]] = set()
        self.done: set[int] = set()
        self.this_period = [0] * self.n
        self.event("period", f"Period {self.period} begins. Shake at least one hand.")
        self.set_timer(now, self.opts["length"])

    # ---- helpers ----------------------------------------------------------------------
    def can_shake(self, a: int, b: int) -> bool:
        return a != b and frozenset((a, b)) not in self.shaken

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        incoming = {b for (_, b) in self.offers}
        return [i for i in range(self.n) if i not in self.done or i in incoming]

    # ---- actions ----------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The game is over.")
        kind = action.get("type")
        if kind == "offer":
            other = need_seat(self, action, not_self=seat)
            if not self.can_shake(seat, other):
                raise GameError("You've already shaken that hand.")
            if (other, seat) in self.offers:  # they offered first: that's a handshake
                self._shake(other, seat)
            else:
                self.offers.add((seat, other))
                self.event("offer", f"{self.name(seat)} offers you a handshake.", to=[other])
        elif kind in ("accept", "decline"):
            other = need_seat(self, action, not_self=seat)
            if (other, seat) not in self.offers:
                raise GameError("No such offer.")
            if kind == "accept":
                self._shake(other, seat)
            else:
                self.offers.discard((other, seat))
                self.event("declined", f"{self.name(seat)} declined your handshake.", to=[other])
        elif kind == "withdraw":
            other = need_seat(self, action, not_self=seat)
            self.offers.discard((seat, other))
        elif kind == "cure":
            if seat not in self.zombie or self.bitten_in.get(seat) != self.period or self.cures[seat] <= 0:
                raise GameError("You can only cure yourself in the period you were bitten.")
            self.cures[seat] -= 1
            self.zombie.discard(seat)
            self.bitten_in.pop(seat, None)
            self.private[seat].append({"period": self.period, "text": "You used your cure. You're human again."})
        elif kind == "done":
            self.done.add(seat)
            for o in [o for o in self.offers if o[1] == seat]:
                self.offers.discard(o)
        else:
            raise GameError("Offer, accept or decline a handshake.")
        if len(self.done) == self.n and not self.offers:
            self._end_period(now)

    def _shake(self, a: int, b: int) -> None:
        self.offers.discard((a, b))
        self.offers.discard((b, a))
        self.shaken.add(frozenset((a, b)))
        self.this_period[a] += 1
        self.this_period[b] += 1
        self.log.append({"period": self.period, "a": a, "b": b})
        self.event("shake", f"{self.name(a)} and {self.name(b)} shake hands.")
        za, zb = a in self.zombie, b in self.zombie
        if not za and not zb:
            self.points[a] += 1
            self.points[b] += 1
            for x, y in ((a, b), (b, a)):
                self.private[x].append({"period": self.period, "text": f"A warm handshake with {self.name(y)}. +1 point."})
        elif za and zb:
            for x, y in ((a, b), (b, a)):
                self.private[x].append({"period": self.period, "text": f"Cold hands: {self.name(y)} is a zombie too."})
        else:
            z, h = (a, b) if za else (b, a)
            self.zombie.add(h)
            self.bitten_in[h] = self.period
            self.private[h].append({"period": self.period, "text": f"{self.name(z)} bit you. You're a zombie now{' (cure it this period!)' if self.cures[h] else ''}."})
            self.private[z].append({"period": self.period, "text": f"You bit {self.name(h)}."})

    def _end_period(self, now: float) -> None:
        for i in range(self.n):
            if self.this_period[i] == 0:
                self.points[i] -= 1
                self.private[i].append({"period": self.period, "text": "You shook no hands this period. −1 point."})
        self.bitten_in = {}  # cures only work in the period you were bitten
        humans = self.n - len(self.zombie)
        self.counts.append({"period": self.period, "humans": humans, "zombies": len(self.zombie)})
        self.event("count", f"After period {self.period}: {humans} human{'s' if humans != 1 else ''}, {len(self.zombie)} zombie{'s' if len(self.zombie) != 1 else ''}.")
        self._next_period(now)

    def timeout(self, now: float) -> None:
        if not self.finished:
            self.offers = set()
            self._end_period(now)

    # ---- views ------------------------------------------------------------------------
    def view(self, seat: int | None) -> dict:
        done = self.finished
        me = seat if seat is not None else -1
        return {
            "period": self.period,
            "periods": self.opts["periods"],
            "log": self.log,
            "counts": self.counts,
            "done": sorted(self.done),
            "incoming": sorted(a for (a, b) in self.offers if b == me),
            "outgoing": sorted(b for (a, b) in self.offers if a == me),
            "shakenWith": sorted(next(iter(p - {me})) for p in self.shaken if me in p),
            "me": {
                "zombie": me in self.zombie,
                "original": me in self.initial,
                "points": self.points[me],
                "cure": self.cures[me] > 0 and self.bitten_in.get(me) == self.period,
                "cures": self.cures[me],
                "notes": self.private[me][-20:],
                "thisPeriod": self.this_period[me],
            }
            if seat is not None
            else None,
            "reveal": {"zombies": sorted(self.zombie), "initial": sorted(self.initial), "points": self.points} if done else None,
        }

    def results(self) -> list[dict]:
        all_z = len(self.zombie) == self.n

        def key(i: int) -> tuple:
            if all_z:
                return (0 if i in self.initial else 1, -self.points[i])
            group = 0 if i not in self.zombie else (1 if i not in self.initial else 2)
            return (group, -self.points[i])

        order = sorted(range(self.n), key=key)
        out, rank, prev = [], 0, None
        for pos, i in enumerate(order):
            k = key(i)
            if k != prev:
                rank, prev = pos + 1, k
            role = "original zombie" if i in self.initial else ("zombie" if i in self.zombie else "human")
            out.append({"seat": i, "rank": rank, "score": self.points[i], "won": rank == 1, "label": f"{role} · {self.points[i]} pts"})
        return out

    # ---- bot ---------------------------------------------------------------------------
    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat not in self.awaiting():
            return None
        if seat in self.zombie and self.bitten_in.get(seat) == self.period and self.cures[seat]:
            return {"type": "cure"}
        incoming = [a for (a, b) in self.offers if b == seat]
        if incoming:
            a = incoming[0]
            zombie = seat in self.zombie
            risk = len(self.zombie) / self.n
            take = zombie or self.rng.random() > risk * 0.9
            return {"type": "accept" if take else "decline", "target": a}
        if seat in self.done:
            return None
        mine_out = sum(1 for (a, _) in self.offers if a == seat)
        goal = 3 if seat in self.zombie else 2
        free = [j for j in range(self.n) if self.can_shake(seat, j) and (seat, j) not in self.offers]
        if self.this_period[seat] + mine_out < goal and free:
            return {"type": "offer", "target": self.rng.choice(free)}
        return {"type": "done"}
