"""Monochrome: a two-player duel of hidden tiles.

Each player holds tiles 0-8. Even tiles are black, odd tiles are white. Each
round the leader plays a tile face down, so the follower only sees its colour,
then the follower answers. The higher tile wins the round, but neither tile is
ever shown: players learn only the colours and who won. The winner leads the
next round. Most rounds won after nine wins; a tie replays the whole match.
"""

from __future__ import annotations

from .base import TURN_CHOICES, Game, GameError, need_int, option

TILES = range(9)
MAX_REPLAYS = 3


def colour(tile: int) -> str:
    return "black" if tile % 2 == 0 else "white"


class Monochrome(Game):
    id = "monochrome"
    min_players = 2
    max_players = 2
    options_schema = {"turn": option(30, TURN_CHOICES)}

    def setup(self, now: float) -> None:
        self.replay = 0
        self.leader = self.rng.randrange(2)
        self._deal(now)
        self.event("start", f"{self.name(self.leader)} leads the first round.")

    def _deal(self, now: float) -> None:
        self.hands = [set(TILES), set(TILES)]
        self.scores = [0, 0]
        self.round = 1
        self.played: list[int | None] = [None, None]
        self.history: list[dict] = []
        self.set_timer(now, self.opts["turn"])

    # ---- flow -----------------------------------------------------------------
    def to_move(self) -> int | None:
        if self.finished:
            return None
        a = self.leader
        if self.played[a] is None:
            return a
        if self.played[1 - a] is None:
            return 1 - a
        return None

    def awaiting(self) -> list[int]:
        s = self.to_move()
        return [] if s is None else [s]

    def act(self, seat: int, action: dict, now: float) -> None:
        if action.get("type") != "play":
            raise GameError("Unknown action.")
        if seat != self.to_move():
            raise GameError("It is not your turn.")
        tile = need_int(action, "tile", 0, 8)
        if tile not in self.hands[seat]:
            raise GameError("You have already used that tile.")
        self._play(seat, tile, now)

    def timeout(self, now: float) -> None:
        seat = self.to_move()
        if seat is None:
            return
        tile = self.rng.choice(sorted(self.hands[seat]))
        self.event("timeout", f"{self.name(seat)} ran out of time, so a random tile was played.")
        self._play(seat, tile, now)

    def _play(self, seat: int, tile: int, now: float) -> None:
        self.hands[seat].discard(tile)
        self.played[seat] = tile
        first = self.played[1 - seat] is None
        verb = "leads with" if first else "answers with"
        self.event("play", f"{self.name(seat)} {verb} a {colour(tile)} tile.", seat=seat, colour=colour(tile))
        if first:
            self.set_timer(now, self.opts["turn"])
            return
        self._resolve(now)

    def _resolve(self, now: float) -> None:
        a, b = self.played
        assert a is not None and b is not None
        winner = 0 if a > b else 1 if b > a else None
        self.history.append(
            {"round": self.round, "leader": self.leader, "tiles": [a, b], "winner": winner}
        )
        if winner is None:
            self.event("round", f"Round {self.round} is a draw.", round=self.round, winner=None)
        else:
            self.scores[winner] += 1
            self.leader = winner
            self.event(
                "round", f"{self.name(winner)} wins round {self.round}.", round=self.round, winner=winner
            )
        self.played = [None, None]
        remaining = 9 - self.round
        self.round += 1
        diff = abs(self.scores[0] - self.scores[1])
        if remaining == 0 or diff > remaining:
            if self.scores[0] == self.scores[1]:
                if self.replay < MAX_REPLAYS:
                    self.replay += 1
                    self.event(
                        "replay", f"Tied {self.scores[0]}-{self.scores[1]}. The match is replayed from the start."
                    )
                    self._archive()
                    self._deal(now)
                    return
                self.event("end", "Still tied after the replays: the match is drawn.")
            else:
                w = 0 if self.scores[0] > self.scores[1] else 1
                self.event("end", f"{self.name(w)} wins the match {self.scores[w]}-{self.scores[1 - w]}.")
            self._archive()
            self.finish()
            return
        self.set_timer(now, self.opts["turn"])

    def _archive(self) -> None:
        if not hasattr(self, "archive"):
            self.archive: list[list[dict]] = []
        self.archive.append(list(self.history))

    # ---- views ----------------------------------------------------------------
    def view(self, seat: int | None) -> dict:
        def tiles_left(p: int) -> dict:
            hand = self.hands[p]
            return {"black": sum(1 for t in hand if t % 2 == 0), "white": sum(1 for t in hand if t % 2)}

        history = []
        for h in self.history:
            tiles = [t if (self.finished or seat == i) else None for i, t in enumerate(h["tiles"])]
            history.append(
                {
                    "round": h["round"],
                    "leader": h["leader"],
                    "colours": [colour(t) for t in h["tiles"]],
                    "tiles": tiles,
                    "winner": h["winner"],
                }
            )
        table = [colour(t) if t is not None else None for t in self.played]
        out = {
            "round": min(self.round, 9),
            "rounds": 9,
            "leader": self.leader,
            "toMove": self.to_move(),
            "scores": list(self.scores),
            "left": [tiles_left(0), tiles_left(1)],
            "table": table,
            "history": history,
            "replay": self.replay,
            "hand": sorted(self.hands[seat]) if seat is not None else None,
            "mine": self.played[seat] if seat is not None else None,
        }
        if self.finished and getattr(self, "archive", None):
            out["archive"] = self.archive
        return out

    def results(self) -> list[dict]:
        s = self.scores
        if s[0] == s[1]:
            return [{"seat": i, "rank": 1, "score": s[i], "won": False} for i in range(2)]
        w = 0 if s[0] > s[1] else 1
        return [{"seat": i, "rank": 1 if i == w else 2, "score": s[i], "won": i == w} for i in range(2)]

    # ---- bot ------------------------------------------------------------------
    def bot_action(self, seat: int) -> dict | None:
        if seat != self.to_move():
            return None
        hand = sorted(self.hands[seat])
        opp = 1 - seat
        opp_left = self.hands[opp]  # used only for counting by colour, like a careful human would
        if self.played[opp] is None:
            # Leading: mostly middling tiles, sometimes a bluff at either end.
            weights = [1.0 + (3.5 - abs(t - 4)) * 0.4 for t in hand]
            return {"type": "play", "tile": self.rng.choices(hand, weights)[0]}
        shown = colour(self.played[opp])
        # Model the led tile as any tile of that colour the opponent may still hold.
        candidates = [t for t in TILES if colour(t) == shown]
        count = sum(1 for t in opp_left if colour(t) == shown) + 1
        candidates = candidates[-max(count, 1):] if self.rng.random() < 0.5 else candidates
        best, best_score = hand[0], -1e9
        for t in hand:
            win = sum(1 for c in candidates if t > c) / len(candidates)
            tie = sum(1 for c in candidates if t == c) / len(candidates)
            value = win + 0.3 * tie - t / 18 + self.rng.random() * 0.15
            if win < 0.35:
                value = 0.2 - t / 9  # cannot win cheaply: throw the smallest tile
            if value > best_score:
                best, best_score = t, value
        return {"type": "play", "tile": best}
