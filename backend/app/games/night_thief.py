"""Night Thief: two villages, one hidden thief, and an exile every night.

Players are split into two villages; one player is secretly the thief, and
everyone else starts with ten gold. Each night every village votes to exile
one of its own. If a village with the thief doesn't exile them, the thief
steals one gold from every other member. Exiles always swap villages. Every
second night the table sees everyone's gold, shuffled so nobody knows whose
is whose. After the last night, the richest player in the village without
the thief wins; the thief wins instead if they end up richest of all.
"""

from __future__ import annotations

from collections import Counter

from .base import Game, GameError, need_seat, option

START_GOLD = 10


class NightThief(Game):
    id = "night-thief"
    min_players = 5
    max_players = 12
    options_schema = {
        "nights": option(10, [6, 8, 10]),
        "turn": option(45, [20, 30, 45, 60, 90]),
    }

    def setup(self, now: float) -> None:
        seats = list(range(self.n))
        self.rng.shuffle(seats)
        small = max(2, round(self.n * 3 / 8))
        self.village = [0] * self.n
        for k, s in enumerate(seats):
            self.village[s] = 1 if k < small else 0
        self.thief = self.rng.randrange(self.n)
        self.gold = [0 if i == self.thief else START_GOLD for i in range(self.n)]
        self.night = 0
        self.history: list[dict] = []
        self.tallies: list[dict] = []
        self._next_night(now)

    def _next_night(self, now: float) -> None:
        if self.night >= self.opts["nights"]:
            self.event("dawn", f"The last night is over. The thief was {self.name(self.thief)}.", reveal=True)
            self.finish()
            return
        self.night += 1
        self.votes: dict[int, int] = {}
        self.set_timer(now, self.opts["turn"])

    def members(self, v: int) -> list[int]:
        return [i for i in range(self.n) if self.village[i] == v]

    def awaiting(self) -> list[int]:
        return [] if self.finished else [i for i in range(self.n) if i not in self.votes]

    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The game is over.")
        if action.get("type") != "vote":
            raise GameError("Vote to exile someone from your village.")
        if seat in self.votes:
            raise GameError("You have already voted tonight.")
        target = need_seat(self, action, not_self=seat)
        if self.village[target] != self.village[seat]:
            raise GameError("You can only exile someone from your own village.")
        self.votes[seat] = target
        if not self.awaiting():
            self._dawn(now)

    def _exile(self, v: int) -> int:
        tally = Counter(t for s, t in self.votes.items() if self.village[s] == v)
        top = max(tally.values())
        return self.rng.choice(sorted(t for t, c in tally.items() if c == top))

    def _dawn(self, now: float) -> None:
        exiled = [self._exile(0), self._exile(1)]
        thief_village = self.village[self.thief]
        stolen = 0
        if exiled[thief_village] != self.thief:
            for i in self.members(thief_village):
                if i != self.thief and self.gold[i] > 0:
                    self.gold[i] -= 1
                    stolen += 1
            self.gold[self.thief] += stolen
        self.history.append(
            {
                "night": self.night,
                "villages": [self.members(0), self.members(1)],
                "exiled": exiled,
                "votes": {str(k): v for k, v in self.votes.items()},
            }
        )
        for v in (0, 1):
            self.village[exiled[v]] = 1 - v
        self.event(
            "dawn",
            f"Night {self.night}: {self.name(exiled[0])} leaves the East village, {self.name(exiled[1])} leaves the West.",
            exiled=exiled,
        )
        # the thief's own record of what they took, for their eyes only
        self.event("loot", f"You stole {stolen} gold tonight." if stolen else "You couldn't steal anything tonight.", to=[self.thief])
        if self.night % 2 == 0:
            self.tallies.append({"night": self.night, "gold": sorted(self.gold, reverse=True)})
            self.event("tally", f"The gold count after night {self.night}: {', '.join(map(str, sorted(self.gold, reverse=True)))}.")
        self._next_night(now)

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        for i in self.awaiting():
            others = [j for j in self.members(self.village[i]) if j != i]
            self.votes[i] = self.rng.choice(others)
        self._dawn(now)

    def view(self, seat: int | None) -> dict:
        done = self.finished
        return {
            "night": self.night,
            "nights": self.opts["nights"],
            "village": list(self.village),
            "history": self.history,
            "tallies": self.tallies,
            "voted": sorted(self.votes) if not done else [],
            "myVote": self.votes.get(seat) if seat is not None and not done else None,
            "isThief": seat == self.thief if seat is not None else False,
            "thief": self.thief if done else None,
            "gold": list(self.gold) if done else None,
            "myGold": self.gold[seat] if seat is not None and seat == self.thief else None,
        }

    def results(self) -> list[dict]:
        thief_rich = all(self.gold[self.thief] > self.gold[i] for i in range(self.n) if i != self.thief)
        safe = 1 - self.village[self.thief]

        def won(i: int) -> bool:
            if i == self.thief:
                return thief_rich
            return self.village[i] == safe and not thief_rich

        order = sorted(range(self.n), key=lambda i: (not won(i), i == self.thief, -self.gold[i]))
        out, rank, prev = [], 0, None
        for pos, i in enumerate(order):
            key = (won(i), i == self.thief, self.gold[i])
            if key != prev:
                rank, prev = pos + 1, key
            role = "thief" if i == self.thief else ("East" if self.village[i] == 0 else "West")
            out.append({"seat": i, "rank": rank, "score": self.gold[i], "won": won(i), "label": f"{role} · {self.gold[i]} gold"})
        return out

    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat in self.votes:
            return None
        others = [j for j in self.members(self.village[seat]) if j != seat]
        if seat != self.thief:
            # Light suspicion: people who arrived recently are slightly more suspect.
            weights = []
            for j in others:
                moved = sum(1 for h in self.history[-3:] if j in h["exiled"])
                weights.append(1.0 + moved)
            return {"type": "vote", "target": self.rng.choices(others, weights)[0]}
        return {"type": "vote", "target": self.rng.choice(others)}
