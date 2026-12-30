"""Hot Hand: the longest winning streak at rock-paper-scissors.

The first two seats are the duelists. Each faces a fixed sequence of
opponents, announced before play: every other player, in turn (with only two
players, the duelists face each other). A hand is a game of rock-paper-
scissors; a draw is replayed twice, then counts as no win. Whoever puts
together the longest run of consecutive wins takes the match. Opponents
secretly back a duelist and win with them, so expect bargains.
"""

from __future__ import annotations

from .base import Game, GameError, need_int, option

THROWS = ("rock", "paper", "scissors")
BEATS = {"rock": "scissors", "paper": "rock", "scissors": "paper"}
MAX_REPLAYS = 2


def longest_run(results: list[str]) -> int:
    best = run = 0
    for r in results:
        run = run + 1 if r == "W" else 0
        best = max(best, run)
    return best


class HotHand(Game):
    id = "hot-hand"
    min_players = 2
    max_players = 12
    options_schema = {
        "hands": option(10, [7, 10, 12, 15]),
        "turn": option(20, [10, 15, 20, 30, 45]),
    }

    def setup(self, now: float) -> None:
        H = self.opts["hands"]
        others = list(range(2, self.n))
        self.solo = not others
        self.seq: list[list[int]] = []
        for d in (0, 1):
            if self.solo:
                self.seq.append([1 - d] * H)
            else:
                order: list[int] = []
                while len(order) < H:
                    block = list(others)
                    self.rng.shuffle(block)
                    order += block
                self.seq.append(order[:H])
        self.record: list[list[str]] = [[], []]
        self.hand = 0
        self.replay = 0
        self.backing: dict[int, int] = {}
        self.log: list[dict] = []
        if not self.solo:
            self.phase = "back"
            self.event("back", "Opponents: secretly choose which duelist to back. The sequences are set.")
            self.set_timer(now, max(30, self.opts["turn"]))
        else:
            self._next_hand(now, fresh=True)

    # ---- flow ---------------------------------------------------------------------
    def _matches(self) -> list[tuple[int, int, int]]:
        """(duelist, opponent, key) for the hand in progress; key identifies the throw slot."""
        if self.solo:
            return [(0, 1, 0)]
        return [(d, self.seq[d][self.hand - 1], d) for d in (0, 1)]

    def _next_hand(self, now: float, fresh: bool) -> None:
        if fresh:
            if self.hand >= self.opts["hands"]:
                self.phase = "done"
                self.finish()
                return
            self.hand += 1
            self.replay = 0
            self.open = {k for _, _, k in self._matches()}
        self.phase = "throw"
        self.throws: dict[tuple[int, int], str] = {}  # (seat, key) -> throw
        self.set_timer(now, self.opts["turn"])

    def needed(self) -> list[tuple[int, int]]:
        """(seat, key) pairs still owed a throw this hand."""
        out = []
        for d, o, k in self._matches():
            if k not in self.open:
                continue
            for s in (d, o):
                if (s, k) not in self.throws:
                    out.append((s, k))
        return out

    def awaiting(self) -> list[int]:
        if self.finished:
            return []
        if self.phase == "back":
            return [i for i in range(2, self.n) if i not in self.backing]
        return sorted({s for s, _ in self.needed()})

    def act(self, seat: int, action: dict, now: float) -> None:
        if self.finished:
            raise GameError("The game is over.")
        kind = action.get("type")
        if self.phase == "back":
            if seat < 2 or seat in self.backing or kind != "back":
                raise GameError("Waiting for opponents to pick a side.")
            self.backing[seat] = need_int(action, "duelist", 0, 1)
            if not self.awaiting():
                self.event("start", "Sides are chosen. Hand 1!")
                self._next_hand(now, fresh=True)
            return
        if kind != "throw" or action.get("throw") not in THROWS:
            raise GameError("Throw rock, paper or scissors.")
        key = action.get("key", None)
        owed = [k for s, k in self.needed() if s == seat]
        if not owed:
            raise GameError("You have nothing to throw right now.")
        if key is None:
            key = owed[0]
        if key not in owed:
            raise GameError("That hand is already decided.")
        self.throws[(seat, key)] = action["throw"]
        if not self.needed():
            self._resolve(now)

    def _resolve(self, now: float) -> None:
        replay = False
        for d, o, k in self._matches():
            if k not in self.open:
                continue
            a, b = self.throws[(d, k)], self.throws[(o, k)]
            if a == b and self.replay < MAX_REPLAYS:
                replay = True
                self.event("draw", f"{self.name(d)} and {self.name(o)} both throw {a}. Again!", duelist=d)
                continue
            r = "W" if BEATS[a] == b else ("L" if BEATS[b] == a else "D")
            self.record[d].append(r)
            if self.solo:
                self.record[1].append({"W": "L", "L": "W", "D": "D"}[r])
            self.open.discard(k)
            self.log.append({"hand": self.hand, "duelist": d, "opponent": o, "throws": [a, b], "result": r})
            word = {"W": "beats", "L": "loses to", "D": "can't separate from"}[r]
            self.event("hand", f"Hand {self.hand}: {self.name(d)}'s {a} {word} {self.name(o)}'s {b}.", duelist=d, result=r)
        if replay:
            self.replay += 1
            self._next_hand(now, fresh=False)
        else:
            self._next_hand(now, fresh=True)

    def timeout(self, now: float) -> None:
        if self.finished:
            return
        if self.phase == "back":
            for i in self.awaiting():
                self.backing[i] = self.rng.randrange(2)
            self.event("start", "Sides are chosen. Hand 1!")
            self._next_hand(now, fresh=True)
            return
        for s, k in self.needed():
            self.throws[(s, k)] = self.rng.choice(THROWS)
        self._resolve(now)

    # ---- views --------------------------------------------------------------------
    def view(self, seat: int | None) -> dict:
        done = self.finished
        owed = [k for s, k in self.needed() if s == seat] if self.phase == "throw" and not done else []
        matches = [{"duelist": d, "opponent": o, "key": k, "open": k in getattr(self, "open", set())} for d, o, k in self._matches()] if self.hand and not done else []
        return {
            "phase": self.phase,
            "hand": self.hand,
            "hands": self.opts["hands"],
            "solo": self.solo,
            "seq": self.seq,
            "results": self.record,
            "best": [longest_run(r) for r in self.record],
            "matches": matches,
            "owed": owed,
            "thrown": sorted({s for s, _ in getattr(self, "throws", {})}) if self.phase == "throw" else [],
            "replay": self.replay,
            "log": self.log[-30:],
            "backing": {str(k): v for k, v in self.backing.items()} if done else ({str(seat): self.backing[seat]} if seat in self.backing else {}),
        }

    def _duel_key(self, d: int) -> tuple:
        return (longest_run(self.record[d]), self.record[d].count("W"))

    def winner(self) -> int | None:
        a, b = self._duel_key(0), self._duel_key(1)
        return None if a == b else (0 if a > b else 1)

    def results(self) -> list[dict]:
        w = self.winner()
        out = []
        for s in range(self.n):
            if s < 2:
                best = longest_run(self.record[s])
                out.append({"seat": s, "rank": 1 if (w is None or w == s) else 2, "score": best, "won": w == s, "label": f"best streak {best}"})
            else:
                b = self.backing.get(s)
                won = w is not None and b == w
                out.append({"seat": s, "rank": 1 if won else 2, "score": int(won), "won": won, "label": f"backed {self.name(b) if b is not None else 'nobody'}"})
        return out

    def bot_action(self, seat: int) -> dict | None:
        if self.finished or seat not in self.awaiting():
            return None
        if self.phase == "back":
            return {"type": "back", "duelist": self.rng.randrange(2)}
        owed = [k for s, k in self.needed() if s == seat]
        if not owed:
            return None
        return {"type": "throw", "throw": self.rng.choice(THROWS), "key": owed[0]}
