"""Graveyard Dash: back two monsters, then push the race with everyone's coins.

Five monsters race to the gate. Before the start, everyone secretly backs two
of them; their three other monster coins go into a shared box. Each round the
box is shared out, three coins each, and everyone places their coins on the
Move 1, Move 2 and Move 4 squares. On each square the monster with the most
coins moves that far (a tie hands it to the next unique count). The first
monster through the gate ends the race; backers of the first three home score
3, 2 and 1.
"""

from __future__ import annotations

from collections import Counter

from .base import Game, GameError, option

MONSTERS = ["ghost", "werewolf", "witch", "pumpkin", "skeleton"]
SQUARES = [1, 2, 4]
TRACK = 15
DRAW = 3
PLACE_POINTS = [3, 2, 1]
MAX_ROUNDS = 40


def mover(coins: list[str]) -> str | None:
    """The monster that moves from a square: the most coins, ties passing down to the next unique count."""
    counts = Counter(coins)
    for level in sorted(set(counts.values()), reverse=True):
        who = [m for m, c in counts.items() if c == level]
        if len(who) == 1:
            return who[0]
    return None


class GraveyardDash(Game):
    id = "graveyard-dash"
    min_players = 4
    max_players = 12
    options_schema = {"turn": option(40, [25, 40, 60, 90])}

    def setup(self, now: float) -> None:
        self.phase = "back"
        self.backs: dict[int, list[str]] = {}
        self.pos = {m: 0 for m in MONSTERS}
        self.round = 0
        self.hands: list[list[str]] = [[] for _ in range(self.n)]
        self.placed: dict[int, list[int]] = {}
        self.history: list[dict] = []
        self.finish_order: list[list[str]] = []
        self.event("open", "Back two monsters. Your other three coins go into the box.")
        self.set_timer(now, self.opts["turn"])

    # ---- flow ---------------------------------------------------------------------------------
    def _start(self, now: float) -> None:
        self.box = [m for p in range(self.n) for m in MONSTERS if m not in self.backs[p]]
        self.event("start", f"The box holds {len(self.box)} coins. They're off!")
        self._deal(now)

    def _deal(self, now: float) -> None:
        self.round += 1
        self.phase = "place"
        coins = list(self.box)
        self.rng.shuffle(coins)
        self.hands = [sorted(coins[DRAW * p : DRAW * p + DRAW], key=MONSTERS.index) for p in range(self.n)]
        self.placed = {}
        self.set_timer(now, self.opts["turn"])

    def _resolve(self, now: float) -> None:
        squares: dict[int, list[str]] = {s: [] for s in SQUARES}
        for p in range(self.n):
            for coin, sq in zip(self.hands[p], self.placed.get(p, [SQUARES[0]] * DRAW)):
                squares[sq].append(coin)
        moves = []
        done = False
        for s in SQUARES:
            m = mover(squares[s])
            if m is None:
                moves.append({"square": s, "monster": None})
                continue
            self.pos[m] = min(TRACK, self.pos[m] + s)
            moves.append({"square": s, "monster": m})
            if self.pos[m] >= TRACK:
                done = True
                break
        self.history.append({"round": self.round, "counts": {str(s): dict(Counter(squares[s])) for s in SQUARES}, "moves": moves})
        self.event("round", f"Round {self.round}: " + "; ".join(f"{x['monster'] or 'nobody'} +{x['square']}" for x in moves) + ".")
        if done or self.round >= MAX_ROUNDS:
            self._finish()
            return
        self._deal(now)

    def _finish(self) -> None:
        levels = sorted(set(self.pos.values()), reverse=True)
        self.finish_order = [[m for m in MONSTERS if self.pos[m] == lv] for lv in levels]
        self.place_of = {}
        place = 0
        for group in self.finish_order:
            for m in group:
                self.place_of[m] = place
            place += len(group)
        self.points = [sum(PLACE_POINTS[self.place_of[m]] for m in self.backs[p] if self.place_of[m] < len(PLACE_POINTS)) for p in range(self.n)]
        winner = self.finish_order[0]
        self.event("end", f"{' and '.join(w.title() for w in winner)} through the gate first!")
        self.finish()

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "back":
            return [p for p in range(self.n) if p not in self.backs]
        return [p for p in range(self.n) if p not in self.placed]

    # ---- actions ------------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The race is over.")
        kind = action.get("type")
        if kind == "back":
            if self.phase != "back":
                raise GameError("Backing is closed.")
            pick = action.get("monsters")
            if not isinstance(pick, list) or len(set(pick)) != 2 or not set(pick) <= set(MONSTERS):
                raise GameError("Back exactly two monsters.")
            self.backs[seat] = sorted(set(pick), key=MONSTERS.index)
            if len(self.backs) == self.n:
                self._start(now)
        elif kind == "place":
            if self.phase != "place":
                raise GameError("Wait for your coins.")
            squares = action.get("squares")
            if not isinstance(squares, list) or len(squares) != len(self.hands[seat]) or not all(s in SQUARES for s in squares):
                raise GameError("Put each coin on Move 1, Move 2 or Move 4.")
            self.placed[seat] = list(squares)
            if len(self.placed) == self.n:
                self._resolve(now)
        elif kind == "unplace":
            if self.phase == "place":
                self.placed.pop(seat, None)
        else:
            raise GameError("Back monsters or place coins.")

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "back":
            for p in range(self.n):
                if p not in self.backs:
                    self.backs[p] = sorted(self.rng.sample(MONSTERS, 2), key=MONSTERS.index)
            self._start(now)
        else:
            for p in range(self.n):
                if p not in self.placed:
                    self.placed[p] = self._plan(p)
            self._resolve(now)

    # ---- outcome ------------------------------------------------------------------------------
    def results(self) -> list[dict]:
        order = sorted(range(self.n), key=lambda p: -self.points[p])
        out, rank, prev = [], 0, None
        for pos, p in enumerate(order):
            if self.points[p] != prev:
                rank, prev = pos + 1, self.points[p]
            out.append({"seat": p, "rank": rank, "score": self.points[p], "won": rank == 1, "label": f"backed {' & '.join(self.backs[p])}"})
        return out

    def view(self, seat: int | None) -> dict:
        me = seat if seat is not None and 0 <= seat < self.n else None
        done = self.finished
        return {
            "phase": self.phase,
            "round": self.round,
            "monsters": MONSTERS,
            "squares": SQUARES,
            "track": TRACK,
            "pos": self.pos,
            "ready": sorted(self.backs) if self.phase == "back" else sorted(self.placed),
            "history": self.history[-5:],
            "me": None if me is None else {"backs": self.backs.get(me), "hand": self.hands[me], "placed": self.placed.get(me)},
            "backs": [self.backs[p] for p in range(self.n)] if done else None,
            "points": self.points if done else None,
            "order": self.finish_order if done else None,
            "time": self.opts["turn"],
        }

    # ---- bots ---------------------------------------------------------------------------------
    def _plan(self, seat: int) -> list[int]:
        mine = self.backs.get(seat, [])
        out = []
        for coin in self.hands[seat]:
            if coin in mine:
                out.append(4 if self.rng.random() < 0.75 else 2)
            else:
                # a rival's coin: dump it on the small square, or spread it to force ties
                out.append(1 if self.rng.random() < 0.7 else self.rng.choice(SQUARES))
        return out

    def bot_action(self, seat: int) -> dict | None:
        if self.finished:
            return None
        if self.phase == "back" and seat not in self.backs:
            return {"type": "back", "monsters": self.rng.sample(MONSTERS, 2)}
        if self.phase == "place" and seat not in self.placed:
            return {"type": "place", "squares": self._plan(seat)}
        return None
