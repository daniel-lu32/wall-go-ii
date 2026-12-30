"""Registry of every playable game, keyed by id."""

from __future__ import annotations

from .base import Game
from .bean_jar import BeanJar
from .blind_bluff import BlindBluff
from .blind_holdem import BlindHoldem
from .granary_run import GranaryRun
from .in_the_red import InTheRed
from .memory_belt import MemoryBelt
from .monochrome import Monochrome
from .night_thief import NightThief
from .prism import Prism
from .odd_one_out import OddOneOut
from .triad import Triad
from .under_the_cup import UnderTheCup

ALL: list[type[Game]] = [
    Monochrome,
    BlindBluff,
    InTheRed,
    Triad,
    MemoryBelt,
    BlindHoldem,
    UnderTheCup,
    OddOneOut,
    GranaryRun,
    BeanJar,
    NightThief,
    Prism,
]

GAMES: dict[str, type[Game]] = {g.id: g for g in ALL}
