"""The contract every game implements, plus small shared helpers.

A room creates a Game when the host starts, then feeds it player actions
(act), timer expiries (timeout) and bot moves (bot_action), and after every
change sends each seat its own view(seat). Games never block and never touch
the network: they are plain state machines, which keeps them easy to test.
"""

from __future__ import annotations

import random
import time
from dataclasses import dataclass
from typing import Any, ClassVar


class GameError(Exception):
    """An invalid action. The message is shown to the player who sent it."""


@dataclass
class Seat:
    index: int
    id: str
    name: str
    bot: bool = False


def option(default: Any, choices: list[Any] | None = None) -> dict:
    return {"default": default, "choices": choices}


TURN_CHOICES = [0, 10, 15, 20, 30, 45, 60, 90, 120]


class Game:
    id: ClassVar[str] = ""
    min_players: ClassVar[int] = 2
    max_players: ClassVar[int] = 2
    options_schema: ClassVar[dict[str, dict]] = {}

    def __init__(
        self,
        seats: list[Seat],
        options: dict | None = None,
        rng: random.Random | None = None,
        now: float | None = None,
    ):
        if not self.min_players <= len(seats) <= self.max_players:
            raise GameError(
                f"This game needs {self.min_players}-{self.max_players} players."
            )
        self.seats = seats
        self.n = len(seats)
        self.rng = rng or random.Random()
        self.opts = self.resolve_options(options or {})
        self.finished = False
        self.deadline: float | None = None
        self.events: list[dict] = []
        self._eid = 0
        self.setup(time.time() if now is None else now)

    # ---- options --------------------------------------------------------------
    @classmethod
    def resolve_options(cls, raw: dict) -> dict:
        out = {}
        for key, spec in cls.options_schema.items():
            value = raw.get(key, spec["default"]) if isinstance(raw, dict) else spec["default"]
            choices = spec.get("choices")
            if choices is not None and value not in choices:
                value = spec["default"]
            out[key] = value
        return out

    @classmethod
    def meta(cls) -> dict:
        return {
            "id": cls.id,
            "minPlayers": cls.min_players,
            "maxPlayers": cls.max_players,
            "options": cls.options_schema,
        }

    # ---- the contract ---------------------------------------------------------
    def setup(self, now: float) -> None:
        raise NotImplementedError

    def view(self, seat: int | None) -> dict:
        """Everything `seat` may see. seat=None is a spectator."""
        raise NotImplementedError

    def act(self, seat: int, action: dict, now: float) -> None:
        raise NotImplementedError

    def timeout(self, now: float) -> None:
        """Called once self.deadline has passed."""

    def awaiting(self) -> list[int]:
        """Seats whose input the game is waiting for right now."""
        return []

    def bot_action(self, seat: int) -> dict | None:
        """A move for a bot (or an absent player) in `seat`, or None to wait."""
        return None

    def results(self) -> list[dict]:
        """Once finished: [{seat, rank, score, won, label?}] with rank 1 best."""
        raise NotImplementedError

    # ---- helpers --------------------------------------------------------------
    def event(self, kind: str, text: str = "", to: list[int] | None = None, **data: Any) -> None:
        self._eid += 1
        ev = {"id": self._eid, "kind": kind, "text": text, **data}
        if to is not None:
            ev["to"] = list(to)
        self.events.append(ev)
        if len(self.events) > 80:
            del self.events[:-80]

    def events_for(self, seat: int | None, limit: int = 40) -> list[dict]:
        out = []
        for ev in self.events[-limit * 2 :]:
            to = ev.get("to")
            if to is None or (seat is not None and seat in to) or (self.finished and ev.get("reveal")):
                out.append({k: v for k, v in ev.items() if k != "to"})
        return out[-limit:]

    def set_timer(self, now: float, seconds: float | int | None) -> None:
        self.deadline = now + seconds if seconds else None

    def name(self, seat: int) -> str:
        return self.seats[seat].name

    def finish(self) -> None:
        self.finished = True
        self.deadline = None


def rank_scores(scores: list[float], higher_is_better: bool = True) -> list[int]:
    """Competition ranking (1,2,2,4) of a list of scores."""
    ordered = sorted(scores, reverse=higher_is_better)
    return [ordered.index(s) + 1 for s in scores]


def standard_results(
    scores: list[float],
    higher_is_better: bool = True,
    labels: list[str] | None = None,
    winners: list[int] | None = None,
) -> list[dict]:
    ranks = rank_scores(scores, higher_is_better)
    out = []
    for i, s in enumerate(scores):
        won = (i in winners) if winners is not None else ranks[i] == 1
        row = {"seat": i, "rank": ranks[i], "score": s, "won": won}
        if labels:
            row["label"] = labels[i]
        out.append(row)
    return out


def need_int(action: dict, key: str, lo: int | None = None, hi: int | None = None) -> int:
    value = action.get(key)
    if isinstance(value, bool) or not isinstance(value, int):
        raise GameError(f"Expected a number for {key}.")
    if lo is not None and value < lo or hi is not None and value > hi:
        raise GameError(f"{key} is out of range.")
    return value


def need_seat(game: Game, action: dict, key: str = "target", not_self: int | None = None) -> int:
    seat = need_int(action, key, 0, game.n - 1)
    if not_self is not None and seat == not_self:
        raise GameError("Choose another player.")
    return seat
