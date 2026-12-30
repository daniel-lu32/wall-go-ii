"""Pocket Court: chess on a three-by-four board, with prisoners you can drop back in.

Each side has a King, a General (steps straight), a Minister (steps
diagonally) and a Soldier (steps forward only; it becomes a Lord when it
reaches the far row, stepping any way but diagonally back). Capture by moving
onto an enemy piece: it joins your hand, and on a later turn you may drop it
on any empty square except the far row. Capture the enemy King to win, or
walk your own King onto the far row and survive the reply.
"""

from __future__ import annotations

from .base import Game, GameError, need_int, option

ROWS, COLS = 4, 3
STEPS = {
    "K": [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)],
    "G": [(-1, 0), (1, 0), (0, -1), (0, 1)],
    "M": [(-1, -1), (-1, 1), (1, -1), (1, 1)],
    "P": [(-1, 0)],
    "L": [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, 0)],
}
VALUE = {"K": 0, "G": 5, "M": 3, "P": 1, "L": 5}
NAMES = {"K": "King", "G": "General", "M": "Minister", "P": "Soldier", "L": "Lord"}
MAX_PLIES = 160
WIN = 10_000
NODE_BUDGET = 6000

Board = dict[tuple[int, int], tuple[int, str]]


def forward(owner: int) -> int:
    return -1 if owner == 0 else 1


def far_row(owner: int) -> int:
    return 0 if owner == 0 else ROWS - 1


def initial() -> Board:
    b: Board = {}
    b[(3, 0)], b[(3, 1)], b[(3, 2)], b[(2, 1)] = (0, "M"), (0, "K"), (0, "G"), (0, "P")
    b[(0, 2)], b[(0, 1)], b[(0, 0)], b[(1, 1)] = (1, "M"), (1, "K"), (1, "G"), (1, "P")
    return b


def reach(r: int, c: int, me: int, kind: str) -> list[tuple[int, int]]:
    """Squares a piece steps to. Steps are written for the side moving up the board; the other side mirrors them."""
    sign = 1 if me == 0 else -1
    out = []
    for dr, dc in STEPS[kind]:
        r2, c2 = r + dr * sign, c + dc * sign
        if 0 <= r2 < ROWS and 0 <= c2 < COLS:
            out.append((r2, c2))
    return out


def attacked(board: Board, by: int, square: tuple[int, int]) -> bool:
    return any(o == by and square in reach(r, c, o, k) for (r, c), (o, k) in board.items())


def moves_of(board: Board, hands: list[list[str]], me: int) -> list[tuple]:
    """Every legal move: ("move", (r, c), (r2, c2)) or ("drop", kind, (r, c))."""
    out: list[tuple] = []
    for (r, c), (owner, kind) in board.items():
        if owner != me:
            continue
        for r2, c2 in reach(r, c, me, kind):
                there = board.get((r2, c2))
                if there is None or there[0] != me:
                    out.append(("move", (r, c), (r2, c2)))
    for kind in sorted(set(hands[me])):
        for r in range(ROWS):
            if r == far_row(me):
                continue
            for c in range(COLS):
                if (r, c) not in board:
                    out.append(("drop", kind, (r, c)))
    return out


def apply(board: Board, hands: list[list[str]], me: int, mv: tuple) -> tuple[Board, list[list[str]], str | None]:
    """Returns the new board, new hands and the kind captured (if any)."""
    b = dict(board)
    h = [list(hands[0]), list(hands[1])]
    captured = None
    if mv[0] == "drop":
        _, kind, to = mv
        h[me].remove(kind)
        b[to] = (me, kind)
        return b, h, None
    _, frm, to = mv
    owner, kind = b.pop(frm)
    if to in b:
        captured = b[to][1]
        if captured != "K":
            h[me].append("P" if captured == "L" else captured)
    if kind == "P" and to[0] == far_row(me):
        kind = "L"
    b[to] = (me, kind)
    return b, h, captured


def king_at(board: Board, who: int) -> tuple[int, int] | None:
    return next((sq for sq, (o, k) in board.items() if o == who and k == "K"), None)


class PocketCourt(Game):
    id = "pocket-court"
    min_players = 2
    max_players = 2
    options_schema = {
        "turn": option(30, [15, 30, 45, 60, 90]),
    }

    def setup(self, now: float) -> None:
        self.board = initial()
        self.hands: list[list[str]] = [[], []]
        self.turn = self.rng.randrange(2)
        self.plies = 0
        self.pending_try: int | None = None
        self.last: dict | None = None
        self.seen: dict[str, int] = {}
        self.winner: int | None = None
        self.reason = ""
        self._remember()
        self.event("start", f"{self.name(self.turn)} moves first.")
        self.set_timer(now, self.opts["turn"])

    # ---- helpers ------------------------------------------------------------------------------
    def key(self) -> str:
        cells = ",".join(f"{r}{c}{o}{k}" for (r, c), (o, k) in sorted(self.board.items()))
        return f"{cells}|{''.join(sorted(self.hands[0]))}|{''.join(sorted(self.hands[1]))}|{self.turn}"

    def _remember(self) -> None:
        k = self.key()
        self.seen[k] = self.seen.get(k, 0) + 1

    def legal(self, who: int) -> list[tuple]:
        return moves_of(self.board, self.hands, who)

    def awaiting(self) -> list[int]:
        return [] if self.finished else [self.turn]

    def _end(self, winner: int | None, reason: str) -> None:
        self.winner = winner
        self.reason = reason
        self.event("end", reason)
        self.finish()

    def _play(self, mv: tuple, now: float) -> None:
        me = self.turn
        self.board, self.hands, captured = apply(self.board, self.hands, me, mv)
        self.plies += 1
        self.last = {"type": mv[0], "from": list(mv[1]) if mv[0] == "move" else None, "to": list(mv[2]), "kind": mv[1] if mv[0] == "drop" else None, "by": me}
        if captured == "K":
            self._end(me, f"{self.name(me)} captures the enemy King!")
            return
        if captured:
            self.event("capture", f"{self.name(me)} takes a {NAMES[captured]}.")
        if self.pending_try is not None and self.pending_try != me:
            self._end(self.pending_try, f"{self.name(self.pending_try)}'s King holds the far row and takes the court!")
            return
        self.pending_try = None
        k = king_at(self.board, me)
        if k and k[0] == far_row(me):
            self.pending_try = me
            self.event("try", f"{self.name(me)}'s King reaches the far row. Capture it now, or lose.")
        self.turn = 1 - me
        self._remember()
        if self.seen[self.key()] >= 3:
            self._end(None, "The same position came up three times: a draw.")
            return
        if self.plies >= MAX_PLIES:
            self._end(None, "Move limit reached: a draw.")
            return
        if not self.legal(self.turn):
            self._end(me, f"{self.name(self.turn)} has no legal move.")
            return
        self.set_timer(now, self.opts["turn"])

    # ---- actions ------------------------------------------------------------------------------
    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The game is over.")
        if seat != self.turn:
            raise GameError("Not your turn.")
        kind = action.get("type")
        if kind == "move":
            fr, fc = need_int(action, "fr", 0, ROWS - 1), need_int(action, "fc", 0, COLS - 1)
            tr, tc = need_int(action, "tr", 0, ROWS - 1), need_int(action, "tc", 0, COLS - 1)
            mv = ("move", (fr, fc), (tr, tc))
        elif kind == "drop":
            piece = action.get("piece")
            mv = ("drop", piece, (need_int(action, "tr", 0, ROWS - 1), need_int(action, "tc", 0, COLS - 1)))
        elif kind == "resign":
            self._end(1 - seat, f"{self.name(seat)} resigns.")
            return
        else:
            raise GameError("Move or drop a piece.")
        if mv not in self.legal(seat):
            raise GameError("That move isn't allowed.")
        self._play(mv, now)

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        mv = self._choose(self.turn)
        self.event("timeout", f"{self.name(self.turn)} ran out of time; a move is made for them.")
        self._play(mv, now)

    # ---- outcome ------------------------------------------------------------------------------
    def results(self) -> list[dict]:
        out = []
        for p in range(2):
            if self.winner is None:
                out.append({"seat": p, "rank": 1, "score": 0, "won": False, "label": "draw"})
            else:
                won = p == self.winner
                out.append({"seat": p, "rank": 1 if won else 2, "score": int(won), "won": won, "label": "won the court" if won else "lost"})
        return out

    def view(self, seat: int | None) -> dict:
        me = seat if seat in (0, 1) else None
        legal = []
        if me is not None and me == self.turn and not self.finished:
            for mv in self.legal(me):
                if mv[0] == "move":
                    legal.append({"type": "move", "from": list(mv[1]), "to": list(mv[2])})
                else:
                    legal.append({"type": "drop", "piece": mv[1], "to": list(mv[2])})
        return {
            "cells": [{"r": r, "c": c, "owner": o, "kind": k} for (r, c), (o, k) in sorted(self.board.items())],
            "hands": self.hands,
            "turn": self.turn,
            "legal": legal,
            "last": self.last,
            "pendingTry": self.pending_try,
            "winner": self.winner,
            "reason": self.reason,
            "plies": self.plies,
            "maxPlies": MAX_PLIES,
            "time": self.opts["turn"],
        }

    # ---- bots ---------------------------------------------------------------------------------
    def _score(self, board: Board, hands: list[list[str]], me: int) -> float:
        s = 0.0
        for (r, c), (o, k) in board.items():
            v = VALUE[k] + (0.4 if k == "P" and r == far_row(o) - forward(o) else 0)
            s += v if o == me else -v
        s += sum(VALUE[k] * 0.9 for k in hands[me]) - sum(VALUE[k] * 0.9 for k in hands[1 - me])
        kr = king_at(board, me)
        if kr:
            s += 0.3 * (ROWS - 1 - abs(kr[0] - far_row(me)))
        return s

    def _search(self, board: Board, hands: list[list[str]], me: int, depth: int, alpha: float, beta: float) -> float:
        """Negamax with alpha-beta, scored for the side to move."""
        self._nodes += 1
        theirs = king_at(board, 1 - me)
        if theirs is None:
            return -WIN
        if attacked(board, me, theirs):
            return WIN  # take the King
        if theirs[0] == far_row(1 - me):
            return -WIN  # their King made it across and we can't touch it
        if depth == 0 or self._nodes > NODE_BUDGET:
            return self._score(board, hands, me)
        moves = moves_of(board, hands, me)
        moves.sort(key=lambda m: m[0] == "drop")  # moves (and captures) before drops
        best = -WIN * 2
        for m in moves:
            b, h, _ = apply(board, hands, me, m)
            v = -self._search(b, h, 1 - me, depth - 1, -beta, -alpha)
            if v > best:
                best = v
            alpha = max(alpha, v)
            if alpha >= beta:
                break
        return best

    def _choose(self, me: int, depth: int = 3) -> tuple:
        self._nodes = 0
        moves = self.legal(me)
        self.rng.shuffle(moves)
        best, best_v = moves[0], -WIN * 3
        for m in moves:
            b, h, cap = apply(self.board, self.hands, me, m)
            if cap == "K":
                return m
            v = -self._search(b, h, 1 - me, depth - 1, -WIN * 2, -best_v) + self.rng.random() * 0.2
            if v > best_v:
                best, best_v = m, v
        return best

    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat != self.turn:
            return None
        mv = self._choose(seat)
        if mv[0] == "move":
            return {"type": "move", "fr": mv[1][0], "fc": mv[1][1], "tr": mv[2][0], "tc": mv[2][1]}
        return {"type": "drop", "piece": mv[1], "tr": mv[2][0], "tc": mv[2][1]}
