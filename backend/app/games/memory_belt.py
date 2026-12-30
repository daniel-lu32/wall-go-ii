"""Memory Belt: a memory race on conveyor belts.

Sixteen different symbols lie face down on a 4x4 board (cells A-P). Each
player rides a conveyor belt of twenty tiles drawn from a pool holding three
of each symbol. On your turn, flip the cell holding the symbol in front of
your token. Right: step forward and go again. Wrong: your belt slides back one
(a new tile appears ahead of you, one falls off behind) and the turn passes.
Reach the front to win; fall off the back and you lose.
"""

from __future__ import annotations

from .base import Game, GameError, option

BELT = 20
SYMBOLS = 16


class MemoryBelt(Game):
    id = "memory-belt"
    min_players = 2
    max_players = 2
    options_schema = {
        "start": option(10, [6, 8, 10, 12]),  # tiles behind your token at the start
        "turn": option(15, [10, 15, 20, 30, 45]),
        "peek": option(0, [0, 3, 5, 8]),  # seconds the board is shown at the start
    }

    def setup(self, now: float) -> None:
        self.board = list(range(SYMBOLS))
        self.rng.shuffle(self.board)  # board[cell] = symbol
        self.pool = [s for s in range(SYMBOLS) for _ in range(3)]
        self.rng.shuffle(self.pool)
        behind = self.opts["start"]
        ahead = BELT - 1 - behind
        # ahead[i] = the tiles in front of player i's token, nearest first
        self.ahead = [[self._draw() for _ in range(ahead)] for _ in range(2)]
        self.behind = [behind, behind]
        self.turn = self.rng.randrange(2)
        self.last: dict | None = None
        self.flips = 0
        self.flipped: set[int] = set()
        self.winner: int | None = None
        self.peeking = bool(self.opts["peek"])
        self.set_timer(now, self.opts["peek"] or self.opts["turn"])
        if self.peeking:
            self.event("peek", f"Memorise the board: it turns face down in {self.opts['peek']} seconds.")

    def _draw(self) -> int:
        if not self.pool:
            self.pool = [s for s in range(SYMBOLS) for _ in range(3)]
            self.rng.shuffle(self.pool)
        return self.pool.pop()

    def awaiting(self) -> list[int]:
        return [] if self.finished or self.peeking else [self.turn]

    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished or self.peeking or seat != self.turn:
            raise GameError("It is not your turn.")
        if action.get("type") != "flip":
            raise GameError("Flip a cell.")
        cell = action.get("cell")
        if isinstance(cell, bool) or not isinstance(cell, int) or not 0 <= cell < SYMBOLS:
            raise GameError("Pick a cell on the board.")
        self._flip(seat, cell, now)

    def _flip(self, seat: int, cell: int | None, now: float) -> None:
        want = self.ahead[seat][0]
        got = self.board[cell] if cell is not None else None
        self.flips += 1
        if cell is not None:
            self.flipped.add(cell)
        ok = got == want
        self.last = {"cell": cell, "symbol": got, "by": seat, "ok": ok, "n": self.flips}
        letter = "ABCDEFGHIJKLMNOP"[cell] if cell is not None else None
        if ok:
            self.ahead[seat].pop(0)
            self.behind[seat] += 1
            self.event("hit", f"{self.name(seat)} flips {letter}: a match.", seat=seat, cell=cell, symbol=got)
            if not self.ahead[seat]:
                self.winner = seat
                self.event("win", f"{self.name(seat)} reaches the front of the belt.")
                self.finish()
                return
        else:
            self.ahead[seat].append(self._draw())
            self.behind[seat] -= 1
            if cell is None:
                self.event("miss", f"{self.name(seat)} ran out of time. The belt slides back.", seat=seat)
            else:
                self.event("miss", f"{self.name(seat)} flips {letter}: wrong. The belt slides back.", seat=seat, cell=cell, symbol=got)
            if self.behind[seat] < 0:
                self.winner = 1 - seat
                self.event("fall", f"{self.name(seat)} falls off the back of the belt.")
                self.finish()
                return
            self.turn = 1 - seat
        self.set_timer(now, self.opts["turn"])

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.peeking:
            self.peeking = False
            self.event("go", "The board turns face down. Begin!")
            self.set_timer(now, self.opts["turn"])
            return
        self._flip(self.turn, None, now)

    def view(self, seat: int | None) -> dict:
        show_all = self.finished or self.peeking
        return {
            "board": list(self.board) if show_all else None,
            "ahead": [list(a) for a in self.ahead],
            "behind": list(self.behind),
            "belt": BELT,
            "turn": None if self.finished else self.turn,
            "last": self.last,
            "peeking": self.peeking,
            "winner": self.winner,
            # Cells flipped at least once. Which symbol was there is up to your memory.
            "flipped": sorted(self.flipped),
        }

    def results(self) -> list[dict]:
        w = self.winner if self.winner is not None else 0
        return [{"seat": i, "rank": 1 if i == w else 2, "score": len(self.ahead[i]), "won": i == w, "label": f"{len(self.ahead[i])} to go"} for i in range(2)]

    # ---- bot --------------------------------------------------------------------------
    def bot_action(self, seat: int) -> dict | None:
        if self.finished or self.peeking or seat != self.turn:
            return None
        want = self.ahead[seat][0]
        # What has been seen face up, most recent first: cell -> symbol.
        seen: dict[int, int] = {}
        for e in reversed(self.events):
            c = e.get("cell")
            if c is not None and c not in seen and e.get("symbol") is not None:
                seen[c] = e["symbol"]
        for cell, sym in seen.items():
            if sym == want and self.rng.random() < 0.8:
                return {"type": "flip", "cell": cell}
        unknown = [c for c in range(SYMBOLS) if c not in seen]
        if self.peeking or not unknown:
            unknown = list(range(SYMBOLS))
        return {"type": "flip", "cell": self.rng.choice(unknown)}
