"""Clean Hands: duel with 1s, 2s and 3s, and don't get caught holding cards.

Everyone starts with nine cards: three each of 1, 2 and 3. Until the clock
runs out, challenge anyone to a duel: both secretly play a card, the higher
card scores a point (a tie scores nothing), and both cards are spent. Cards
can also be traded or given away, but both sides must agree. When time is
up, anyone still holding a card scores zero. Most points wins.
"""

from __future__ import annotations

from .base import Game, GameError, need_int, need_seat, option

DUEL_SECONDS = 30


class CleanHands(Game):
    id = "clean-hands"
    min_players = 3
    max_players = 12
    options_schema = {
        "minutes": option(8, [4, 6, 8, 10, 15]),
    }

    def setup(self, now: float) -> None:
        self.hand = [[3, 3, 3] for _ in range(self.n)]  # counts of 1s, 2s, 3s
        self.points = [0] * self.n
        self.challenges: dict[tuple[int, int], float] = {}  # (from, to) -> when
        self.declined: dict[tuple[int, int], float] = {}
        self.duels: dict[int, dict] = {}
        self.in_duel: dict[int, int] = {}
        self.offers: dict[int, dict] = {}
        self.done: set[int] = set()
        self.log: list[dict] = []
        self._next_id = 0
        self.now = now
        self.end_time = now + self.opts["minutes"] * 60
        self.event("start", "Nine cards each. Duel, trade, and finish with empty hands.")
        self._retime()

    # ---- helpers --------------------------------------------------------------------------
    def cards(self, seat: int) -> int:
        return sum(self.hand[seat])

    def _id(self) -> int:
        self._next_id += 1
        return self._next_id

    def _retime(self) -> None:
        if self.finished:
            self.deadline = None
            return
        times = [self.end_time] + [d["deadline"] for d in self.duels.values()]
        self.deadline = min(times)

    def _counts(self, action: dict, key: str) -> list[int]:
        raw = action.get(key) or [0, 0, 0]
        if not isinstance(raw, list) or len(raw) != 3:
            raise GameError("Bad card counts.")
        try:
            out = [int(x) for x in raw]
        except (TypeError, ValueError):
            raise GameError("Bad card counts.") from None
        if any(x < 0 or x > 40 for x in out):
            raise GameError("Bad card counts.")
        return out

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        out = []
        for i in range(self.n):
            d = self.duels.get(self.in_duel.get(i, -1))
            if d is not None:
                if d["cards"].get(i) is None:
                    out.append(i)
                continue
            incoming = any(b == i for (_, b) in self.challenges) or any(o["to"] == i for o in self.offers.values())
            if incoming or (self.cards(i) > 0 and i not in self.done):
                out.append(i)
        return out

    def describe_cards(self, counts: list[int]) -> str:
        parts = [f"{c}×{v + 1}" for v, c in enumerate(counts) if c]
        return ", ".join(parts) if parts else "nothing"

    # ---- actions --------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("Time is up.")
        self.now = now
        kind = action.get("type")
        if kind == "challenge":
            t = need_seat(self, action, not_self=seat)
            if seat in self.in_duel or t in self.in_duel:
                raise GameError("Finish the duel in progress first.")
            if not self.cards(seat) or not self.cards(t):
                raise GameError("Both players need a card to duel.")
            if (seat, t) in self.challenges or (t, seat) in self.challenges:
                if (t, seat) in self.challenges:  # they asked first: that's a yes
                    self._start_duel(t, seat, now)
                    return
                raise GameError("You've already challenged them.")
            self.challenges[(seat, t)] = now
            self.event("challenge", f"{self.name(seat)} challenges you to a duel.", to=[t])
        elif kind in ("accept", "decline"):
            t = need_seat(self, action, not_self=seat)
            if (t, seat) not in self.challenges:
                raise GameError("No such challenge.")
            if kind == "decline":
                del self.challenges[(t, seat)]
                self.declined[(t, seat)] = now
                self.event("declined", f"{self.name(seat)} declines your challenge.", to=[t])
            else:
                if seat in self.in_duel or t in self.in_duel:
                    raise GameError("One of you is already in a duel.")
                if not self.cards(seat) or not self.cards(t):
                    del self.challenges[(t, seat)]
                    raise GameError("Someone has run out of cards.")
                self._start_duel(t, seat, now)
        elif kind == "withdraw":
            t = need_seat(self, action, not_self=seat)
            self.challenges.pop((seat, t), None)
        elif kind == "play":
            did = self.in_duel.get(seat)
            if did is None:
                raise GameError("You're not in a duel.")
            d = self.duels[did]
            if d["cards"][seat] is not None:
                raise GameError("You've already played.")
            v = need_int(action, "value", 1, 3)
            if self.hand[seat][v - 1] <= 0:
                raise GameError(f"You have no {v}s.")
            self.hand[seat][v - 1] -= 1
            d["cards"][seat] = v
            if all(c is not None for c in d["cards"].values()):
                self._resolve(did)
        elif kind == "offer":
            t = need_seat(self, action, not_self=seat)
            give, get = self._counts(action, "give"), self._counts(action, "get")
            if not any(give) and not any(get):
                raise GameError("Offer something.")
            if any(g > h for g, h in zip(give, self.hand[seat])):
                raise GameError("You don't have those cards.")
            if seat in self.in_duel:
                raise GameError("Not in the middle of a duel.")
            oid = self._id()
            self.offers[oid] = {"id": oid, "from": seat, "to": t, "give": give, "get": get}
            what = f"{self.describe_cards(give)} for {self.describe_cards(get)}" if any(get) else f"a gift of {self.describe_cards(give)}"
            self.event("offer", f"{self.name(seat)} offers you {what}.", to=[t])
        elif kind == "respond":
            oid = need_int(action, "offer", 0, 10**9)
            o = self.offers.get(oid)
            if o is None or o["to"] != seat:
                raise GameError("That offer is gone.")
            del self.offers[oid]
            a = o["from"]
            if not action.get("accept"):
                self.event("refused", f"{self.name(seat)} turns down your offer.", to=[a])
            else:
                if a in self.in_duel or seat in self.in_duel:
                    raise GameError("Not in the middle of a duel.")
                if any(g > h for g, h in zip(o["give"], self.hand[a])) or any(g > h for g, h in zip(o["get"], self.hand[seat])):
                    raise GameError("Those cards aren't there any more.")
                for v in range(3):
                    self.hand[a][v] += o["get"][v] - o["give"][v]
                    self.hand[seat][v] += o["give"][v] - o["get"][v]
                self.done.discard(seat)
                self.done.discard(a)
                moved = sum(o["give"]) + sum(o["get"])
                self.event("trade", f"{self.name(a)} and {self.name(seat)} make a deal ({moved} card{'s' if moved != 1 else ''} change hands).")
                self.event("dealt", f"Deal done: you gave {self.describe_cards(o['give'])} and got {self.describe_cards(o['get'])}.", to=[a])
                self.event("dealt", f"Deal done: you gave {self.describe_cards(o['get'])} and got {self.describe_cards(o['give'])}.", to=[seat])
        elif kind == "cancel":
            oid = need_int(action, "offer", 0, 10**9)
            o = self.offers.get(oid)
            if o is None or o["from"] != seat:
                raise GameError("That offer is gone.")
            del self.offers[oid]
        elif kind == "done":
            if action.get("value", True):
                self.done.add(seat)
            else:
                self.done.discard(seat)
        else:
            raise GameError("Challenge, trade, or play a card.")
        self._check_end()
        self._retime()

    def _start_duel(self, a: int, b: int, now: float) -> None:
        self.challenges.pop((a, b), None)
        self.challenges.pop((b, a), None)
        did = self._id()
        self.duels[did] = {"id": did, "a": a, "b": b, "cards": {a: None, b: None}, "deadline": now + DUEL_SECONDS}
        self.in_duel[a] = self.in_duel[b] = did
        # nobody trades away cards mid-duel
        for oid in [k for k, o in self.offers.items() if o["from"] in (a, b) or o["to"] in (a, b)]:
            del self.offers[oid]
        self.event("duel", f"{self.name(a)} and {self.name(b)} face off.")
        self._retime()

    def _resolve(self, did: int) -> None:
        d = self.duels.pop(did)
        a, b = d["a"], d["b"]
        ca, cb = d["cards"][a], d["cards"][b]
        del self.in_duel[a], self.in_duel[b]
        winner = a if ca > cb else b if cb > ca else None
        if winner is not None:
            self.points[winner] += 1
        self.log.append({"a": a, "b": b, "ca": ca, "cb": cb, "winner": winner})
        if winner is None:
            self.event("result", f"{self.name(a)} and {self.name(b)} both play {ca}. No point.")
        else:
            loser = b if winner == a else a
            self.event("result", f"{self.name(winner)}'s {max(ca, cb)} beats {self.name(loser)}'s {min(ca, cb)}.")
        for s in (a, b):
            if not self.cards(s):
                for key in [k for k in self.challenges if s in k]:
                    del self.challenges[key]

    def _check_end(self) -> None:
        if self.finished or self.duels:
            return
        total = sum(self.cards(i) for i in range(self.n))
        holders = [i for i in range(self.n) if self.cards(i)]
        if total <= 1 or len(holders) <= 1 and not self.offers:
            self.event("end", "No more duels are possible.")
            self.finish()
        elif all(i in self.done or not self.cards(i) for i in range(self.n)) and not self.offers:
            self.event("end", "Everyone is done.")
            self.finish()

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        self.now = now
        for did, d in list(self.duels.items()):
            if d["deadline"] <= now + 1e-6:
                for s, c in d["cards"].items():
                    if c is None:
                        held = [v + 1 for v in range(3) if self.hand[s][v]] or [1]
                        v = self.rng.choice(held)
                        self.hand[s][v - 1] = max(1, self.hand[s][v - 1])
                        self.hand[s][v - 1] -= 1
                        d["cards"][s] = v
                self._resolve(did)
        if now >= self.end_time - 1e-6:
            for did in list(self.duels):
                d = self.duels[did]
                for s, c in d["cards"].items():
                    if c is not None:
                        self.hand[s][c - 1] += 1  # an unfinished duel is called off
                del self.duels[did]
            self.in_duel.clear()
            self.event("end", "Time! Anyone still holding cards scores nothing.")
            self.finish()
            return
        self._check_end()
        if not self.finished:
            self._retime()

    # ---- outcome ---------------------------------------------------------------------------
    def final(self, i: int) -> int:
        return 0 if self.cards(i) else self.points[i]

    def results(self) -> list[dict]:
        scores = [self.final(i) for i in range(self.n)]
        order = sorted(range(self.n), key=lambda i: (-scores[i], self.cards(i)))
        out, rank, prev = [], 0, None
        for pos, i in enumerate(order):
            if scores[i] != prev:
                rank, prev = pos + 1, scores[i]
            stuck = self.cards(i)
            label = f"{self.points[i]} won · stuck with {stuck} card{'s' if stuck != 1 else ''}" if stuck else f"{scores[i]} points"
            out.append({"seat": i, "rank": rank, "score": scores[i], "won": rank == 1, "label": label})
        return out

    def view(self, seat: int | None) -> dict:
        me = seat if seat is not None and 0 <= seat < self.n else None
        duel = self.duels.get(self.in_duel.get(me, -1)) if me is not None else None
        return {
            "endsAt": self.end_time,
            "minutes": self.opts["minutes"],
            "counts": [self.cards(i) for i in range(self.n)],
            "points": self.points,
            "done": sorted(self.done),
            "busy": sorted(self.in_duel),
            "log": self.log[-30:],
            "hand": self.hand[me] if me is not None else None,
            "duel": {
                "opponent": duel["b"] if duel["a"] == me else duel["a"],
                "played": duel["cards"][me],
                "theyPlayed": duel["cards"][duel["b"] if duel["a"] == me else duel["a"]] is not None,
                "deadline": duel["deadline"],
            }
            if duel
            else None,
            "incoming": sorted(a for (a, b) in self.challenges if b == me),
            "outgoing": sorted(b for (a, b) in self.challenges if a == me),
            "offersIn": [o for o in self.offers.values() if o["to"] == me],
            "offersOut": [o for o in self.offers.values() if o["from"] == me],
            "finalHands": [self.hand[i] for i in range(self.n)] if self.finished else None,
        }

    # ---- bots ------------------------------------------------------------------------------
    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat not in self.awaiting():
            return None
        left = (self.end_time - self.now) / (self.opts["minutes"] * 60)
        did = self.in_duel.get(seat)
        if did is not None:
            held = [v + 1 for v in range(3) if self.hand[seat][v]]
            weights = [self.hand[seat][v - 1] * (1 + 0.3 * v) for v in held]
            return {"type": "play", "value": self.rng.choices(held, weights)[0]}
        for (a, b) in list(self.challenges):
            if b == seat:
                if a in self.in_duel or not self.cards(seat):
                    return {"type": "decline", "target": a}
                return {"type": "accept" if self.rng.random() < 0.85 else "decline", "target": a}
        for o in self.offers.values():
            if o["to"] == seat:
                value_in = sum((v + 1) * c for v, c in enumerate(o["give"]))
                value_out = sum((v + 1) * c for v, c in enumerate(o["get"]))
                gift = not any(o["get"])
                ok = (not gift and value_in >= value_out and left > 0.25) or (gift and left > 0.5 and sum(o["give"]) <= 1)
                return {"type": "respond", "offer": o["id"], "accept": ok}
        if not self.cards(seat):
            return {"type": "done"} if seat not in self.done else None
        foes = [
            j
            for j in range(self.n)
            if j != seat
            and self.cards(j)
            and j not in self.in_duel
            and (seat, j) not in self.challenges
            and self.now - self.declined.get((seat, j), -1e9) > 20
        ]
        if not foes:
            if seat not in self.done and left < 0.05:
                return {"type": "done"}
            return None
        if any(a == seat for (a, _) in self.challenges):
            return None  # one open challenge at a time
        return {"type": "challenge", "target": self.rng.choice(foes)}
