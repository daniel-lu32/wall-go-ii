"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { Spinner } from "@/components/ui";
import type { ViewProps } from "./types";
import BlindBluffArt from "./blind-bluff/Art";
import MonochromeArt from "./monochrome/Art";
import MakeTenArt from "./make-ten/Art";
import StrangeSumsArt from "./strange-sums/Art";
import TurfWarArt from "./turf-war/Art";
import SeedMoneyArt from "./seed-money/Art";
import HandPickedArt from "./hand-picked/Art";
import DeepSeamArt from "./deep-seam/Art";
import TallTalesArt from "./tall-tales/Art";
import StormTickerArt from "./storm-ticker/Art";
import SteelBluffArt from "./steel-bluff/Art";
import MiddlePackArt from "./middle-pack/Art";
import KingsLedgerArt from "./kings-ledger/Art";
import TwoFacesArt from "./two-faces/Art";
import ChangingHandsArt from "./changing-hands/Art";
import SnapSumsArt from "./snap-sums/Art";
import SealedStakesArt from "./sealed-stakes/Art";
import GraveyardDashArt from "./graveyard-dash/Art";
import VerdictArt from "./verdict/Art";
import BenefactorsArt from "./benefactors/Art";
import OrderUpArt from "./order-up/Art";
import MarketDayArt from "./market-day/Art";
import LoopLineArt from "./loop-line/Art";
import FiveLampsArt from "./five-lamps/Art";
import StarChartArt from "./star-chart/Art";
import GhostWallsArt from "./ghost-walls/Art";
import PocketCourtArt from "./pocket-court/Art";
import ParliamentArt from "./parliament/Art";
import ColorBrokersArt from "./color-brokers/Art";
import PinkSlipArt from "./pink-slip/Art";
import LuckyDiceArt from "./lucky-dice/Art";
import ExpressLiftArt from "./express-lift/Art";
import FormulaDrawArt from "./formula-draw/Art";
import CornerTheMarketArt from "./corner-the-market/Art";
import SeatShuffleArt from "./seat-shuffle/Art";
import BallotBoxArt from "./ballot-box/Art";
import CleanHandsArt from "./clean-hands/Art";
import RiggedDerbyArt from "./rigged-derby/Art";
import FourSticksArt from "./four-sticks/Art";
import MirrorSiegeArt from "./mirror-siege/Art";
import NightCrossingArt from "./night-crossing/Art";
import ApexArt from "./apex/Art";
import OutbreakArt from "./outbreak/Art";
import PerfectTenArt from "./perfect-ten/Art";
import HotHandArt from "./hot-hand/Art";
import PrismArt from "./prism/Art";
import NightThiefArt from "./night-thief/Art";
import BeanJarArt from "./bean-jar/Art";
import GranaryRunArt from "./granary-run/Art";
import OddOneOutArt from "./odd-one-out/Art";
import UnderTheCupArt from "./under-the-cup/Art";
import BlindHoldemArt from "./blind-holdem/Art";
import MemoryBeltArt from "./memory-belt/Art";
import TriadArt from "./triad/Art";
import InTheRedArt from "./in-the-red/Art";

function Loading() {
  return (
    <div className="flex h-64 items-center justify-center gap-3 rounded-3xl bg-felt text-gold-200 frame-gold">
      <Spinner /> Setting the table…
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyView = ComponentType<ViewProps<any>>;

export const ARTS: Record<string, ComponentType> = {
  "make-ten": MakeTenArt,
  "strange-sums": StrangeSumsArt,
  "turf-war": TurfWarArt,
  "seed-money": SeedMoneyArt,
  "hand-picked": HandPickedArt,
  "deep-seam": DeepSeamArt,
  "tall-tales": TallTalesArt,
  "storm-ticker": StormTickerArt,
  "steel-bluff": SteelBluffArt,
  "middle-pack": MiddlePackArt,
  "kings-ledger": KingsLedgerArt,
  "two-faces": TwoFacesArt,
  "changing-hands": ChangingHandsArt,
  "snap-sums": SnapSumsArt,
  "sealed-stakes": SealedStakesArt,
  "graveyard-dash": GraveyardDashArt,
  "verdict": VerdictArt,
  "benefactors": BenefactorsArt,
  "order-up": OrderUpArt,
  "market-day": MarketDayArt,
  "loop-line": LoopLineArt,
  "five-lamps": FiveLampsArt,
  "star-chart": StarChartArt,
  "ghost-walls": GhostWallsArt,
  "pocket-court": PocketCourtArt,
  "parliament": ParliamentArt,
  "color-brokers": ColorBrokersArt,
  "pink-slip": PinkSlipArt,
  "lucky-dice": LuckyDiceArt,
  "express-lift": ExpressLiftArt,
  "formula-draw": FormulaDrawArt,
  "corner-the-market": CornerTheMarketArt,
  "seat-shuffle": SeatShuffleArt,
  "ballot-box": BallotBoxArt,
  "clean-hands": CleanHandsArt,
  "rigged-derby": RiggedDerbyArt,
  "four-sticks": FourSticksArt,
  "mirror-siege": MirrorSiegeArt,
  "night-crossing": NightCrossingArt,
  "apex": ApexArt,
  "outbreak": OutbreakArt,
  "perfect-ten": PerfectTenArt,
  "hot-hand": HotHandArt,
  "prism": PrismArt,
  "night-thief": NightThiefArt,
  "bean-jar": BeanJarArt,
  "granary-run": GranaryRunArt,
  "odd-one-out": OddOneOutArt,
  "under-the-cup": UnderTheCupArt,
  "blind-holdem": BlindHoldemArt,
  "memory-belt": MemoryBeltArt,
  "triad": TriadArt,
  "in-the-red": InTheRedArt,
  monochrome: MonochromeArt,
  "blind-bluff": BlindBluffArt,
};

export const VIEWS: Record<string, AnyView> = {
  "make-ten": dynamic(() => import("./make-ten/View"), { ssr: false, loading: Loading }),
  "strange-sums": dynamic(() => import("./strange-sums/View"), { ssr: false, loading: Loading }),
  "turf-war": dynamic(() => import("./turf-war/View"), { ssr: false, loading: Loading }),
  "seed-money": dynamic(() => import("./seed-money/View"), { ssr: false, loading: Loading }),
  "hand-picked": dynamic(() => import("./hand-picked/View"), { ssr: false, loading: Loading }),
  "deep-seam": dynamic(() => import("./deep-seam/View"), { ssr: false, loading: Loading }),
  "tall-tales": dynamic(() => import("./tall-tales/View"), { ssr: false, loading: Loading }),
  "storm-ticker": dynamic(() => import("./storm-ticker/View"), { ssr: false, loading: Loading }),
  "steel-bluff": dynamic(() => import("./steel-bluff/View"), { ssr: false, loading: Loading }),
  "middle-pack": dynamic(() => import("./middle-pack/View"), { ssr: false, loading: Loading }),
  "kings-ledger": dynamic(() => import("./kings-ledger/View"), { ssr: false, loading: Loading }),
  "two-faces": dynamic(() => import("./two-faces/View"), { ssr: false, loading: Loading }),
  "changing-hands": dynamic(() => import("./changing-hands/View"), { ssr: false, loading: Loading }),
  "snap-sums": dynamic(() => import("./snap-sums/View"), { ssr: false, loading: Loading }),
  "sealed-stakes": dynamic(() => import("./sealed-stakes/View"), { ssr: false, loading: Loading }),
  "graveyard-dash": dynamic(() => import("./graveyard-dash/View"), { ssr: false, loading: Loading }),
  "verdict": dynamic(() => import("./verdict/View"), { ssr: false, loading: Loading }),
  "benefactors": dynamic(() => import("./benefactors/View"), { ssr: false, loading: Loading }),
  "order-up": dynamic(() => import("./order-up/View"), { ssr: false, loading: Loading }),
  "market-day": dynamic(() => import("./market-day/View"), { ssr: false, loading: Loading }),
  "loop-line": dynamic(() => import("./loop-line/View"), { ssr: false, loading: Loading }),
  "five-lamps": dynamic(() => import("./five-lamps/View"), { ssr: false, loading: Loading }),
  "star-chart": dynamic(() => import("./star-chart/View"), { ssr: false, loading: Loading }),
  "ghost-walls": dynamic(() => import("./ghost-walls/View"), { ssr: false, loading: Loading }),
  "pocket-court": dynamic(() => import("./pocket-court/View"), { ssr: false, loading: Loading }),
  "parliament": dynamic(() => import("./parliament/View"), { ssr: false, loading: Loading }),
  "color-brokers": dynamic(() => import("./color-brokers/View"), { ssr: false, loading: Loading }),
  "pink-slip": dynamic(() => import("./pink-slip/View"), { ssr: false, loading: Loading }),
  "lucky-dice": dynamic(() => import("./lucky-dice/View"), { ssr: false, loading: Loading }),
  "express-lift": dynamic(() => import("./express-lift/View"), { ssr: false, loading: Loading }),
  "formula-draw": dynamic(() => import("./formula-draw/View"), { ssr: false, loading: Loading }),
  "corner-the-market": dynamic(() => import("./corner-the-market/View"), { ssr: false, loading: Loading }),
  "seat-shuffle": dynamic(() => import("./seat-shuffle/View"), { ssr: false, loading: Loading }),
  "ballot-box": dynamic(() => import("./ballot-box/View"), { ssr: false, loading: Loading }),
  "clean-hands": dynamic(() => import("./clean-hands/View"), { ssr: false, loading: Loading }),
  "rigged-derby": dynamic(() => import("./rigged-derby/View"), { ssr: false, loading: Loading }),
  "four-sticks": dynamic(() => import("./four-sticks/View"), { ssr: false, loading: Loading }),
  "mirror-siege": dynamic(() => import("./mirror-siege/View"), { ssr: false, loading: Loading }),
  "night-crossing": dynamic(() => import("./night-crossing/View"), { ssr: false, loading: Loading }),
  "apex": dynamic(() => import("./apex/View"), { ssr: false, loading: Loading }),
  "outbreak": dynamic(() => import("./outbreak/View"), { ssr: false, loading: Loading }),
  "perfect-ten": dynamic(() => import("./perfect-ten/View"), { ssr: false, loading: Loading }),
  "hot-hand": dynamic(() => import("./hot-hand/View"), { ssr: false, loading: Loading }),
  "prism": dynamic(() => import("./prism/View"), { ssr: false, loading: Loading }),
  "night-thief": dynamic(() => import("./night-thief/View"), { ssr: false, loading: Loading }),
  "bean-jar": dynamic(() => import("./bean-jar/View"), { ssr: false, loading: Loading }),
  "granary-run": dynamic(() => import("./granary-run/View"), { ssr: false, loading: Loading }),
  "odd-one-out": dynamic(() => import("./odd-one-out/View"), { ssr: false, loading: Loading }),
  "under-the-cup": dynamic(() => import("./under-the-cup/View"), { ssr: false, loading: Loading }),
  "blind-holdem": dynamic(() => import("./blind-holdem/View"), { ssr: false, loading: Loading }),
  "memory-belt": dynamic(() => import("./memory-belt/View"), { ssr: false, loading: Loading }),
  "triad": dynamic(() => import("./triad/View"), { ssr: false, loading: Loading }),
  "in-the-red": dynamic(() => import("./in-the-red/View"), { ssr: false, loading: Loading }),
  monochrome: dynamic(() => import("./monochrome/View"), { ssr: false, loading: Loading }),
  "blind-bluff": dynamic(() => import("./blind-bluff/View"), { ssr: false, loading: Loading }),
};
