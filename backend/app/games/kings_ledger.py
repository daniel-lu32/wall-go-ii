"""The King's Ledger: loyalists keep the books, hidden rebels cook them.

About a third of the table are rebels, who know each other. Two ledgers must
each be filled with digits that never go down. Every round, the players who
are free enter the counting room one at a time in a secret order: each draws
four digits and writes one on a ledger. Entries are anonymous; only the
entrant number is shown. If either ledger's total goes over the limit, the
rebels have nearly won. After each round, players may claim which entrant
they were, then elect a King, who sends two players to jail for the next
round. Fill both ledgers safely and the loyalists win. If a ledger breaks, a
final King is elected and jails two: if both are rebels, the loyalists still
win.
"""

from __future__ import annotations

from collections import Counter

from .base import Game, GameError, need_seat, option

HAND = 4
JAIL = 2
MAX_ROUNDS = 12


class KingsLedger(Game):
    id = "kings-ledger"
    min_players = 6
    max_players = 12
    options_schema = {"turn": option(15, [10, 15, 20, 30]), "talk": option(45, [30, 45, 60, 90])}

    def setup(self, now: float) -> None:
        seats = list(range(self.n))
        self.rng.shuffle(seats)
        self.rebels = set(seats[: self.n // 3])
        self.slots = self.n + 3
        self.limit = round(7.5 * self.slots)
        self.ledgers: list[list[dict]] = [[], []]
        self.deck: list[int] = []
        self.round = 0
        self.jailed: set[int] = set()
        self.kings: list[dict] = []
        self.claims: list[dict[int, int]] = []
        self.entrants: list[list[int]] = []  # per round, seat of entrant 1, 2, ...
        self.winner: str | None = None
        self.how = ""
        self.final = False
        self.event("open", "Check your allegiance. The first round of counting begins.")
        self._next_round(now)

    # ---- helpers ------------------------------------------------------------------------------
    def total(self, k: int) -> int:
        return sum(e["digit"] for e in self.ledgers[k])

    def last(self, k: int) -> int:
        return self.ledgers[k][-1]["digit"] if self.ledgers[k] else 0

    def full(self) -> bool:
        return all(len(l) >= self.slots for l in self.ledgers)

    def options_for(self, hand: list[int]) -> list[tuple[int, int]]:
        """(hand index, ledger) pairs that are legal."""
        return [(i, k) for i, d in enumerate(hand) for k in (0, 1) if len(self.ledgers[k]) < self.slots and d >= self.last(k)]

    def free(self) -> list[int]:
        return [p for p in range(self.n) if p not in self.jailed]

    # ---- flow ---------------------------------------------------------------------------------
    def _next_round(self, now: float) -> None:
        if self.round >= MAX_ROUNDS:
            self._end("loyalists", "The books are closed without breaking the limit.")
            return
        self.round += 1
        order = self.free()
        self.rng.shuffle(order)
        self.entrants.append(order)
        self.claims.append({})
        self.turn = 0
        self.phase = "place"
        self.event("round", f"Round {self.round}: {len(order)} entrants, one at a time.")
        self._enter(now)

    def _enter(self, now: float) -> None:
        if len(self.deck) < HAND:
            self.deck = [d for d in range(10) for _ in range(10)]
            self.rng.shuffle(self.deck)
        self.hand = [self.deck.pop() for _ in range(HAND)]
        self.set_timer(now, self.opts["turn"])

    def entrant(self) -> int:
        return self.entrants[-1][self.turn]

    def _placed(self, now: float) -> None:
        if any(self.total(k) > self.limit for k in (0, 1)):
            k = 0 if self.total(0) > self.limit else 1
            self.event("bust", f"Ledger {'AB'[k]} breaks the limit ({self.total(k)} > {self.limit})! One last chance: elect a final King.")
            self.final = True
            self._court(now)
            return
        if self.full():
            self._end("loyalists", "Both ledgers are full and within the limit. The loyalists win!")
            return
        self.turn += 1
        if self.turn >= len(self.entrants[-1]):
            self._court(now)
            return
        self._enter(now)

    def _court(self, now: float) -> None:
        self.phase = "court"
        self.votes: dict[int, int] = {}
        self.set_timer(now, self.opts["talk"])

    def _crown(self, now: float) -> None:
        voters = self.free()
        tally = Counter(self.votes.get(p) for p in voters if self.votes.get(p) is not None)
        if tally:
            top = max(tally.values())
            king = self.rng.choice(sorted(p for p, c in tally.items() if c == top))
        else:
            king = self.rng.choice(voters)
        self.king = king
        self.kings.append({"round": self.round, "king": king, "votes": {str(p): v for p, v in self.votes.items()}, "final": self.final})
        self.phase = "jail"
        self.event("king", f"{self.name(king)} is crowned{' the final King' if self.final else ''}. They'll jail two players.")
        self.set_timer(now, self.opts["talk"])

    def _jail(self, picks: list[int], now: float) -> None:
        self.kings[-1]["jailed"] = sorted(picks)
        names = " and ".join(self.name(p) for p in picks)
        if self.final:
            if all(p in self.rebels for p in picks):
                self._end("loyalists", f"The final King jails {names}: both rebels! The loyalists win after all.")
            else:
                self._end("rebels", f"The final King jails {names}. Not both rebels: the rebels win.")
            return
        self.jailed = set(picks)
        self.event("jail", f"{names} spend next round in jail.")
        self._next_round(now)

    def _end(self, side: str, text: str) -> None:
        self.winner = side
        self.how = text
        self.event("end", text)
        self.finish()

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "place":
            return [self.entrant()]
        if self.phase == "court":
            return [p for p in self.free() if p not in self.votes]
        return [self.king]

    # ---- actions ------------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The books are closed.")
        kind = action.get("type")
        if kind == "place":
            if self.phase != "place" or seat != self.entrant():
                raise GameError("It isn't your turn in the counting room.")
            i, k = action.get("index"), action.get("ledger")
            if (i, k) not in self.options_for(self.hand):
                raise GameError("That digit can't go there: ledgers never go down.")
            self._write(seat, self.hand[i], k)
            self._placed(now)
        elif kind == "pass":
            if self.phase != "place" or seat != self.entrant():
                raise GameError("It isn't your turn.")
            if self.options_for(self.hand):
                raise GameError("One of your digits fits: you must write it.")
            self.event("pass", f"Entrant #{self.turn + 1} had nothing that fit.")
            self._placed(now)
        elif kind == "claim":
            if self.phase not in ("court", "jail"):
                raise GameError("Claims come after the counting.")
            n = action.get("entrant")
            if not isinstance(n, int) or not 1 <= n <= len(self.entrants[-1]):
                raise GameError("Claim an entrant number from this round.")
            if seat not in self.entrants[-1]:
                raise GameError("You didn't enter this round.")
            self.claims[-1][seat] = n
        elif kind == "vote":
            if self.phase != "court" or seat in self.jailed:
                raise GameError("You can't vote now.")
            target = need_seat(self, action, not_self=seat)
            if target in self.jailed:
                raise GameError("Prisoners can't be King.")
            self.votes[seat] = target
            if all(p in self.votes for p in self.free()):
                self._crown(now)
        elif kind == "jail":
            if self.phase != "jail" or seat != self.king:
                raise GameError("Only the King jails.")
            picks = action.get("seats")
            if not isinstance(picks, list) or len(set(picks)) != JAIL or not all(isinstance(p, int) and 0 <= p < self.n and p != seat for p in picks):
                raise GameError(f"Pick {JAIL} other players.")
            self._jail(list(set(picks)), now)
        else:
            raise GameError("Unknown action.")

    def _write(self, seat: int, digit: int, k: int) -> None:
        before = self.last(k)
        self.ledgers[k].append({"digit": digit, "entrant": self.turn + 1, "round": self.round, "rise": digit - before})
        self.hand = []
        self.event("write", f"Entrant #{self.turn + 1} writes {digit} on ledger {'AB'[k]}.")

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "place":
            opts = self.options_for(self.hand)
            if opts:
                i, k = self._gentle(opts)
                self._write(self.entrant(), self.hand[i], k)
            self._placed(now)
        elif self.phase == "court":
            self._crown(now)
        else:
            self._jail(self._jail_pick(self.king), now)

    # ---- outcome ------------------------------------------------------------------------------
    def results(self) -> list[dict]:
        out = []
        for p in range(self.n):
            side = "rebels" if p in self.rebels else "loyalists"
            won = side == self.winner
            out.append({"seat": p, "rank": 1 if won else 2, "score": int(won), "won": won, "label": "Rebel" if p in self.rebels else "Loyalist"})
        return out

    def view(self, seat: int | None) -> dict:
        me = seat if seat is not None and 0 <= seat < self.n else None
        done = self.finished
        my_turn = me is not None and self.phase == "place" and not done and self.entrant() == me
        mine = None
        if me is not None:
            mine = {
                "rebel": me in self.rebels,
                "rebels": sorted(self.rebels) if me in self.rebels else [],
                "entrant": self.entrants[-1].index(me) + 1 if me in self.entrants[-1] else None,
                "hand": self.hand if my_turn else None,
                "options": [list(o) for o in self.options_for(self.hand)] if my_turn else None,
                "vote": self.votes.get(me) if self.phase == "court" else None,
            }
        return {
            "phase": self.phase,
            "round": self.round,
            "slots": self.slots,
            "limit": self.limit,
            "ledgers": self.ledgers,
            "totals": [self.total(0), self.total(1)],
            "entrantsThisRound": len(self.entrants[-1]),
            "inRoom": self.turn + 1 if self.phase == "place" and not done else None,
            "jailed": sorted(self.jailed),
            "claims": [{str(p): n for p, n in c.items()} for c in self.claims],
            "voted": sorted(self.votes) if self.phase == "court" else [],
            "king": self.king if self.phase == "jail" and not done else None,
            "kings": self.kings,
            "final": self.final,
            "rebelCount": len(self.rebels),
            "me": mine,
            "roles": ["rebel" if p in self.rebels else "loyalist" for p in range(self.n)] if done else None,
            "order": self.entrants if done else None,
            "winner": self.winner,
            "how": self.how,
            "turnTime": self.opts["turn"],
            "talkTime": self.opts["talk"],
        }

    # ---- bots ---------------------------------------------------------------------------------
    def _gentle(self, opts: list[tuple[int, int]]) -> tuple[int, int]:
        return min(opts, key=lambda o: (self.hand[o[0]] - self.last(o[1]), self.hand[o[0]], self.total(o[1])))

    def suspicion(self, seat: int) -> list[float]:
        """What `seat` makes of everyone, from public claims and their own entries."""
        s = [0.0] * self.n
        for r, claims in enumerate(self.claims):
            entries = {e["entrant"]: e for k in (0, 1) for e in self.ledgers[k] if e["round"] == r + 1}
            mine = self.entrants[r].index(seat) + 1 if seat in self.entrants[r] else None
            counts = Counter(claims.values())
            for p, n in claims.items():
                e = entries.get(n)
                if e:
                    s[p] += max(0, e["rise"] - 1) * 0.6
                if n == mine and p != seat:
                    s[p] += 50  # they claimed my number: certainly lying
                elif counts[n] > 1:
                    s[p] += 2
            for p in self.entrants[r]:
                if p not in claims and p != seat:
                    s[p] += 1.5
        s[seat] = -99
        return [x + self.rng.random() * 0.3 for x in s]

    def _jail_pick(self, king: int) -> list[int]:
        others = [p for p in range(self.n) if p != king]
        if king in self.rebels:
            loyal = [p for p in others if p not in self.rebels]
            sus = self.suspicion(king)
            pool = sorted(loyal, key=lambda p: sus[p])  # the most trusted loyalists are the biggest threat
            return (pool + [p for p in others if p not in pool])[:JAIL]
        sus = self.suspicion(king)
        return sorted(others, key=lambda p: -sus[p])[:JAIL]

    def bot_action(self, seat: int) -> dict | None:
        if self.finished:
            return None
        if self.phase == "place" and seat == self.entrant():
            opts = self.options_for(self.hand)
            if not opts:
                return {"type": "pass"}
            if seat in self.rebels:
                urge = 0.35 + 0.1 * self.round
                if self.rng.random() < urge:
                    target = max((0, 1), key=lambda k: self.total(k) / self.limit if len(self.ledgers[k]) < self.slots else -1)
                    i, k = max(opts, key=lambda o: (o[1] == target, self.hand[o[0]]))
                    return {"type": "place", "index": i, "ledger": k}
            i, k = self._gentle(opts)
            return {"type": "place", "index": i, "ledger": k}
        if self.phase == "court" and seat not in self.jailed and seat not in self.votes:
            if seat in self.entrants[-1] and seat not in self.claims[-1]:
                mine = self.entrants[-1].index(seat) + 1
                entries = {e["entrant"]: e for k in (0, 1) for e in self.ledgers[k] if e["round"] == self.round}
                claim = mine
                if seat in self.rebels and entries.get(mine, {}).get("rise", 0) > 2:
                    calm = [n for n, e in entries.items() if e["rise"] <= 1 and n not in self.claims[-1].values()]
                    if calm:
                        claim = self.rng.choice(calm)
                return {"type": "claim", "entrant": claim}
            choices = [p for p in self.free() if p != seat]
            if seat in self.rebels:
                mates = [p for p in choices if p in self.rebels]
                target = self.rng.choice(mates) if mates and self.rng.random() < 0.7 else self.rng.choice(choices)
            else:
                sus = self.suspicion(seat)
                target = min(choices, key=lambda p: sus[p])
            return {"type": "vote", "target": target}
        if self.phase == "jail" and seat == self.king:
            return {"type": "jail", "seats": self._jail_pick(seat)}
        return None
