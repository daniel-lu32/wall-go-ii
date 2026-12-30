"""Prism: build four cards of four different colours and four different values.

41 cards: 1-10 in red, green, blue and yellow, plus a single grey 0. The first
two seats duel with four cards each; every other player is a trader with
three (with no other players, three house traders join). Duelists reveal one
card at a time; between reveals they swap hidden cards with traders, who
cannot refuse but choose which card to hand back. Each duelist must trade
exactly once with every trader before the end.

A prism is four cards in four colours with four different values. A prism
beats no prism; between two prisms the higher total wins; otherwise the
highest card decides. Holding the grey 0 at the end loses outright. Traders
secretly back a duelist and win with them.
"""

from __future__ import annotations

from .base import Game, GameError, need_int, option

COLOURS = ["red", "green", "blue", "yellow"]
HOUSE = ["House trader I", "House trader II", "House trader III"]


def card_label(c: tuple) -> str:
    return "grey 0" if c[1] == 0 else f"{c[0]} {c[1]}"


def is_prism(hand: list[tuple]) -> bool:
    return (
        len(hand) == 4
        and all(v != 0 for _, v in hand)
        and len({c for c, _ in hand}) == 4
        and len({v for _, v in hand}) == 4
    )


def hand_key(hand: list[tuple]) -> tuple:
    if any(v == 0 for _, v in hand):
        return (-1,)
    values = sorted((v for _, v in hand), reverse=True)
    return (1, sum(values), *values) if is_prism(hand) else (0, *values)


class Prism(Game):
    id = "prism"
    min_players = 2
    max_players = 10
    options_schema = {"turn": option(30, [15, 20, 30, 45, 60, 90])}

    def setup(self, now: float) -> None:
        deck = [(c, v) for c in COLOURS for v in range(1, 11)] + [("grey", 0)]
        self.rng.shuffle(deck)
        self.hands = [[deck.pop() for _ in range(4)] for _ in range(2)]
        self.revealed = [[False] * 4 for _ in range(2)]
        # traders: seat numbers for players, or "h0".."h2" for the house
        self.traders: list[int | str] = list(range(2, self.n)) or [f"h{k}" for k in range(3)]
        self.trader_hands: dict = {t: [deck.pop() for _ in range(3)] for t in self.traders}
        self.traded = [set(), set()]  # traders each duelist has traded with
        self.backing: dict[int, int] = {}
        self.stage = 0  # number of cards each duelist has revealed
        self.log: list[dict] = []
        self.picks: dict[int, int] = {}
        if any(isinstance(t, int) for t in self.traders):
            self.phase = "back"
            self.event("back", "Traders: secretly choose a duelist to back.")
            self.set_timer(now, self.opts["turn"])
        else:
            self._to_reveal(now)

    # ---- helpers ----------------------------------------------------------------------
    def tname(self, t: int | str) -> str:
        return self.name(t) if isinstance(t, int) else HOUSE[int(t[1:])]

    def hidden_slots(self, d: int) -> list[int]:
        return [k for k in range(4) if not self.revealed[d][k]]

    def trades_left(self, d: int) -> list:
        return [t for t in self.traders if t not in self.traded[d]]

    # ---- phases -------------------------------------------------------------------------
    def _to_reveal(self, now: float) -> None:
        self.phase = "reveal"
        self.picks = {}
        self.set_timer(now, self.opts["turn"])

    def _to_trade(self, now: float) -> None:
        self.phase = "trade"
        order = [self.stage % 2, 1 - self.stage % 2]
        self.trade_queue = [d for d in order if self.trades_left(d)]
        self.offer: dict | None = None
        if not self.trade_queue:
            self._to_reveal(now)
            return
        self.active = self.trade_queue[0]
        self.set_timer(now, self.opts["turn"])

    def _next_trader_turn(self, now: float) -> None:
        self.trade_queue.pop(0)
        if self.trade_queue:
            self.active = self.trade_queue[0]
            self.set_timer(now, self.opts["turn"])
        else:
            self._to_reveal(now)

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "back":
            return [t for t in self.traders if isinstance(t, int) and t not in self.backing]
        if self.phase == "reveal":
            return [d for d in (0, 1) if d not in self.picks]
        if self.phase == "trade":
            if self.offer is not None:
                t = self.offer["trader"]
                return [t] if isinstance(t, int) else []
            return [self.active]
        return []

    def must_trade_now(self, d: int) -> bool:
        """In the last trading window a duelist may not stop until every trade is made."""
        return self.stage >= 3 and bool(self.trades_left(d))

    # ---- actions --------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The game is over.")
        kind = action.get("type")
        if self.phase == "back":
            if seat not in self.traders or seat in self.backing or kind != "back":
                raise GameError("Waiting for the traders.")
            self.backing[seat] = need_int(action, "duelist", 0, 1)
            if not self.awaiting():
                self.event("start", "Every trader has picked a side. Duelists, reveal your first card.")
                self._to_reveal(now)
            return
        if self.phase == "reveal":
            if seat not in (0, 1) or seat in self.picks or kind != "reveal":
                raise GameError("Not your move.")
            slot = need_int(action, "slot", 0, 3)
            if self.revealed[seat][slot]:
                raise GameError("That card is already face up.")
            self.picks[seat] = slot
            if len(self.picks) == 2:
                self._do_reveal(now)
            return
        if self.phase == "trade":
            if self.offer is not None:
                if seat != self.offer["trader"] or kind != "give":
                    raise GameError("Waiting for the trader.")
                self._give(need_int(action, "slot", 0, 2), now)
                return
            if seat != self.active:
                raise GameError("Not your turn to trade.")
            if kind == "done":
                if self.must_trade_now(seat):
                    raise GameError("You still owe a trade to every trader you haven't traded with.")
                self.event("done", f"{self.name(seat)} stops trading.")
                self._next_trader_turn(now)
                return
            if kind != "offer":
                raise GameError("Offer a card or stop trading.")
            slot = need_int(action, "slot", 0, 3)
            if self.revealed[seat][slot]:
                raise GameError("You can only trade a face-down card.")
            t = action.get("trader")
            if t not in self.traders:
                raise GameError("Choose a trader.")
            if t in self.traded[seat]:
                raise GameError("You have already traded with them.")
            self.offer = {"duelist": seat, "slot": slot, "trader": t}
            self.event("offer", f"{self.name(seat)} offers a card to {self.tname(t)}.")
            if isinstance(t, str):  # the house answers at once
                self._give(self.rng.randrange(3), now)
            else:
                self.set_timer(now, self.opts["turn"])
            return
        raise GameError("Not now.")

    def _do_reveal(self, now: float) -> None:
        for d in (0, 1):
            self.revealed[d][self.picks[d]] = True
        self.stage += 1
        shown = [card_label(self.hands[d][self.picks[d]]) for d in (0, 1)]
        self.event("reveal", f"Reveal {self.stage}: {self.name(0)} shows {shown[0]}, {self.name(1)} shows {shown[1]}.")
        if self.stage >= 4:
            self._end()
        else:
            self._to_trade(now)

    def _give(self, k: int, now: float) -> None:
        o = self.offer
        d, slot, t = o["duelist"], o["slot"], o["trader"]
        mine = self.hands[d][slot]
        theirs = self.trader_hands[t][k]
        self.hands[d][slot] = theirs
        self.trader_hands[t][k] = mine
        self.traded[d].add(t)
        self.log.append({"duelist": d, "trader": t if isinstance(t, int) else -1 - int(t[1:])})
        self.event("trade", f"{self.tname(t)} hands {self.name(d)} a card in return.")
        self.event("swap", f"You gave {card_label(mine)} and got {card_label(theirs)}.", to=[d])
        if isinstance(t, int):
            self.event("swap", f"You took {card_label(mine)} and gave {card_label(theirs)}.", to=[t])
        self.offer = None
        if self.trades_left(d):
            self.set_timer(now, self.opts["turn"])
        else:
            self._next_trader_turn(now)

    def _end(self) -> None:
        keys = [hand_key(self.hands[d]) for d in (0, 1)]
        self.winner = None if keys[0] == keys[1] else (0 if keys[0] > keys[1] else 1)
        for d in (0, 1):
            h = self.hands[d]
            kind = "holds the grey 0" if keys[d][0] == -1 else ("has a prism" if keys[d][0] == 1 else "has no prism")
            self.event("final", f"{self.name(d)} {kind}: {', '.join(card_label(c) for c in h)}.")
        self.phase = "done"
        self.finish()

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "back":
            for t in self.awaiting():
                self.backing[t] = self.rng.randrange(2)
            self.event("start", "Time's up: undecided traders back a duelist at random.")
            self._to_reveal(now)
            return
        for seat in self.awaiting():
            if self.finished or seat not in self.awaiting():
                continue
            action = self.bot_action(seat)
            if action:
                self.event("timeout", f"{self.name(seat)} ran out of time.")
                self.act(seat, action, now)
            if self.phase == "trade":
                return  # one step at a time while trading

    # ---- views ----------------------------------------------------------------------------
    def view(self, seat: int | None) -> dict:
        done = self.finished

        def show(d: int) -> list:
            return [list(c) if (done or self.revealed[d][k] or seat == d) else None for k, c in enumerate(self.hands[d])]

        traders = []
        for t in self.traders:
            traders.append(
                {
                    "id": t,
                    "name": self.tname(t),
                    "cards": [list(c) for c in self.trader_hands[t]] if (done or seat == t) else None,
                    "tradedWith": [d for d in (0, 1) if t in self.traded[d]],
                }
            )
        return {
            "phase": self.phase,
            "stage": self.stage,
            "hands": [show(0), show(1)],
            "revealed": [list(r) for r in self.revealed],
            "traders": traders,
            "picked": sorted(self.picks) if self.phase == "reveal" else [],
            "active": self.active if self.phase == "trade" else None,
            "offer": ({"duelist": self.offer["duelist"], "trader": self.offer["trader"], "card": list(self.hands[self.offer["duelist"]][self.offer["slot"]]) if seat == self.offer["trader"] else None} if self.phase == "trade" and self.offer else None),
            "mustTrade": self.must_trade_now(seat) if seat in (0, 1) and self.phase == "trade" else False,
            "backing": {str(k): v for k, v in self.backing.items()} if done else ({str(seat): self.backing[seat]} if seat in self.backing else {}),
            "winner": getattr(self, "winner", None) if done else None,
            "keys": [list(hand_key(self.hands[d])) for d in (0, 1)] if done else None,
        }

    def results(self) -> list[dict]:
        w = self.winner
        out = []
        for s in range(self.n):
            if s < 2:
                won = w == s
                k = hand_key(self.hands[s])
                label = "grey 0" if k[0] == -1 else (f"prism {k[1]}" if k[0] == 1 else "no prism")
                out.append({"seat": s, "rank": 1 if (w is None or won) else 2, "score": k[1] if k[0] == 1 else 0, "won": won, "label": label})
            else:
                b = self.backing.get(s)
                won = w is not None and b == w
                out.append({"seat": s, "rank": 1 if won else 2, "score": int(won), "won": won, "label": f"backed {self.name(b) if b is not None else 'nobody'}"})
        return out

    # ---- bots -----------------------------------------------------------------------------
    def _bad_slots(self, d: int) -> list[int]:
        """Face-down slots worth trading away: duplicates, the 0, or low cards."""
        hand = self.hands[d]
        hidden = self.hidden_slots(d)
        scored = []
        for k in hidden:
            c, v = hand[k]
            clash = sum(1 for j, (c2, v2) in enumerate(hand) if j != k and (c2 == c or v2 == v))
            badness = (100 if v == 0 else 0) + 10 * clash + (10 - v)
            scored.append((badness, k))
        scored.sort(reverse=True)
        return [k for b, k in scored if b >= 10] or ([scored[0][1]] if scored else [])

    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat not in self.awaiting():
            return None
        if self.phase == "back":
            return {"type": "back", "duelist": self.rng.randrange(2)}
        if self.phase == "reveal":
            hidden = self.hidden_slots(seat)
            bad = set(self._bad_slots(seat))
            keep = [k for k in hidden if k not in bad] or hidden
            best = max(keep, key=lambda k: self.hands[seat][k][1])
            return {"type": "reveal", "slot": best}
        if self.phase == "trade" and self.offer is not None:
            d = self.offer["duelist"]
            helpful = self.backing.get(seat) == d
            shown = [c for k, c in enumerate(self.hands[d]) if self.revealed[d][k]]

            def fit(card: tuple) -> int:
                c, v = card
                if v == 0:
                    return -100
                return v - 20 * sum(1 for c2, v2 in shown if c2 == c or v2 == v)

            hand = self.trader_hands[seat]
            pick = max(range(3), key=lambda k: fit(hand[k])) if helpful else min(range(3), key=lambda k: fit(hand[k]))
            return {"type": "give", "slot": pick}
        if self.phase == "trade":
            left = self.trades_left(seat)
            bad = self._bad_slots(seat)
            hidden = self.hidden_slots(seat)
            if left and (self.must_trade_now(seat) or (bad and self.rng.random() < 0.7)) and hidden:
                slot = bad[0] if bad and bad[0] in hidden else hidden[0]
                return {"type": "offer", "slot": slot, "trader": self.rng.choice(left)}
            if self.must_trade_now(seat):
                return {"type": "offer", "slot": hidden[0], "trader": left[0]}
            return {"type": "done"}
        return None
