"""Registry of every playable game, keyed by id."""

from __future__ import annotations

from .base import Game
from .blind_bluff import BlindBluff
from .in_the_red import InTheRed
from .monochrome import Monochrome

ALL: list[type[Game]] = [
    Monochrome,
    BlindBluff,
    InTheRed,
]

GAMES: dict[str, type[Game]] = {g.id: g for g in ALL}
