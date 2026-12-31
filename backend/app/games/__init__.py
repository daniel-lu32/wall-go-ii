"""Registry of every playable game, keyed by id."""

from __future__ import annotations

from .base import Game
from .apex import Apex
from .ballot_box import BallotBox
from .bean_jar import BeanJar
from .benefactors import Benefactors
from .blind_bluff import BlindBluff
from .blind_holdem import BlindHoldem
from .changing_hands import ChangingHands
from .clean_hands import CleanHands
from .color_brokers import ColorBrokers
from .corner_the_market import CornerTheMarket
from .deep_seam import DeepSeam
from .express_lift import ExpressLift
from .five_lamps import FiveLamps
from .formula_draw import FormulaDraw
from .four_sticks import FourSticks
from .ghost_walls import GhostWalls
from .granary_run import GranaryRun
from .graveyard_dash import GraveyardDash
from .hand_picked import HandPicked
from .hot_hand import HotHand
from .in_the_red import InTheRed
from .loop_line import LoopLine
from .kings_ledger import KingsLedger
from .lucky_dice import LuckyDice
from .market_day import MarketDay
from .memory_belt import MemoryBelt
from .middle_pack import MiddlePack
from .mirror_siege import MirrorSiege
from .monochrome import Monochrome
from .night_crossing import NightCrossing
from .night_thief import NightThief
from .order_up import OrderUp
from .outbreak import Outbreak
from .pink_slip import PinkSlip
from .pocket_court import PocketCourt
from .prism import Prism
from .rigged_derby import RiggedDerby
from .odd_one_out import OddOneOut
from .parliament import Parliament
from .perfect_ten import PerfectTen
from .sealed_stakes import SealedStakes
from .seat_shuffle import SeatShuffle
from .seed_money import SeedMoney
from .turf_war import TurfWar
from .strange_sums import StrangeSums
from .make_ten import MakeTen
from .snap_sums import SnapSums
from .star_chart import StarChart
from .steel_bluff import SteelBluff
from .storm_ticker import StormTicker
from .tall_tales import TallTales
from .triad import Triad
from .two_faces import TwoFaces
from .under_the_cup import UnderTheCup
from .verdict import Verdict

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
    HotHand,
    PerfectTen,
    Outbreak,
    Apex,
    NightCrossing,
    MirrorSiege,
    FourSticks,
    RiggedDerby,
    CleanHands,
    BallotBox,
    SeatShuffle,
    CornerTheMarket,
    FormulaDraw,
    ExpressLift,
    LuckyDice,
    PinkSlip,
    ColorBrokers,
    Parliament,
    PocketCourt,
    GhostWalls,
    StarChart,
    FiveLamps,
    LoopLine,
    MarketDay,
    OrderUp,
    Benefactors,
    Verdict,
    GraveyardDash,
    SealedStakes,
    SnapSums,
    ChangingHands,
    TwoFaces,
    KingsLedger,
    MiddlePack,
    SteelBluff,
    StormTicker,
    TallTales,
    DeepSeam,
    HandPicked,
    SeedMoney,
    TurfWar,
    StrangeSums,
    MakeTen,
]

GAMES: dict[str, type[Game]] = {g.id: g for g in ALL}
