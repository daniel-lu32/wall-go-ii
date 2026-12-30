"""Mirror Siege: a two-player laser duel on a 9x9 board.

Each side has a king, a fixed laser, five triangle knights (one diagonal
mirror face), two square knights (one flat mirror side) and a splitter (a
two-sided diagonal window that reflects the beam and lets it through). On a
turn you either move one piece (not the laser) one square in any direction
into an empty square, or turn one piece 90 degrees. Then both lasers fire.
A knight struck anywhere but its mirror is destroyed; splitters and lasers
can't be destroyed. A laser that hits a king, either king, ends the game:
that king's owner loses (both kings hit at once is a draw).
"""

from __future__ import annotations

from .base import Game, GameError, need_int, option

SIZE = 9
DX = (0, 1, 0, -1)  # N E S W
DY = (-1, 0, 1, 0)

# Player 0's half (bottom). Player 1's is the same turned 180 degrees.
LAYOUT = [
    ("laser", 0, 8, 0),
    ("king", 4, 8, 0),
    ("sq", 3, 8, 0),
    ("sq", 5, 8, 0),
    ("tri", 2, 7, 3),
    ("tri", 4, 7, 0),
    ("tri", 6, 7, 0),
    ("tri", 1, 5, 1),
    ("tri", 7, 5, 2),
    ("split", 4, 6, 1),
]
Board = dict[tuple[int, int], dict]


def initial_board() -> Board:
    board: Board = {}
    for kind, x, y, d in LAYOUT:
        board[(x, y)] = {"kind": kind, "owner": 0, "dir": d}
        flipped = d if kind in ("split", "king") else (d + 2) % 4
        board[(SIZE - 1 - x, SIZE - 1 - y)] = {"kind": kind, "owner": 1, "dir": flipped}
    return board


def on_board(x: int, y: int) -> bool:
    return 0 <= x < SIZE and 0 <= y < SIZE


def trace(board: Board, owner: int) -> tuple[list[list[float]], set[tuple[int, int]], set[int]]:
    """Fire one laser: (segments, destroyed squares, owners of kings hit)."""
    start = next(((x, y), p) for (x, y), p in board.items() if p["kind"] == "laser" and p["owner"] == owner)
    (lx, ly), lp = start
    stack = [(lx, ly, lp["dir"])]
    seen: set[tuple[int, int, int]] = set()
    segs: list[list[float]] = []
    hits: set[tuple[int, int]] = set()
    kings: set[int] = set()
    while stack:
        x, y, d = stack.pop()
        sx, sy = x, y
        while True:
            if (x, y, d) in seen:
                break
            seen.add((x, y, d))
            nx, ny = x + DX[d], y + DY[d]
            if not on_board(nx, ny):
                segs.append([sx + 0.5, sy + 0.5, x + 0.5 + DX[d] * 0.5, y + 0.5 + DY[d] * 0.5])
                break
            x, y = nx, ny
            p = board.get((x, y))
            if p is None:
                continue
            segs.append([sx + 0.5, sy + 0.5, x + 0.5, y + 0.5])
            sx, sy = x, y
            enter = (d + 2) % 4
            kind = p["kind"]
            if kind == "king":
                kings.add(p["owner"])
                break
            if kind == "laser":
                break
            if kind == "tri":
                faces = (p["dir"], (p["dir"] + 1) % 4)
                if enter in faces:
                    d = faces[1] if enter == faces[0] else faces[0]
                    continue
                hits.add((x, y))
                break
            if kind == "sq":
                if enter == p["dir"]:
                    d = p["dir"]
                    continue
                hits.add((x, y))
                break
            # splitter: the beam carries straight on and also reflects
            stack.append((x, y, d))
            d = d ^ 1 if p["dir"] == 0 else 3 - d
    return segs, hits, kings


def fire_both(board: Board) -> tuple[list[dict], set[tuple[int, int]], set[int]]:
    beams, hits, kings = [], set(), set()
    for owner in (0, 1):
        segs, h, k = trace(board, owner)
        beams.append({"owner": owner, "segs": segs})
        hits |= h
        kings |= k
    return beams, hits, kings


def apply_move(board: Board, move: tuple) -> Board:
    b = {k: dict(v) for k, v in board.items()}
    if move[0] == "move":
        _, src, dst = move
        b[dst] = b.pop(src)
    else:
        _, at, way = move
        p = b[at]
        if p["kind"] == "split":
            p["dir"] ^= 1
        else:
            p["dir"] = (p["dir"] + (1 if way == "cw" else 3)) % 4
    return b


def legal_moves(board: Board, owner: int) -> list[tuple]:
    out: list[tuple] = []
    for (x, y), p in board.items():
        if p["owner"] != owner:
            continue
        if p["kind"] != "laser":
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    nx, ny = x + dx, y + dy
                    if (dx or dy) and on_board(nx, ny) and (nx, ny) not in board:
                        out.append(("move", (x, y), (nx, ny)))
        if p["kind"] != "king":
            out.append(("rotate", (x, y), "cw"))
            if p["kind"] != "split":
                out.append(("rotate", (x, y), "ccw"))
    return out


class MirrorSiege(Game):
    id = "mirror-siege"
    min_players = 2
    max_players = 2
    options_schema = {
        "turn": option(60, [20, 30, 45, 60, 90, 120]),
        "limit": option(120, [60, 80, 120, 200]),
    }

    def setup(self, now: float) -> None:
        self.board = initial_board()
        self.turn = 0
        self.plies = 0
        self.beams: list[dict] = []
        self.destroyed: list[dict] = []
        self.last: dict | None = None
        self.losses = [0, 0]
        self.kings_hit: set[int] = set()
        self.winner: int | None = None
        self.set_timer(now, self.opts["turn"])

    def awaiting(self) -> list[int]:
        return [] if self.finished else [self.turn]

    def _parse(self, seat: int, action: dict) -> tuple:
        kind = action.get("type")
        if kind == "move":
            fx, fy = need_int(action, "fx", 0, SIZE - 1), need_int(action, "fy", 0, SIZE - 1)
            tx, ty = need_int(action, "tx", 0, SIZE - 1), need_int(action, "ty", 0, SIZE - 1)
            move = ("move", (fx, fy), (tx, ty))
        elif kind == "rotate":
            x, y = need_int(action, "x", 0, SIZE - 1), need_int(action, "y", 0, SIZE - 1)
            way = action.get("way")
            if way not in ("cw", "ccw"):
                raise GameError("Turn clockwise or anticlockwise.")
            p = self.board.get((x, y))
            if p and p["kind"] == "split":
                way = "cw"
            move = ("rotate", (x, y), way)
        else:
            raise GameError("Move or turn a piece.")
        if move not in legal_moves(self.board, seat):
            p = self.board.get(move[1])
            if not p or p["owner"] != seat:
                raise GameError("That's not your piece.")
            if move[0] == "move" and p["kind"] == "laser":
                raise GameError("The laser is fixed in place; you can only turn it.")
            if move[0] == "rotate" and p["kind"] == "king":
                raise GameError("The king has nothing to turn.")
            raise GameError("Pieces move one square, in any direction, onto an empty square.")
        return move

    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The game is over.")
        if seat != self.turn:
            raise GameError("It's not your turn.")
        move = self._parse(seat, action)
        self.board = apply_move(self.board, move)
        self.last = {"seat": seat, "type": move[0], "from": list(move[1]), "to": list(move[2]) if move[0] == "move" else None, "way": move[2] if move[0] == "rotate" else None}
        self._fire(now)

    def _fire(self, now: float) -> None:
        self.beams, hits, kings = fire_both(self.board)
        self.destroyed = []
        for at in sorted(hits):
            p = self.board.pop(at)
            self.losses[p["owner"]] += 1
            self.destroyed.append({"x": at[0], "y": at[1], **p})
        if self.destroyed:
            lost = ", ".join(f"{self.name(d['owner'])}'s {'triangle' if d['kind'] == 'tri' else 'square'} knight" for d in self.destroyed)
            self.event("hit", f"Lasers fire: {lost} destroyed.")
        self.plies += 1
        if kings:
            self.kings_hit = kings
            if len(kings) == 2:
                self.event("end", "Both kings are struck at once. A draw!")
            else:
                loser = next(iter(kings))
                self.winner = 1 - loser
                self.event("end", f"{self.name(loser)}'s king is struck! {self.name(self.winner)} wins.")
            self.finish()
            return
        if self.plies >= self.opts["limit"]:
            self.event("end", "The move limit is reached. A draw.")
            self.finish()
            return
        self.turn = 1 - self.turn
        self.set_timer(now, self.opts["turn"])

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        self.last = {"seat": self.turn, "type": "pass", "from": None, "to": None, "way": None}
        self.event("pass", f"{self.name(self.turn)} ran out of time; the lasers fire anyway.")
        self._fire(now)

    def results(self) -> list[dict]:
        out = []
        for s in range(2):
            won = self.winner == s
            draw = self.winner is None
            out.append({"seat": s, "rank": 1 if (won or draw) else 2, "score": int(won), "won": won, "label": "draw" if draw else ("struck the king" if won else "king struck")})
        return out

    def view(self, seat: int | None) -> dict:
        return {
            "size": SIZE,
            "pieces": [{"x": x, "y": y, **p} for (x, y), p in sorted(self.board.items())],
            "turn": self.turn,
            "beams": self.beams,
            "destroyed": self.destroyed,
            "last": self.last,
            "plies": self.plies,
            "limit": self.opts["limit"],
            "losses": self.losses,
            "kingsHit": sorted(self.kings_hit),
            "winner": self.winner,
            "time": self.opts["turn"],
        }

    # ---- bot ---------------------------------------------------------------------------
    def _score(self, board: Board, me: int) -> float:
        """Static score after a move: fire both lasers and look at the damage."""
        beams, hits, kings = fire_both(board)
        if kings:
            if kings == {1 - me}:
                return 1000.0
            if me in kings and len(kings) == 1:
                return -1000.0
            return 0.0
        score = 0.0
        for at in hits:
            score += 6 if board[at]["owner"] != me else -6
        # prefer our beam to travel close to their king
        king = next(((x, y) for (x, y), p in board.items() if p["kind"] == "king" and p["owner"] != me), None)
        if king:
            near = min((abs(s[2] - 0.5 - king[0]) + abs(s[3] - 0.5 - king[1]) for s in beams[me]["segs"]), default=9)
            score -= near * 0.4
        return score

    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat != self.turn:
            return None
        moves = legal_moves(self.board, seat)
        scored = []
        for m in moves:
            nb = apply_move(self.board, m)
            scored.append((self._score(nb, seat) + self.rng.random() * 0.5, m, nb))
        scored.sort(key=lambda t: -t[0])
        best = None
        for s, m, nb in scored[:14]:
            if s >= 1000:
                best = m
                break
            # survive the reply: remove pieces this firing destroys, then look for a killing answer
            _, hits, _ = fire_both(nb)
            after = {k: v for k, v in nb.items() if k not in hits}
            danger = any(self._score(apply_move(after, r), 1 - seat) >= 1000 for r in legal_moves(after, 1 - seat))
            if not danger:
                best = m
                break
        if best is None:
            best = scored[0][1]
        if best[0] == "move":
            return {"type": "move", "fx": best[1][0], "fy": best[1][1], "tx": best[2][0], "ty": best[2][1]}
        return {"type": "rotate", "x": best[1][0], "y": best[1][1], "way": best[2]}
