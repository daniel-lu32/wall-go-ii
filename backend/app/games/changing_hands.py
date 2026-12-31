"""Changing Hands: trade identity cards; don't be caught holding the Convict.

Everyone draws a secret identity card: mostly Commoners, some Nobles, one
Convict. Two kinds of trade swap cards. An official trade (once per pair)
lets both players check the card they receive, and scores: a Noble trading
with a Commoner earns 1, the Convict trading with a Commoner earns 2. A quiet
swap scores nothing, can be repeated, and nobody gets to check what they got.
When time runs out, whoever holds the Convict is caught and finishes last;
the last player to hand the Convict over officially earns 3 more. Most points
wins.
"""

from __future__ import annotations

from .base import Game, GameError, need_seat, option

TICK = 5.0
OFFER_LIFE = 20.0
CONVICT_BONUS = 3


def deck(n: int) -> list[str]:
    nobles = max(1, round(n * 5 / 13))
    return ["convict"] + ["noble"] * nobles + ["commoner"] * (n - 1 - nobles)


def score_for(mine: str, theirs: str) -> int:
    if theirs != "commoner":
        return 0
    return {"noble": 1, "convict": 2}.get(mine, 0)


class ChangingHands(Game):
    id = "changing-hands"
    min_players = 5
    max_players = 13
    options_schema = {"minutes": option(6, [4, 6, 8, 10])}

    def setup(self, now: float) -> None:
        cards = deck(self.n)
        self.rng.shuffle(cards)
        self.card = cards
        self.known: list[str | None] = list(cards)
        self.points = [0] * self.n
        self.official: set[tuple[int, int]] = set()
        self.offers: dict[int, dict] = {}
        self.next_offer = 1
        self.trades: list[dict] = []
        self.passer: int | None = None
        self.now = now
        self.end_time = now + self.opts["minutes"] * 60
        self.event("open", "Check your card under the lamp. Trade before time runs out.")
        self._tick(now)

    def _tick(self, now: float) -> None:
        self.deadline = None if self.finished else min(self.end_time, now + TICK)

    def pair(self, a: int, b: int) -> tuple[int, int]:
        return (a, b) if a < b else (b, a)

    # ---- trades -------------------------------------------------------------------------------
    def _trade(self, o: dict, now: float) -> None:
        a, b, kind = o["from"], o["to"], o["kind"]
        ca, cb = self.card[a], self.card[b]
        entry = {"a": a, "b": b, "kind": kind, "at": round(now - (self.end_time - self.opts["minutes"] * 60)), "cards": [ca, cb]}
        if kind == "official":
            self.official.add(self.pair(a, b))
            gain = [score_for(ca, cb), score_for(cb, ca)]
            self.points[a] += gain[0]
            self.points[b] += gain[1]
            entry["gain"] = gain
            if ca == "convict":
                self.passer = a
            elif cb == "convict":
                self.passer = b
            self.card[a], self.card[b] = cb, ca
            self.known[a], self.known[b] = cb, ca
            self.event("official", f"{self.name(a)} and {self.name(b)} trade officially.")
            for p, got, gave, g in ((a, cb, ca, gain[0]), (b, ca, cb, gain[1])):
                self.event("lamp", f"Under the lamp: you now hold the {got.title()} card." + (f" +{g} point{'s' if g > 1 else ''}." if g else ""), to=[p])
        else:
            entry["gain"] = [0, 0]
            self.card[a], self.card[b] = cb, ca
            self.known[a] = self.known[b] = None
            self.event("quiet", f"You and {self.name(b)} swap cards quietly. No lamp: you can't check what you got.", to=[a])
            self.event("quiet", f"You and {self.name(a)} swap cards quietly. No lamp: you can't check what you got.", to=[b])
        self.trades.append(entry)
        # offers between these two are settled; others stand
        for oid in [k for k, x in self.offers.items() if {x["from"], x["to"]} == {a, b}]:
            del self.offers[oid]

    def awaiting(self) -> list[int]:
        return [] if self.finished else list(range(self.n))

    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The game is over.")
        self.now = now
        kind = action.get("type")
        if kind == "offer":
            target = need_seat(self, action, not_self=seat)
            how = action.get("kind")
            if how not in ("official", "quiet"):
                raise GameError("Official trade or quiet swap?")
            if how == "official" and self.pair(seat, target) in self.official:
                raise GameError("You've already traded officially with them.")
            if any(o["from"] == seat for o in self.offers.values()):
                raise GameError("You already have an offer out. Withdraw it first.")
            mirror = next((o for o in self.offers.values() if o["from"] == target and o["to"] == seat and o["kind"] == how), None)
            if mirror:  # they asked you for the same thing: shake on it
                self._trade(mirror, now)
            else:
                oid = self.next_offer
                self.next_offer += 1
                self.offers[oid] = {"id": oid, "from": seat, "to": target, "kind": how, "at": now}
                self.event("offer", f"{self.name(seat)} offers you " + ("an official trade." if how == "official" else "a quiet swap."), to=[target])
        elif kind == "respond":
            o = self.offers.get(action.get("offer"))
            if not o or o["to"] != seat:
                raise GameError("That offer is gone.")
            if action.get("accept"):
                if o["kind"] == "official" and self.pair(o["from"], seat) in self.official:
                    del self.offers[o["id"]]
                    raise GameError("You've already traded officially with them.")
                self._trade(o, now)
            else:
                del self.offers[o["id"]]
                self.event("declined", f"{self.name(seat)} turns down your offer.", to=[o["from"]])
        elif kind == "cancel":
            o = self.offers.get(action.get("offer"))
            if not o or o["from"] != seat:
                raise GameError("That offer is gone.")
            del self.offers[o["id"]]
        else:
            raise GameError("Offer, respond, or withdraw.")
        self._tick(now)

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        self.now = now
        for oid in [k for k, o in self.offers.items() if now - o["at"] > OFFER_LIFE * 3]:
            del self.offers[oid]
        if now >= self.end_time - 1e-6:
            self._end()
            return
        self._tick(now)

    def _end(self) -> None:
        self.offers = {}
        self.holder = self.card.index("convict")
        if self.passer is not None:
            self.points[self.passer] += CONVICT_BONUS
        self.event("end", f"Time! {self.name(self.holder)} is caught holding the Convict card." + (f" {self.name(self.passer)} handed it on last and earns {CONVICT_BONUS}." if self.passer is not None else ""))
        self.finish()

    # ---- outcome ------------------------------------------------------------------------------
    def results(self) -> list[dict]:
        free = sorted((p for p in range(self.n) if p != self.holder), key=lambda p: -self.points[p])
        out, rank, prev = [], 0, None
        for pos, p in enumerate(free):
            if self.points[p] != prev:
                rank, prev = pos + 1, self.points[p]
            out.append({"seat": p, "rank": rank, "score": self.points[p], "won": rank == 1, "label": f"{self.points[p]} pts · {self.card[p]}"})
        out.append({"seat": self.holder, "rank": self.n, "score": self.points[self.holder], "won": False, "label": f"caught · {self.points[self.holder]} pts"})
        return out

    def view(self, seat: int | None) -> dict:
        me = seat if seat is not None and 0 <= seat < self.n else None
        done = self.finished
        mine = None
        if me is not None:
            mine = {
                "card": self.known[me],
                "points": self.points[me],
                "traded": sorted(b if a == me else a for a, b in self.official if me in (a, b)),
                "incoming": [{"id": o["id"], "from": o["from"], "kind": o["kind"]} for o in self.offers.values() if o["to"] == me],
                "outgoing": next(({"id": o["id"], "to": o["to"], "kind": o["kind"]} for o in self.offers.values() if o["from"] == me), None),
                "log": [
                    {"with": t["b"] if t["a"] == me else t["a"], "kind": t["kind"], "got": t["cards"][1] if t["a"] == me else t["cards"][0], "gain": t["gain"][0] if t["a"] == me else t["gain"][1]}
                    if t["kind"] == "official"
                    else {"with": t["b"] if t["a"] == me else t["a"], "kind": "quiet", "got": None, "gain": 0}
                    for t in self.trades
                    if me in (t["a"], t["b"])
                ],
            }
        return {
            "deck": {c: deck(self.n).count(c) for c in ("commoner", "noble", "convict")},
            "endsAt": self.end_time,
            "minutes": self.opts["minutes"],
            "officials": [[t["a"], t["b"]] for t in self.trades if t["kind"] == "official"],
            "counts": [sum(1 for a, b in self.official if p in (a, b)) for p in range(self.n)],
            "me": mine,
            "cards": self.card if done else None,
            "points": self.points if done else None,
            "trades": self.trades if done else None,
            "holder": self.holder if done else None,
            "passer": self.passer if done else None,
        }

    # ---- bots ---------------------------------------------------------------------------------
    def bot_action(self, seat: int) -> dict | None:
        if self.finished:
            return None
        mine = self.known[seat]
        for o in self.offers.values():
            if o["to"] != seat:
                continue
            if o["kind"] == "official":
                p = {"convict": 0.95, "noble": 0.7, "commoner": 0.65, None: 0.6}[mine]
            else:
                p = {"convict": 0.9, None: 0.45, "noble": 0.15, "commoner": 0.2}[mine]
            return {"type": "respond", "offer": o["id"], "accept": self.rng.random() < p}
        out = next((o for o in self.offers.values() if o["from"] == seat), None)
        if out:
            return {"type": "cancel", "offer": out["id"]} if self.now - out["at"] > OFFER_LIFE else None
        if self.rng.random() < 0.5:
            return None
        fresh = [p for p in range(self.n) if p != seat and self.pair(seat, p) not in self.official]
        late = self.end_time - self.now < 60
        if mine == "convict" or (mine is None and late and self.rng.random() < 0.5):
            if fresh and self.rng.random() < 0.7:
                return {"type": "offer", "target": self.rng.choice(fresh), "kind": "official"}
            return {"type": "offer", "target": self.rng.choice([p for p in range(self.n) if p != seat]), "kind": "quiet"}
        if fresh and (mine == "noble" or self.rng.random() < 0.35):
            return {"type": "offer", "target": self.rng.choice(fresh), "kind": "official"}
        return None
