"""Make Ten: a duel of hidden numbers, where pieces that make ten destroy each other.

Each player secretly arranges twelve pieces on their two home rows: the numbers
1 to 9, two mines and a king. Pieces show their number only to their owner until
they fight. On your turn move one piece one step sideways, one step diagonally
forward, or one or two steps straight forward; never backward. Moving onto an
enemy piece starts a battle, and both numbers are revealed:
  - if they add up to exactly ten, both are destroyed;
  - above ten, the higher number wins; below ten, the lower number wins;
  - equal numbers destroy each other.
Mines never move and destroy anything that attacks them. The king never attacks,
never leaves its home rows, and is captured by any attacker. A piece that reaches
the far row leaves the board and brings one of its fallen allies back to its own
back row. Capture the king, or leave your opponent with no move, to win.
"""

from __future__ import annotations

from .base import Game, GameError, option

COLS, ROWS, HOME = 6, 8, 2
MINE, KING = 0, 10
PIECES = [1, 2, 3, 4, 5, 6, 7, 8, 9, MINE, MINE, KING]
WORTH = {1: 7, 9: 7, 2: 5, 8: 5, 3: 3, 7: 3, 4: 1.2, 6: 1.2, 5: 0.6, MINE: 2.0, KING: 100.0}
MAX_PLIES = 200
PLACE_SECS = 90


def battle(a: int, b: int) -> str:
    """Attacker value a against defender value b: 'win', 'lose' or 'both'."""
    if b == KING:
        return "win"
    if b == MINE:
        return "lose"
    if a == b or a + b == 10:
        return "both"
    if a + b > 10:
        return "win" if a > b else "lose"
    return "win" if a < b else "lose"


class MakeTen(Game):
    id = "make-ten"
    min_players = 2
    max_players = 2
    options_schema = {"turn": option(30, [15, 20, 30, 45, 60])}

    def setup(self, now: float) -> None:
        self.pieces: list[dict] = []  # id = index; {owner, value, cell, alive, revealed, moved}
        self.board: dict[tuple[int, int], int] = {}
        self.ready = [False, False]
        self.phase = "place"
        self.turn = self.rng.randrange(2)
        self.plies = 0
        self.last: dict | None = None
        self.winner: int | None = None
        self.reason = ""
        self.escaped = [0, 0]
        self.suggested = [self.auto_layout(), self.auto_layout()]
        self.event("open", "Arrange your pieces on your home rows. Your opponent can't see them.")
        self.set_timer(now, PLACE_SECS)

    # ---- geometry -----------------------------------------------------------------------------
    @staticmethod
    def forward(p: int) -> int:
        return 1 if p == 0 else -1

    @staticmethod
    def back_row(p: int) -> int:
        return 0 if p == 0 else ROWS - 1

    @staticmethod
    def home_cells(p: int) -> list[tuple[int, int]]:
        """Home cells in layout order: back row first, left to right from the owner's seat."""
        rows = [0, 1] if p == 0 else [ROWS - 1, ROWS - 2]
        cols = list(range(COLS)) if p == 0 else list(reversed(range(COLS)))
        return [(c, r) for r in rows for c in cols]

    def at(self, cell: tuple[int, int]) -> dict | None:
        i = self.board.get(cell)
        return None if i is None else self.pieces[i]

    def moves_for(self, i: int) -> list[tuple[int, int]]:
        pc = self.pieces[i]
        if not pc["alive"] or pc["value"] == MINE:
            return []
        p, (c, r), d = pc["owner"], pc["cell"], self.forward(pc["owner"])
        king = pc["value"] == KING
        out = []
        steps = [(c, r + d), (c - 1, r), (c + 1, r), (c - 1, r + d), (c + 1, r + d)]
        ahead = (c, r + d)
        if 0 <= r + d < ROWS and ahead not in self.board:
            steps.append((c, r + 2 * d))
        home_rows = {self.back_row(p), self.back_row(p) + d}
        for cc, rr in steps:
            if not (0 <= cc < COLS and 0 <= rr < ROWS):
                continue
            other = self.at((cc, rr))
            if other is not None and other["owner"] == p:
                continue
            if king and (other is not None or rr not in home_rows):
                continue
            out.append((cc, rr))
        return out

    def legal(self, p: int) -> list[tuple[int, tuple[int, int]]]:
        return [(i, to) for i, pc in enumerate(self.pieces) if pc["owner"] == p and pc["alive"] for to in self.moves_for(i)]

    # ---- placement ----------------------------------------------------------------------------
    def _place(self, p: int, layout: list[int]) -> None:
        for cell, value in zip(self.home_cells(p), layout):
            self.pieces.append({"owner": p, "value": value, "cell": cell, "alive": True, "revealed": False, "moved": False})
            self.board[cell] = len(self.pieces) - 1
        self.ready[p] = True

    def auto_layout(self) -> list[int]:
        """A sensible arrangement: king tucked in a back corner behind its mines."""
        layout: list[int | None] = [None] * 12
        corner = self.rng.choice([0, COLS - 1]) if self.rng.random() < 0.7 else self.rng.randrange(COLS)
        layout[corner] = KING
        guards = [COLS + corner] + [x for x in (corner - 1, corner + 1) if 0 <= x < COLS]
        self.rng.shuffle(guards)
        for slot in guards[:2]:
            layout[slot] = MINE
        rest = [v for v in PIECES if v not in (KING, MINE)]
        self.rng.shuffle(rest)
        rest.sort(key=lambda v: -WORTH[v] + self.rng.random() * 4)  # strong pieces tend to go in front
        front = [i for i in range(COLS, 12) if layout[i] is None]
        back = [i for i in range(COLS) if layout[i] is None]
        for slot, v in zip(front + back, rest):
            layout[slot] = v
        assert None not in layout
        return layout  # type: ignore[return-value]

    def _start(self, now: float) -> None:
        self.phase = "play"
        self.event("start", f"Battle lines are drawn. {self.name(self.turn)} moves first.")
        self.set_timer(now, self.opts["turn"])
        self._check_stuck(now)

    # ---- play ---------------------------------------------------------------------------------
    def _move(self, i: int, to: tuple[int, int], now: float) -> None:
        pc = self.pieces[i]
        p = pc["owner"]
        frm = pc["cell"]
        target = self.at(to)
        self.plies += 1
        self.last = {"by": p, "from": list(frm), "to": list(to), "battle": None}
        del self.board[frm]
        pc["moved"] = True
        lands = True
        if target is not None:
            j = self.board[to]
            result = battle(pc["value"], target["value"])
            pc["revealed"] = target["revealed"] = True
            self.last["battle"] = {"attacker": pc["value"], "defender": target["value"], "result": result}
            if target["value"] == KING:
                self._kill(j)
                self.event("king", f"{self.name(p)}'s {pc['value']} captures the king!")
                self._win(p, "captured the king")
                self.board[to] = i
                pc["cell"] = to
                return
            if result == "win":
                self._kill(j)
                self.event("battle", f"{self.name(p)}'s {pc['value']} beats {self._label(target)}.")
            elif result == "lose":
                self._kill(i)
                lands = False
                self.event("battle", f"{self.name(p)}'s {pc['value']} falls to {self._label(target)}.")
            else:
                self._kill(i)
                self._kill(j)
                lands = False
                self.event("battle", f"{pc['value']} and {target['value']} make ten: both are destroyed." if pc["value"] != target["value"] else f"Two {pc['value']}s destroy each other.")
        else:
            self.event("move", f"{self.name(p)} moves.")
        if lands:
            self.board[to] = i
            pc["cell"] = to
            if to[1] == self.back_row(1 - p):
                self._escape(i, now)
                return
        self._next_turn(now)

    @staticmethod
    def _label(pc: dict) -> str:
        return "a mine" if pc["value"] == MINE else f"a {pc['value']}"

    def _kill(self, i: int) -> None:
        pc = self.pieces[i]
        pc["alive"] = False
        if self.board.get(pc["cell"]) == i:
            del self.board[pc["cell"]]

    def fallen(self, p: int) -> list[int]:
        return [i for i, pc in enumerate(self.pieces) if pc["owner"] == p and not pc["alive"] and pc["value"] not in (KING, MINE) and not pc.get("gone")]

    def revive_cells(self, p: int) -> list[tuple[int, int]]:
        r = self.back_row(p)
        return [(c, r) for c in range(COLS) if (c, r) not in self.board]

    def _escape(self, i: int, now: float) -> None:
        pc = self.pieces[i]
        p = pc["owner"]
        del self.board[pc["cell"]]
        pc["alive"] = False
        pc["gone"] = True  # escaped pieces never come back
        pc["revealed"] = True
        self.escaped[p] += 1
        self.event("escape", f"{self.name(p)}'s {pc['value']} breaks through and leaves the field.")
        if self.fallen(p) and self.revive_cells(p):
            self.phase = "revive"
            self.set_timer(now, self.opts["turn"])
        else:
            self._next_turn(now)

    def _revive(self, i: int, cell: tuple[int, int], now: float) -> None:
        pc = self.pieces[i]
        pc["alive"] = True
        pc["revealed"] = True
        pc["cell"] = cell
        self.board[cell] = i
        self.event("revive", f"{self.name(pc['owner'])} brings back their {pc['value']}.")
        self.phase = "play"
        self._next_turn(now)

    def _next_turn(self, now: float) -> None:
        if self.finished:
            return
        if self.plies >= MAX_PLIES:
            self._by_count()
            return
        self.turn = 1 - self.turn
        self.set_timer(now, self.opts["turn"])
        self._check_stuck(now)

    def _check_stuck(self, now: float) -> None:
        if not self.finished and self.phase == "play" and not self.legal(self.turn):
            self.event("stuck", f"{self.name(self.turn)} has no move left.")
            self._win(1 - self.turn, "left the opponent without a move")

    def _by_count(self) -> None:
        left = [sum(1 for pc in self.pieces if pc["owner"] == p and pc["alive"] and pc["value"] not in (KING, MINE)) for p in (0, 1)]
        if left[0] == left[1]:
            self.event("draw", f"The fighting stops with {left[0]} pieces each: a draw.")
            self.winner = None
            self.reason = "draw"
            self._end()
        else:
            w = 0 if left[0] > left[1] else 1
            self.event("count", f"The fighting stops. {self.name(w)} has more pieces left ({left[w]} to {left[1 - w]}).")
            self._win(w, "had more pieces when the fighting stopped")

    def _win(self, p: int, reason: str) -> None:
        self.winner = p
        self.reason = reason
        self._end()

    def _end(self) -> None:
        for pc in self.pieces:
            pc["revealed"] = True
        self.finish()

    # ---- contract -----------------------------------------------------------------------------
    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "place":
            return [p for p in (0, 1) if not self.ready[p]]
        return [self.turn]

    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The battle is over.")
        kind = action.get("type")
        if kind == "place":
            if self.phase != "place" or self.ready[seat]:
                raise GameError("Your pieces are already placed.")
            layout = action.get("layout")
            if not isinstance(layout, list) or sorted(layout) != sorted(PIECES) or any(isinstance(v, bool) or not isinstance(v, int) for v in layout):
                raise GameError("Place each of your twelve pieces once.")
            self._place(seat, layout)
            self.event("ready", f"{self.name(seat)} is ready.")
            if all(self.ready):
                self._start(now)
            return
        if seat != self.turn or self.phase not in ("play", "revive"):
            raise GameError("It isn't your turn.")
        if kind == "move" and self.phase == "play":
            frm, to = self._cell(action.get("from")), self._cell(action.get("to"))
            i = self.board.get(frm)
            if i is None or self.pieces[i]["owner"] != seat:
                raise GameError("Pick one of your own pieces.")
            if to not in self.moves_for(i):
                raise GameError("That piece can't move there.")
            self._move(i, to, now)
        elif kind == "revive" and self.phase == "revive":
            piece = action.get("piece")
            cell = self._cell(action.get("cell"))
            if piece not in self.fallen(seat):
                raise GameError("Choose one of your fallen pieces.")
            if cell not in self.revive_cells(seat):
                raise GameError("Choose an empty square on your back row.")
            self._revive(piece, cell, now)
        else:
            raise GameError("Move one of your pieces.")

    @staticmethod
    def _cell(raw: object) -> tuple[int, int]:
        if isinstance(raw, (list, tuple)) and len(raw) == 2 and all(isinstance(v, int) and not isinstance(v, bool) for v in raw):
            return (raw[0], raw[1])
        raise GameError("Pick a square.")

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "place":
            for p in (0, 1):
                if not self.ready[p]:
                    self._place(p, self.auto_layout())
            self._start(now)
            return
        action = self.bot_action(self.turn)
        if action is not None:
            self.act(self.turn, action, now)

    def results(self) -> list[dict]:
        if self.winner is None:
            return [{"seat": p, "rank": 1, "score": 0, "won": False, "label": "draw"} for p in (0, 1)]
        return [
            {"seat": p, "rank": 1 if p == self.winner else 2, "score": 1 if p == self.winner else 0, "won": p == self.winner, "label": self.reason if p == self.winner else "defeated"}
            for p in (0, 1)
        ]

    def view(self, seat: int | None) -> dict:
        me = seat if seat in (0, 1) else None
        phase = "over" if self.finished else self.phase
        board = []
        for i, pc in enumerate(self.pieces):
            if not pc["alive"]:
                continue
            visible = pc["revealed"] or pc["owner"] == me
            board.append({"id": i, "owner": pc["owner"], "cell": list(pc["cell"]), "value": pc["value"] if visible else None, "revealed": pc["revealed"]})
        lost = {
            str(p): sorted(
                [pc["value"] for pc in self.pieces if pc["owner"] == p and not pc["alive"] and not pc.get("gone")],
                key=lambda v: (v == KING, v),
            )
            for p in (0, 1)
        }
        moves: dict[str, list[list[int]]] = {}
        if me is not None and phase == "play" and self.turn == me:
            for i, to in self.legal(me):
                moves.setdefault(str(i), []).append(list(to))
        return {
            "phase": phase,
            "cols": COLS,
            "rows": ROWS,
            "turn": self.turn if phase in ("play", "revive") else None,
            "ready": self.ready,
            "board": board,
            "moves": moves,
            "lost": lost,
            "escaped": self.escaped,
            "fallen": [{"id": i, "value": self.pieces[i]["value"]} for i in self.fallen(me)] if me is not None and phase == "revive" and self.turn == me else [],
            "reviveCells": [list(c) for c in self.revive_cells(me)] if me is not None and phase == "revive" and self.turn == me else [],
            "last": self.last,
            "plies": self.plies,
            "maxPlies": MAX_PLIES,
            "pieces": PIECES,
            "homeCells": [list(c) for c in self.home_cells(me)] if me is not None else [],
            "suggest": self.suggested[me] if me is not None and phase == "place" and not self.ready[me] else None,
            "winner": self.winner,
            "reason": self.reason,
            "time": PLACE_SECS if phase == "place" else self.opts["turn"],
        }

    # ---- bots ---------------------------------------------------------------------------------
    def _unknowns(self, p: int) -> list[int]:
        """Values of the enemy's pieces that `p` hasn't seen yet."""
        left = list(PIECES)
        for pc in self.pieces:
            if pc["owner"] != p and pc["revealed"]:
                left.remove(pc["value"])
        return left

    def _risk(self, value: int, pool: list[int], moved: bool) -> float:
        """Expected gain for attacking an unseen piece."""
        options = [v for v in pool if not (moved and v == MINE)]  # mines never move
        if not options:
            return 0.0
        total = 0.0
        for v in options:
            out = battle(value, v)
            if v == KING:
                total += WORTH[KING]
            elif out == "win":
                total += WORTH[v]
            elif out == "lose":
                total -= WORTH[value]
            else:
                total += WORTH[v] - WORTH[value]
        return total / len(options)

    def _threat(self, p: int, value: int, cell: tuple[int, int], pool: list[int]) -> float:
        """How much `p` stands to lose if a piece of `value` stands on `cell` next turn."""
        e, (c, r) = 1 - p, cell
        d = self.forward(e)
        sources = [(c, r - d), (c - 1, r), (c + 1, r), (c - 1, r - d), (c + 1, r - d)]
        if (c, r - d) not in self.board:
            sources.append((c, r - 2 * d))
        worst = 0.0
        for s in sources:
            pc = self.at(s)
            if pc is None or pc["owner"] != e or pc["value"] in (MINE, KING) and pc["revealed"]:
                continue
            if pc["revealed"]:
                if battle(pc["value"], value) == "win":
                    worst = max(worst, WORTH[value])
            else:
                mobile = [v for v in pool if v not in (MINE, KING)]
                if mobile:
                    beat = sum(1 for v in mobile if battle(v, value) == "win") / len(mobile)
                    worst = max(worst, WORTH[value] * beat * 0.6)
        return worst

    def _score(self, p: int, i: int, to: tuple[int, int], pool: list[int]) -> float:
        pc = self.pieces[i]
        v = pc["value"]
        target = self.at(to)
        d = self.forward(p)
        if v == KING:
            return -6.0 - self._threat(p, v, to, pool)
        score = 0.25 * d * (to[1] - pc["cell"][1])
        lands = True
        if target is not None:
            if target["revealed"]:
                out = battle(v, target["value"])
                if target["value"] == KING:
                    return 1000.0
                score += {"win": WORTH[target["value"]], "lose": -WORTH[v], "both": WORTH[target["value"]] - WORTH[v]}[out]
                lands = out == "win"
            else:
                score += self._risk(v, pool, target["moved"])
        if lands and to[1] == self.back_row(1 - p):
            fallen = [self.pieces[j]["value"] for j in self.fallen(p)]
            score += (max(WORTH[x] for x in fallen) - WORTH[v]) if fallen and self.revive_cells(p) else -WORTH[v]
        elif lands:
            score -= self._threat(p, v, to, pool)
        return score

    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat not in self.awaiting():
            return None
        if self.phase == "place":
            return {"type": "place", "layout": self.auto_layout()}
        if self.phase == "revive":
            best = max(self.fallen(seat), key=lambda j: WORTH[self.pieces[j]["value"]])
            cells = self.revive_cells(seat)
            return {"type": "revive", "piece": best, "cell": list(self.rng.choice(cells))}
        moves = self.legal(seat)
        if not moves:
            return None
        pool = self._unknowns(seat)
        scored = [(self._score(seat, i, to, pool) + self.rng.random() * 0.3, i, to) for i, to in moves]
        _, i, to = max(scored)
        return {"type": "move", "from": list(self.pieces[i]["cell"]), "to": list(to)}
