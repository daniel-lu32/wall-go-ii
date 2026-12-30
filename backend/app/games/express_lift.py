"""Express Lift: two lift cars race up a tower; everyone secretly pushes Go or Hold.

Players are split into two crews, each riding its own car from the lobby to
the thirtieth floor. Before the ride, everyone secretly leaves tips on
floors: eight worth one point and two worth two. Each round every player
secretly pushes Go (+1) or Hold (0); a crew's car climbs by its crew's total,
and only the total is announced. Some floors are express shafts that shoot a
car up; others have faulty cables that drop it. Whenever a car stops on a
floor, every tip there is paid to whoever left it. The ride ends when a car
reaches the top (its crew gets a bonus) or the round limit passes. Most
points wins.
"""

from __future__ import annotations

from .base import Game, GameError, need_int, option

LAYOUTS = {
    30: {3: 10, 8: 15, 13: 21, 19: 26, 12: 5, 17: 9, 24: 16, 28: 20},
    42: {3: 10, 8: 15, 13: 21, 19: 26, 27: 34, 31: 38, 12: 5, 17: 9, 24: 16, 29: 20, 36: 28, 40: 32},
}
TOP = 30  # small tables; seven or more riders get the taller tower
TIPS = {1: 8, 2: 2}
TOP_BONUS = 2
PLACE_SECONDS = 60
CREWS = ("Gold", "Garnet")


class ExpressLift(Game):
    id = "express-lift"
    min_players = 4
    max_players = 10
    options_schema = {
        "turn": option(20, [10, 15, 20, 30, 45]),
        "rounds": option(25, [15, 20, 25, 30]),
    }

    def setup(self, now: float) -> None:
        self.top = TOP if self.n <= 6 else 42
        self.shafts = LAYOUTS[self.top]
        order = list(range(self.n))
        self.rng.shuffle(order)
        half = (self.n + 1) // 2
        self.crews = [sorted(order[:half]), sorted(order[half:])]
        self.crew_of = {p: c for c, ms in enumerate(self.crews) for p in ms}
        self.cars = [0, 0]
        self.tips: list[dict] = []  # {"floor", "owner", "value"}
        self.left = [dict(TIPS) for _ in range(self.n)]
        self.ready: set[int] = set()
        self.points = [0] * self.n
        self.round = 0
        self.press: dict[int, int] = {}
        self.history: list[dict] = []
        self.topped: list[int] = []
        self.phase = "place"
        crews = "; ".join(f"{CREWS[c]} crew: {', '.join(self.name(p) for p in ms)}" for c, ms in enumerate(self.crews))
        self.event("crews", f"{crews}. Leave your tips on the floors.")
        self.set_timer(now, PLACE_SECONDS)

    # ---- helpers ------------------------------------------------------------------------------
    def open_floor(self, f: int) -> bool:
        return 1 <= f < self.top and f not in self.shafts

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "place":
            return [p for p in range(self.n) if p not in self.ready]
        return [p for p in range(self.n) if p not in self.press]

    def _scatter(self, p: int) -> None:
        floors = [f for f in range(1, self.top) if self.open_floor(f)]
        for value, count in list(self.left[p].items()):
            for _ in range(count):
                self.tips.append({"floor": self.rng.choice(floors), "owner": p, "value": value})
            self.left[p][value] = 0

    def _start_ride(self, now: float) -> None:
        for p in range(self.n):
            if any(self.left[p].values()):
                self._scatter(p)
        self.phase = "ride"
        self.event("ride", f"Tips revealed: {len(self.tips)} on the floors. Doors closing.")
        self._next_round(now)

    def _next_round(self, now: float) -> None:
        self.round += 1
        self.press = {}
        self.set_timer(now, self.opts["turn"])

    def _resolve(self, now: float) -> None:
        record = {"round": self.round, "moves": [], "rides": [], "cars": [], "paid": []}
        stops = set()
        for c in (0, 1):
            move = sum(self.press.get(p, 1) for p in self.crews[c])
            start = self.cars[c]
            f = min(self.top, start + move)
            ride = None
            if f in self.shafts:
                ride = [f, self.shafts[f]]
                f = self.shafts[f]
            self.cars[c] = f
            record["moves"].append(move)
            record["rides"].append(ride)
            if move:
                stops.add(f)
        record["cars"] = list(self.cars)
        for f in sorted(stops):
            keep = []
            for t in self.tips:
                if t["floor"] == f:
                    self.points[t["owner"]] += t["value"]
                    record["paid"].append(dict(t))
                else:
                    keep.append(t)
            self.tips = keep
        self.history.append(record)
        parts = []
        for c in (0, 1):
            text = f"{CREWS[c]} +{record['moves'][c]}"
            if record["rides"][c]:
                a, b = record["rides"][c]
                text += f" ({'express' if b > a else 'cable snaps'}: {a}→{b})"
            parts.append(text + f" → floor {self.cars[c]}")
        paid = ", ".join(f"{self.name(t['owner'])} +{t['value']}" for t in record["paid"])
        self.event("move", f"Round {self.round}: {'; '.join(parts)}." + (f" Tips paid: {paid}." if paid else ""))
        self.topped = [c for c in (0, 1) if self.cars[c] >= self.top]
        if self.topped:
            for c in self.topped:
                for p in self.crews[c]:
                    self.points[p] += TOP_BONUS
            self.event("top", f"{' and '.join(CREWS[c] for c in self.topped)} crew reach the top! +{TOP_BONUS} each.")
            self.finish()
        elif self.round >= self.opts["rounds"]:
            self.event("limit", "The lifts are out of service: the ride is over.")
            self.finish()
        else:
            self._next_round(now)

    # ---- actions ------------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The ride is over.")
        kind = action.get("type")
        if self.phase == "place":
            if seat in self.ready and kind != "ready":
                raise GameError("You've locked in your tips.")
            if kind == "place":
                f = need_int(action, "floor", 1, self.top - 1)
                v = need_int(action, "value", 1, 2)
                if not self.open_floor(f):
                    raise GameError("Tips can't go on shaft floors.")
                if not self.left[seat][v]:
                    raise GameError(f"No {v}-point tips left.")
                self.left[seat][v] -= 1
                self.tips.append({"floor": f, "owner": seat, "value": v})
            elif kind == "remove":
                f = need_int(action, "floor", 1, self.top - 1)
                mine = [t for t in self.tips if t["owner"] == seat and t["floor"] == f]
                if not mine:
                    raise GameError("You have no tip there.")
                t = max(mine, key=lambda x: x["value"])
                self.tips.remove(t)
                self.left[seat][t["value"]] += 1
            elif kind == "scatter":
                self._scatter(seat)
            elif kind == "ready":
                if action.get("value", True):
                    if any(self.left[seat].values()):
                        raise GameError("Place all your tips first.")
                    self.ready.add(seat)
                    if len(self.ready) == self.n:
                        self._start_ride(now)
                else:
                    self.ready.discard(seat)
            else:
                raise GameError("Place your tips.")
            return
        if kind != "press" or seat in self.press:
            raise GameError("Push Go or Hold.")
        self.press[seat] = need_int(action, "value", 0, 1)
        if len(self.press) == self.n:
            self._resolve(now)

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "place":
            self._start_ride(now)
        else:
            for p in self.awaiting():
                self.press[p] = 1
            self._resolve(now)

    # ---- outcome ------------------------------------------------------------------------------
    def results(self) -> list[dict]:
        order = sorted(range(self.n), key=lambda p: -self.points[p])
        out, rank, prev = [], 0, None
        for pos, p in enumerate(order):
            if self.points[p] != prev:
                rank, prev = pos + 1, self.points[p]
            label = f"{self.points[p]} points · {CREWS[self.crew_of[p]]} crew"
            out.append({"seat": p, "rank": rank, "score": self.points[p], "won": rank == 1, "label": label})
        return out

    def view(self, seat: int | None) -> dict:
        me = seat if seat is not None and 0 <= seat < self.n else None
        hidden = self.phase == "place"
        tips = [t for t in self.tips if not hidden or t["owner"] == me]
        return {
            "phase": self.phase,
            "top": self.top,
            "shafts": [[a, b] for a, b in self.shafts.items()],
            "crews": self.crews,
            "crewNames": CREWS,
            "cars": self.cars,
            "tips": tips,
            "left": {str(k): v for k, v in self.left[me].items()} if me is not None else None,
            "ready": sorted(self.ready),
            "round": self.round,
            "rounds": self.opts["rounds"],
            "pressed": sorted(self.press) if self.phase == "ride" else [],
            "myPress": self.press.get(me) if me is not None else None,
            "points": self.points,
            "history": self.history[-12:],
            "topped": self.topped,
            "bonus": TOP_BONUS,
            "times": {"place": PLACE_SECONDS, "turn": self.opts["turn"]},
        }

    # ---- bots ---------------------------------------------------------------------------------
    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat not in self.awaiting():
            return None
        if self.phase == "place":
            if any(self.left[seat].values()):
                return {"type": "scatter"}
            return {"type": "ready"}
        c = self.crew_of[seat]
        mates = len(self.crews[c]) - 1
        pos = self.cars[c]
        mine = {}
        for t in self.tips:
            if t["owner"] == seat:
                mine[t["floor"]] = mine.get(t["floor"], 0) + t["value"]
        q = 0.6
        dist = [1.0]
        for _ in range(mates):
            dist = [(dist[k] if k < len(dist) else 0) * (1 - q) + (dist[k - 1] * q if k > 0 else 0) for k in range(len(dist) + 1)]

        def gain(total: int) -> float:
            f = min(self.top, pos + total)
            f = self.shafts.get(f, f)
            v = mine.get(f, 0) if total else 0
            return v + 0.25 * (f - pos) + (TOP_BONUS if f >= self.top else 0)

        ev = [sum(pk * gain(k + b) for k, pk in enumerate(dist)) for b in (0, 1)]
        if self.rng.random() < 0.2 or abs(ev[0] - ev[1]) < 0.05:
            b = 1 if self.rng.random() < 0.6 else 0
        else:
            b = 1 if ev[1] > ev[0] else 0
        return {"type": "press", "value": b}
