"""Corner the Market: own every card of one commodity, or every bomb.

Each player is dealt eight secret cards from a deck of commodities with a few
bombs mixed in. Any two players may trade whenever they like, as many cards
as they agree on, but every trade must move an even number of cards in total;
coins can sweeten a deal. Holding every card of a commodity wins at once, and
whoever then holds the most bombs comes last. Holding every bomb still in play
also wins, and then whoever holds the widest variety of commodities comes
last. Bombs can be defused for coins, and coins are points.
"""

from __future__ import annotations

from .base import Game, GameError, need_int, need_seat, option

ITEMS = ["coal", "steel", "timber", "oil", "rice", "gold", "diamonds", "water", "silk", "salt"]
HAND = 8
START_COINS = 10
DEFUSE_COST = 5
SET_BONUS = 10
BOMB_BONUS = 20
TICK = 5.0  # heartbeat so idle bots get another look at the market
BOT_OFFER_LIFE = 20.0


class CornerTheMarket(Game):
    id = "corner-the-market"
    min_players = 4
    max_players = 10
    options_schema = {
        "minutes": option(10, [5, 8, 10, 15]),
    }

    def setup(self, now: float) -> None:
        n = self.n
        self.bombs_total = max(3, (5 * n + 4) // 8)
        big = n - self.bombs_total
        self.sizes = [8] * big + [7] * (n - big)
        self.B = n  # card type index for bombs
        self.kinds = n + 1
        deck = [i for i, s in enumerate(self.sizes) for _ in range(s)] + [self.B] * self.bombs_total
        for _ in range(200):
            self.rng.shuffle(deck)
            hands = [[0] * self.kinds for _ in range(n)]
            for k, card in enumerate(deck):
                hands[k // HAND][card] += 1
            if not any(self._cornered(h) for h in hands) and max(h[self.B] for h in hands) < self.bombs_total:
                break
        self.hand = hands
        self.coins = [START_COINS] * n
        self.defused = 0
        self.offers: dict[int, dict] = {}
        self.next_offer = 1
        self.done: set[int] = set()
        self.deals: list[dict] = []
        self.ledger: list[list[str]] = [[] for _ in range(n)]
        self.winners: list[int] = []
        self.losers: list[int] = []
        self.reason: str | None = None
        self.prize: int | None = None
        self.start = now
        self.end_time = now + self.opts["minutes"] * 60
        self.now = now
        self.refused: dict[tuple[int, int, int], float] = {}  # bots: (asker, partner, item) -> when
        self.event("open", f"The market opens. Corner one commodity, or every bomb. {self.bombs_total} bombs are in play.")
        self._retime(now)

    # ---- helpers ------------------------------------------------------------------------------
    def _cornered(self, h: list[int]) -> int | None:
        for i in range(self.n):
            if h[i] == self.sizes[i]:
                return i
        return None

    def in_play(self) -> int:
        return self.bombs_total - self.defused

    def card_name(self, k: int, count: int = 1) -> str:
        if k == self.B:
            return "bomb" if count == 1 else "bombs"
        return ITEMS[k]

    def describe(self, cards: list[int], coins: int) -> str:
        parts = [f"{c} {self.card_name(k, c)}" for k, c in enumerate(cards) if c]
        if coins:
            parts.append(f"{coins} coin{'s' if coins != 1 else ''}")
        return ", ".join(parts) if parts else "nothing"

    def _retime(self, now: float) -> None:
        self.deadline = None if self.finished else min(self.end_time, now + TICK)

    def awaiting(self) -> list[int]:
        return [] if self.finished else list(range(self.n))

    def _cards(self, action: dict, key: str) -> list[int]:
        raw = action.get(key) or [0] * self.kinds
        if not isinstance(raw, list) or len(raw) != self.kinds:
            raise GameError("Bad card list.")
        out = []
        for v in raw:
            if not isinstance(v, int) or isinstance(v, bool) or v < 0 or v > 20:
                raise GameError("Bad card count.")
            out.append(v)
        return out

    def _feasible(self, o: dict) -> bool:
        h = self.hand[o["from"]]
        return all(h[k] >= c for k, c in enumerate(o["give"])) and self.coins[o["from"]] >= o["giveCoins"]

    def _prune(self) -> None:
        for oid in [oid for oid, o in self.offers.items() if not self._feasible(o)]:
            o = self.offers.pop(oid)
            self.event("void", f"Your offer to {self.name(o['to'])} lapsed: you no longer hold what it promised.", to=[o["from"]])

    # ---- actions ------------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The market is closed.")
        self.now = now
        kind = action.get("type")
        if kind == "offer":
            t = need_seat(self, action, not_self=seat)
            give, get = self._cards(action, "give"), self._cards(action, "get")
            give_coins = need_int(action, "giveCoins", 0, 1000) if action.get("giveCoins") else 0
            get_coins = need_int(action, "getCoins", 0, 1000) if action.get("getCoins") else 0
            if give_coins and get_coins:
                raise GameError("Coins can go one way only.")
            if any(a > h for a, h in zip(give, self.hand[seat], strict=True)) or give_coins > self.coins[seat]:
                raise GameError("You don't hold all of that.")
            cards = sum(give) + sum(get)
            if cards % 2:
                raise GameError(f"A trade must move an even number of cards (this moves {cards}).")
            if not cards and not give_coins and not get_coins:
                raise GameError("Offer something.")
            for oid in [oid for oid, o in self.offers.items() if o["from"] == seat and o["to"] == t]:
                del self.offers[oid]
            oid = self.next_offer
            self.next_offer += 1
            self.offers[oid] = {"id": oid, "from": seat, "to": t, "give": give, "get": get, "giveCoins": give_coins, "getCoins": get_coins, "at": now}
            self.event("offer", f"{self.name(seat)} proposes a deal.", to=[t])
        elif kind == "respond":
            oid = need_int(action, "offer", 0, 10**9)
            o = self.offers.get(oid)
            if o is None or o["to"] != seat:
                raise GameError("That offer is gone.")
            if not action.get("accept"):
                del self.offers[oid]
                self.event("refuse", f"{self.name(seat)} turned down your deal.", to=[o["from"]])
                for k, c in enumerate(o["get"]):
                    if c:
                        self.refused[(o["from"], seat, k)] = now
                return
            h = self.hand[seat]
            if any(h[k] < c for k, c in enumerate(o["get"])) or self.coins[seat] < o["getCoins"]:
                raise GameError("You don't hold what they're asking for.")
            if not self._feasible(o):
                del self.offers[oid]
                raise GameError("They no longer hold what they offered.")
            del self.offers[oid]
            a, b = o["from"], seat
            for k in range(self.kinds):
                self.hand[a][k] += o["get"][k] - o["give"][k]
                self.hand[b][k] += o["give"][k] - o["get"][k]
            self.coins[a] += o["getCoins"] - o["giveCoins"]
            self.coins[b] += o["giveCoins"] - o["getCoins"]
            self.ledger[a].append(f"You gave {self.name(b)} {self.describe(o['give'], o['giveCoins'])} for {self.describe(o['get'], o['getCoins'])}.")
            self.ledger[b].append(f"You gave {self.name(a)} {self.describe(o['get'], o['getCoins'])} for {self.describe(o['give'], o['giveCoins'])}.")
            self.deals.append({"a": a, "b": b, "t": round(now - self.start)})
            self.done -= {a, b}
            self.event("deal", f"{self.name(a)} and {self.name(b)} strike a deal.")
            self._prune()
            self._check_end()
        elif kind == "cancel":
            oid = need_int(action, "offer", 0, 10**9)
            o = self.offers.get(oid)
            if o is None or o["from"] != seat:
                raise GameError("That offer is gone.")
            del self.offers[oid]
        elif kind == "defuse":
            if not self.hand[seat][self.B]:
                raise GameError("You hold no bombs.")
            if self.coins[seat] < DEFUSE_COST:
                raise GameError(f"Defusing costs {DEFUSE_COST} coins.")
            self.hand[seat][self.B] -= 1
            self.coins[seat] -= DEFUSE_COST
            self.defused += 1
            self.ledger[seat].append(f"You paid {DEFUSE_COST} coins to defuse a bomb.")
            self.event("defuse", f"Someone defuses a bomb. {self.in_play()} left in play.")
            self._prune()
            self._check_end()
        elif kind == "done":
            if action.get("value", True):
                self.done.add(seat)
            else:
                self.done.discard(seat)
            if len(self.done) == self.n:
                self.event("agreed", "Everyone agrees to close the market.")
                self._close("agreed")
        else:
            raise GameError("Offer, answer, cancel or defuse.")
        self._retime(now)

    def _check_end(self) -> None:
        corner = [(p, self._cornered(self.hand[p])) for p in range(self.n)]
        setters = [(p, i) for p, i in corner if i is not None]
        if setters:
            self.winners = [p for p, _ in setters]
            self.prize = setters[0][1]
            rest = [p for p in range(self.n) if p not in self.winners]
            most = max(self.hand[p][self.B] for p in rest)
            self.losers = [p for p in rest if most > 0 and self.hand[p][self.B] == most]
            what = " and ".join(f"{self.name(p)} corners the {ITEMS[i]}" for p, i in setters)
            tail = f" Most bombs: {', '.join(self.name(p) for p in self.losers)} ({most})." if self.losers else ""
            self.event("corner", f"{what}!{tail}")
            self._finish("set")
            return
        left = self.in_play()
        if left > 0:
            holders = [p for p in range(self.n) if self.hand[p][self.B] == left]
            if holders:
                self.winners = holders
                rest = [p for p in range(self.n) if p not in holders]
                variety = {p: sum(1 for i in range(self.n) if self.hand[p][i]) for p in rest}
                top = max(variety.values())
                self.losers = [p for p in rest if variety[p] == top]
                self.event("bombs", f"{self.name(holders[0])} holds every bomb in play! Widest variety: {', '.join(self.name(p) for p in self.losers)}.")
                self._finish("bombs")

    def _close(self, reason: str) -> None:
        most = max(h[self.B] for h in self.hand)
        self.losers = [p for p in range(self.n) if most > 0 and self.hand[p][self.B] == most]
        if self.losers:
            self.event("close", f"Nobody cornered anything. Most bombs: {', '.join(self.name(p) for p in self.losers)} ({most}).")
        self._finish(reason)

    def _finish(self, reason: str) -> None:
        self.reason = reason
        self.offers = {}
        self.finish()
        self.deadline = None

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        self.now = now
        if now >= self.end_time - 1e-6:
            self.event("time", "Time's up. The market closes.")
            self._close("time")
        else:
            self._retime(now)

    # ---- outcome ------------------------------------------------------------------------------
    def results(self) -> list[dict]:
        bonus = SET_BONUS if self.reason == "set" else BOMB_BONUS if self.reason == "bombs" else 0
        score = [self.coins[p] + (bonus if p in self.winners else 0) for p in range(self.n)]

        def tier(p: int) -> int:
            return 0 if p in self.winners else 2 if p in self.losers else 1

        order = sorted(range(self.n), key=lambda p: (tier(p), -score[p]))
        out, rank, prev = [], 0, None
        for pos, p in enumerate(order):
            key = (tier(p), -score[p])
            if key != prev:
                rank, prev = pos + 1, key
            if p in self.winners:
                label = f"cornered the {ITEMS[self.prize]}" if self.reason == "set" and self.prize is not None else "held every bomb"
            elif p in self.losers:
                label = "widest variety" if self.reason == "bombs" else "most bombs"
            else:
                label = f"{self.coins[p]} coins"
            out.append({"seat": p, "rank": rank, "score": score[p], "won": p in self.winners, "label": label})
        return out

    def view(self, seat: int | None) -> dict:
        me = seat if seat is not None and 0 <= seat < self.n else None
        done = self.finished

        def pub(o: dict) -> dict:
            return {k: v for k, v in o.items() if k != "at"}

        return {
            "items": [{"name": ITEMS[i], "size": self.sizes[i]} for i in range(self.n)],
            "bombsTotal": self.bombs_total,
            "bombsInPlay": self.in_play(),
            "hand": self.hand[me] if me is not None else None,
            "coins": self.coins[me] if me is not None else None,
            "offersIn": [pub(o) for o in self.offers.values() if o["to"] == me],
            "offersOut": [pub(o) for o in self.offers.values() if o["from"] == me],
            "deals": self.deals[-40:],
            "ledger": self.ledger[me][-30:] if me is not None else [],
            "done": sorted(self.done),
            "endsAt": self.end_time,
            "minutes": self.opts["minutes"],
            "defuseCost": DEFUSE_COST,
            "bonus": {"set": SET_BONUS, "bombs": BOMB_BONUS},
            "reason": self.reason,
            "winners": self.winners,
            "losers": self.losers,
            "prize": self.prize,
            "hands": self.hand if done else None,
            "allCoins": self.coins if done else None,
        }

    # ---- bots ---------------------------------------------------------------------------------
    def _hunter(self, h: list[int]) -> bool:
        return h[self.B] >= max(2, self.in_play() - 1)

    def _utility(self, h: list[int], coins: int, hunter: bool) -> float:
        u = sum(h[i] * h[i] / self.sizes[i] for i in range(self.n))
        u += (2.5 if hunter else -1.6) * h[self.B]
        return u + 0.3 * coins

    def bot_action(self, seat: int) -> dict | None:
        if self.finished:
            return None
        now = self.now
        h, coins = self.hand[seat], self.coins[seat]
        hunter = self._hunter(h)
        base = self._utility(h, coins, hunter)
        for o in self.offers.values():
            if o["to"] != seat:
                continue
            can = all(h[k] >= c for k, c in enumerate(o["get"])) and coins >= o["getCoins"]
            if not can:
                return {"type": "respond", "offer": o["id"], "accept": False}
            after = [h[k] + o["give"][k] - o["get"][k] for k in range(self.kinds)]
            gain = self._utility(after, coins + o["giveCoins"] - o["getCoins"], hunter) - base
            ok = gain > 0.01 or (gain > -0.01 and self.rng.random() < 0.35)
            return {"type": "respond", "offer": o["id"], "accept": ok}
        mine = [o for o in self.offers.values() if o["from"] == seat]
        if mine:
            stale = [o for o in mine if now - o["at"] > BOT_OFFER_LIFE]
            return {"type": "cancel", "offer": stale[0]["id"]} if stale else None
        if h[self.B] >= 2 and not hunter and coins >= DEFUSE_COST and self.rng.random() < 0.12:
            return {"type": "defuse"}
        left = (self.end_time - now) / (self.opts["minutes"] * 60)
        if self.rng.random() < 0.45:
            if left < 0.3 and seat not in self.done:
                return {"type": "done"}
            return None
        held = [i for i in range(self.n) if h[i]]
        if not held:
            return None
        if hunter and self.in_play() > h[self.B]:
            want = self.B
        else:
            want = max(range(self.n), key=lambda i: (h[i] / self.sizes[i], ((i - seat) % self.n) == 0, -i))
        spare = [k for k in [*held, self.B] if k != want and h[k]]
        if not spare:
            return None
        weights = [3.0 if k == self.B else 1.0 / (h[k] + 0.5) for k in spare]
        give_k = self.rng.choices(spare, weights)[0]
        partners = [p for p in range(self.n) if p != seat and now - self.refused.get((seat, p, want), -1e9) > 30]
        if not partners:
            return None
        give = [0] * self.kinds
        get = [0] * self.kinds
        give[give_k] = 1
        get[want] = 1
        offer = {"type": "offer", "target": self.rng.choice(partners), "give": give, "get": get}
        if (give_k == self.B or want == self.B) and coins >= 2:
            offer["giveCoins"] = 2
        return offer
