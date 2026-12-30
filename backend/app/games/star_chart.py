"""Star Chart: pick a number, dodge the crowd, and collect constellations.

Each round the sky holds seven coloured stars and a black one. Everyone
secretly picks a card from 1 to 5. Cards that match another player's are
void; the rest take stars in ascending order, each taking exactly as many as
their card says (while stars last). Three red make the Ram, four yellow the
Archer, five blue the Queen, six green the Harp; white stars are wild. Form
three different constellations to win at once. Take three black stars and
you're out.
"""

from __future__ import annotations

import itertools
import math
from collections import Counter

from .base import Game, GameError, need_int, option

COLOURS = ["red", "yellow", "blue", "green", "white"]
WEIGHTS = [25, 25, 22, 18, 10]
SKY_COLOURED = 7  # grows with bigger tables: n + 3
MAX_BLACK = 2
CONSTELLATIONS = [
    {"id": "ram", "name": "the Ram", "colour": "red", "size": 3, "points": 2},
    {"id": "archer", "name": "the Archer", "colour": "yellow", "size": 4, "points": 3},
    {"id": "queen", "name": "the Queen", "colour": "blue", "size": 5, "points": 5},
    {"id": "harp", "name": "the Harp", "colour": "green", "size": 6, "points": 7},
]
BY_ID = {c["id"]: c for c in CONSTELLATIONS}
WIN_AT = 3
BUST_AT = 3
PICK_SECONDS = 15


def best_forming(held: dict[str, int], formed: list[str]) -> list[str]:
    """The constellations to form now: as many as possible, then most points, then fewest wild stars."""
    open_ = [c for c in CONSTELLATIONS if c["id"] not in formed]
    best, best_key = [], (0, 0, 0)
    for k in range(1, len(open_) + 1):
        for combo in itertools.combinations(open_, k):
            wild = 0
            for c in combo:
                wild += max(0, c["size"] - held[c["colour"]])
            if wild <= held["white"]:
                key = (len(combo), sum(c["points"] for c in combo), -wild)
                if key > best_key:
                    best, best_key = [c["id"] for c in combo], key
    return best


class StarChart(Game):
    id = "star-chart"
    min_players = 3
    max_players = 9
    options_schema = {
        "rounds": option(12, [8, 10, 12, 15]),
        "choose": option(20, [10, 15, 20, 30]),
    }

    def setup(self, now: float) -> None:
        self.held = [{**{c: 0 for c in COLOURS}, "black": 0} for _ in range(self.n)]
        self.formed: list[list[str]] = [[] for _ in range(self.n)]
        self.points = [0] * self.n
        self.collected = [0] * self.n
        self.sky: list[dict] = []
        self.next_star = 1
        self.round = 0
        self.phase = "choose"
        self.choice: dict[int, int] = {}
        self.cards: list[int | None] | None = None
        self.order: list[tuple[int, int]] = []
        self.picker = 0
        self.picks: list[dict] = []
        self.last_round: dict | None = None
        self.winner: int | None = None
        self.bust: int | None = None
        self.now = now
        self._new_round(now)

    # ---- flow ---------------------------------------------------------------------------------
    def _star(self, colour: str) -> dict:
        s = {"id": self.next_star, "colour": colour}
        self.next_star += 1
        return s

    def _new_round(self, now: float) -> None:
        if self.round:
            self.last_round = {"round": self.round, "cards": self.cards, "picks": self.picks}
        if self.round >= self.opts["rounds"]:
            self.event("end", "The last round is over. The sky closes.")
            self.finish()
            return
        self.round += 1
        while sum(1 for s in self.sky if s["colour"] != "black") < max(SKY_COLOURED, self.n + 3):
            self.sky.append(self._star(self.rng.choices(COLOURS, WEIGHTS)[0]))
        if sum(1 for s in self.sky if s["colour"] == "black") < MAX_BLACK:
            self.sky.append(self._star("black"))
        self.rng.shuffle(self.sky)
        self.phase = "choose"
        self.choice = {}
        self.cards = None
        self.order = []
        self.picker = 0
        self.picks = []
        self.set_timer(now, self.opts["choose"])

    def _reveal(self, now: float) -> None:
        self.cards = [self.choice.get(p) for p in range(self.n)]
        counts = Counter(self.choice.values())
        self.order = sorted((n, p) for p, n in self.choice.items() if counts[n] == 1)
        clashes = sorted(n for n, k in counts.items() if k > 1)
        text = ", ".join(f"{self.name(p)} {self.choice[p]}" for p in sorted(self.choice))
        if clashes:
            text += f". Void: {', '.join(str(c) for c in clashes)}."
        self.event("reveal", f"Cards: {text}")
        self.phase = "pick"
        self.picker = 0
        self._next_picker(now)

    def _next_picker(self, now: float) -> None:
        if self.picker >= len(self.order) or not self.sky:
            self._new_round(now)
            return
        self.set_timer(now, PICK_SECONDS)

    def current(self) -> int | None:
        if self.phase == "pick" and self.picker < len(self.order):
            return self.order[self.picker][1]
        return None

    def need(self) -> int:
        return min(self.order[self.picker][0], len(self.sky)) if self.current() is not None else 0

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "choose":
            return [p for p in range(self.n) if p not in self.choice]
        cur = self.current()
        return [] if cur is None else [cur]

    def _take(self, seat: int, ids: list[int], now: float) -> None:
        taken = [s for s in self.sky if s["id"] in ids]
        self.sky = [s for s in self.sky if s["id"] not in ids]
        for s in taken:
            self.held[seat][s["colour"]] += 1
            if s["colour"] != "black":
                self.collected[seat] += 1
        colours = sorted((s["colour"] for s in taken), key=lambda c: (COLOURS + ["black"]).index(c))
        self.picks.append({"seat": seat, "n": self.order[self.picker][0], "taken": colours})
        self.event("take", f"{self.name(seat)} takes {', '.join(colours)}.")
        if self.held[seat]["black"] >= BUST_AT:
            self.bust = seat
            self.event("bust", f"{self.name(seat)} has {BUST_AT} black stars and falls out of the sky.")
            self.finish()
            return
        for cid in best_forming(self.held[seat], self.formed[seat]):
            c = BY_ID[cid]
            use = min(self.held[seat][c["colour"]], c["size"])
            self.held[seat][c["colour"]] -= use
            self.held[seat]["white"] -= c["size"] - use
            self.formed[seat].append(cid)
            self.points[seat] += c["points"]
            self.event("form", f"{self.name(seat)} completes {c['name']} (+{c['points']}).")
        if len(self.formed[seat]) >= WIN_AT:
            self.winner = seat
            self.event("win", f"{self.name(seat)} has charted {WIN_AT} constellations!")
            self.finish()
            return
        self.picker += 1
        self._next_picker(now)

    # ---- actions ------------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The sky has closed.")
        self.now = now
        kind = action.get("type")
        if kind == "choose":
            if self.phase != "choose":
                raise GameError("Cards are already revealed.")
            self.choice[seat] = need_int(action, "n", 1, 5)
            if len(self.choice) == self.n:
                self._reveal(now)
        elif kind == "take":
            if seat != self.current():
                raise GameError("It isn't your pick.")
            ids = action.get("stars")
            if not isinstance(ids, list) or len(set(ids)) != len(ids) or not all(isinstance(i, int) for i in ids):
                raise GameError("Pick some stars.")
            if len(ids) != self.need():
                raise GameError(f"Take exactly {self.need()} star{'s' if self.need() != 1 else ''}.")
            if not set(ids) <= {s["id"] for s in self.sky}:
                raise GameError("Those stars aren't in the sky.")
            self._take(seat, ids, now)
        else:
            raise GameError("Choose a card or take stars.")

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        self.now = now
        if self.phase == "choose":
            for p in range(self.n):
                if p not in self.choice:
                    self.choice[p] = self.rng.randint(1, 5)
            self._reveal(now)
        elif self.current() is not None:
            seat = self.current()
            self._take(seat, self._best_take(seat, self.need()), now)

    # ---- outcome ------------------------------------------------------------------------------
    def results(self) -> list[dict]:
        def key(p: int) -> tuple:
            return (p == self.winner, p != self.bust, self.points[p], self.collected[p])

        order = sorted(range(self.n), key=key, reverse=True)
        out, rank, prev = [], 0, None
        for pos, p in enumerate(order):
            if key(p) != prev:
                rank, prev = pos + 1, key(p)
            label = f"{self.points[p]} pts · {len(self.formed[p])} constellations · {self.collected[p]} stars"
            if p == self.bust:
                label = f"fell to {BUST_AT} black stars · " + label
            out.append({"seat": p, "rank": rank, "score": self.points[p], "won": rank == 1, "label": label})
        return out

    def view(self, seat: int | None) -> dict:
        cur = self.current()
        return {
            "phase": self.phase,
            "round": self.round,
            "rounds": self.opts["rounds"],
            "sky": self.sky,
            "chosen": sorted(self.choice) if self.phase == "choose" else [],
            "mine": self.choice.get(seat) if seat is not None else None,
            "cards": self.cards,
            "order": [{"n": n, "seat": p} for n, p in self.order],
            "picker": cur,
            "need": self.need(),
            "picks": self.picks,
            "lastRound": self.last_round,
            "held": self.held,
            "formed": self.formed,
            "points": self.points,
            "collected": self.collected,
            "constellations": CONSTELLATIONS,
            "winAt": WIN_AT,
            "bustAt": BUST_AT,
            "winner": self.winner,
            "bust": self.bust,
            "chooseSecs": self.opts["choose"],
            "pickSecs": PICK_SECONDS,
        }

    # ---- bots ---------------------------------------------------------------------------------
    def _useful(self, held: dict[str, int], formed: list[str], colour: str) -> float:
        if colour == "black":
            return -5.0 * (held["black"] + 1) ** 1.5
        best = 0.15
        for c in CONSTELLATIONS:
            if c["id"] in formed or colour not in (c["colour"], "white"):
                continue
            need = c["size"] - held[c["colour"]] - held["white"]
            if need <= 0:
                continue
            best = max(best, c["points"] / need * (0.85 if colour == "white" else 1.0))
        return best

    def _best_take(self, seat: int, k: int) -> list[int]:
        held = dict(self.held[seat])
        left = list(self.sky)
        out = []
        for _ in range(k):
            s = max(left, key=lambda s: self._useful(held, self.formed[seat], s["colour"]) + self.rng.random() * 0.01)
            left.remove(s)
            held[s["colour"]] += 1
            out.append(s["id"])
        return out

    def _choose_n(self, seat: int) -> int:
        """Imagine the others' cards a few dozen times and see what each card would bring home."""
        vals = sorted((self._useful(self.held[seat], self.formed[seat], s["colour"]) for s in self.sky), reverse=True)
        others = self.n - 1
        scores = [0.0] * 5
        for _ in range(40):
            cards = [self.rng.choices(range(1, 6), [2, 3, 3, 3, 2])[0] for _ in range(others)]
            counts = Counter(cards)
            for n in range(1, 6):
                if counts[n]:
                    continue  # a clash: nothing this round
                before = sum(c for c in cards if c < n and counts[c] == 1)
                scores[n - 1] += sum(vals[before : before + n]) / 40
        top = max(scores)
        weights = [math.exp((v - top) / 0.8) for v in scores]
        return self.rng.choices(range(1, 6), weights)[0]

    def bot_action(self, seat: int) -> dict | None:
        if self.finished:
            return None
        if self.phase == "choose" and seat not in self.choice:
            return {"type": "choose", "n": self._choose_n(seat)}
        if seat == self.current():
            return {"type": "take", "stars": self._best_take(seat, self.need())}
        return None
