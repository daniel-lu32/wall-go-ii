// Everything the site says about each game. Mechanics live on the server
// (backend/app/games); player counts and options come from meta.json, which is
// generated from the backend. backend/tests/test_catalog.py checks they agree.

import { type GameInfo, type GameMeta, type Kind } from "./common";
import meta from "./meta.json";
import blindBluff from "./blind-bluff/info";
import monochrome from "./monochrome/info";
import makeTen from "./make-ten/info";
import strangeSums from "./strange-sums/info";
import turfWar from "./turf-war/info";
import seedMoney from "./seed-money/info";
import handPicked from "./hand-picked/info";
import deepSeam from "./deep-seam/info";
import tallTales from "./tall-tales/info";
import stormTicker from "./storm-ticker/info";
import steelBluff from "./steel-bluff/info";
import middlePack from "./middle-pack/info";
import kingsLedger from "./kings-ledger/info";
import twoFaces from "./two-faces/info";
import changingHands from "./changing-hands/info";
import snapSums from "./snap-sums/info";
import sealedStakes from "./sealed-stakes/info";
import graveyardDash from "./graveyard-dash/info";
import verdict from "./verdict/info";
import benefactors from "./benefactors/info";
import orderUp from "./order-up/info";
import marketDay from "./market-day/info";
import loopLine from "./loop-line/info";
import fiveLamps from "./five-lamps/info";
import starChart from "./star-chart/info";
import ghostWalls from "./ghost-walls/info";
import pocketCourt from "./pocket-court/info";
import parliament from "./parliament/info";
import colorBrokers from "./color-brokers/info";
import pinkSlip from "./pink-slip/info";
import luckyDice from "./lucky-dice/info";
import expressLift from "./express-lift/info";
import formulaDraw from "./formula-draw/info";
import cornerTheMarket from "./corner-the-market/info";
import seatShuffle from "./seat-shuffle/info";
import ballotBox from "./ballot-box/info";
import cleanHands from "./clean-hands/info";
import riggedDerby from "./rigged-derby/info";
import fourSticks from "./four-sticks/info";
import mirrorSiege from "./mirror-siege/info";
import nightCrossing from "./night-crossing/info";
import apex from "./apex/info";
import outbreak from "./outbreak/info";
import perfectTen from "./perfect-ten/info";
import hotHand from "./hot-hand/info";
import prism from "./prism/info";
import nightThief from "./night-thief/info";
import beanJar from "./bean-jar/info";
import granaryRun from "./granary-run/info";
import oddOneOut from "./odd-one-out/info";
import underTheCup from "./under-the-cup/info";
import blindHoldem from "./blind-holdem/info";
import memoryBelt from "./memory-belt/info";
import triad from "./triad/info";
import inTheRed from "./in-the-red/info";

export type { GameInfo, GameMeta, Kind, OptionInfo, RuleSection } from "./common";

export const CATALOG: GameInfo[] = [monochrome, blindBluff, inTheRed, triad, memoryBelt, blindHoldem, underTheCup, oddOneOut, granaryRun, beanJar, nightThief, prism, hotHand, perfectTen, outbreak, apex, nightCrossing, mirrorSiege, fourSticks, riggedDerby, cleanHands, ballotBox, seatShuffle, cornerTheMarket, formulaDraw, expressLift, luckyDice, pinkSlip, colorBrokers, parliament, pocketCourt, ghostWalls, starChart, fiveLamps, loopLine, marketDay, orderUp, benefactors, verdict, graveyardDash, sealedStakes, snapSums, changingHands, twoFaces, kingsLedger, middlePack, steelBluff, stormTicker, tallTales, deepSeam, handPicked, seedMoney, turfWar, strangeSums, makeTen];

export const META: Record<string, GameMeta> = Object.fromEntries(
  (meta as unknown as GameMeta[]).map((m) => [m.id, m]),
);

export const BY_ID: Record<string, GameInfo> = Object.fromEntries(CATALOG.map((g) => [g.id, g]));

export function playersLabel(id: string): string {
  const m = META[id];
  if (!m) return "";
  return m.minPlayers === m.maxPlayers ? `${m.minPlayers}P` : `${m.minPlayers}–${m.maxPlayers}P`;
}

export const KIND_LABEL: Record<Kind, string> = { main: "Main Match", death: "Death Match" };
