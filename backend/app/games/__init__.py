"""Registry of every playable game, keyed by id."""

from __future__ import annotations

from .base import Game
from .monochrome import Monochrome

ALL: list[type[Game]] = [
    Monochrome,
]

GAMES: dict[str, type[Game]] = {g.id: g for g in ALL}
