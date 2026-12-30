"use client";

import { useEffect, useState } from "react";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { HorseBadge, HorseToken } from "./Horse";

type V = {
  round: number;
  rounds: number;
  track: number;
  noBet: number;
  positions: number[];
  history: number[][];
  bettable: number[];
  tote: number[];
  bank: number | null;
  myBets: number[] | null;
  myWindow: Record<string, number> | null;
  betDone: number[];
  clues: string[];
  extras: { owner: number | null; text: string | null }[];
  clueCost: number;
  order: number[] | null;
  allClues: string[] | null;
  allBets: number[][] | null;
  payouts: number[] | null;
  window: number;
};

const HORSES = [1, 2, 3, 4, 5, 6, 7, 8];

export default function RiggedDerbyView({ view, seat, act }: ViewProps<V>) {
  const [stake, setStake] = useState<Record<number, number>>({});
  useEffect(() => setStake({}), [view.round]);
  const name = (i: number) => (i === seat ? "You" : view.seats[i]?.name);
  const used = Object.values(stake).reduce((a, b) => a + b, 0);
  const bank = view.bank ?? 0;
  const canBet = seat !== null && !view.finished && view.myWindow === null && bank > 0;
  const room = Math.min(3, bank) - used;
  useSoundOn(view.round, "flip");
  useSoundOn(canBet ? view.round : null, "turn", canBet);
  const lastMove = view.history[view.history.length - 1];
  const place = view.order ? Object.fromEntries(view.order.map((h, i) => [h, i + 1])) : null;

  const status = (() => {
    if (view.finished) return `Horse ${view.order?.[0]} wins, horse ${view.order?.[1]} second.`;
    if (seat === null) return `Round ${view.round + 1} betting…`;
    if (bank <= 0) return "You're out of chips: enjoy the race.";
    if (view.myWindow !== null) return Object.keys(view.myWindow).length ? "Bets placed. Waiting for the others…" : "You pass this round. Waiting…";
    return view.round === 0 ? "Place your opening bets: up to three chips." : "Bet up to three chips before the next round.";
  })();

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>
            {view.finished ? "Final" : `Round ${view.round} of ${view.rounds} run`}
          </span>
          {seat !== null && <span>bank {bank} chips</span>}
        </div>

        <div className="mt-3 space-y-1">
          {HORSES.map((h) => {
            const pos = view.positions[h - 1];
            const pct = (Math.min(pos, view.track) / view.track) * 100;
            const blocked = !view.bettable.includes(h);
            const moved = lastMove?.[h - 1];
            return (
              <div key={h} className="flex items-center gap-2">
                <HorseBadge h={h} size={22} />
                <div className="relative h-8 flex-1 overflow-hidden rounded-md bg-[linear-gradient(90deg,#3f6b45,#2e5133)] shadow-inner">
                  <div className="absolute inset-y-0 bg-garnet-700/35" style={{ left: `${((view.track - view.noBet) / view.track) * 100}%`, right: 0 }} />
                  {Array.from({ length: view.track - 1 }, (_, k) => (
                    <div key={k} className="absolute inset-y-0 w-px bg-white/10" style={{ left: `${((k + 1) / view.track) * 100}%` }} />
                  ))}
                  <div className="absolute inset-y-0 right-0 w-1.5 bg-[repeating-linear-gradient(0deg,#fff_0_4px,#1d1a18_4px_8px)]" />
                  <div className="absolute top-1 transition-[left] duration-700 ease-out" style={{ left: `calc(${pct}% - ${pct > 0 ? 34 : 0}px)` }}>
                    <HorseToken h={h} />
                  </div>
                  {moved !== undefined && !view.finished && <span className="absolute left-1 top-1.5 text-[10px] font-bold text-white/60">+{moved}</span>}
                  {place && place[h] <= 3 && <span className="absolute right-3 top-1.5 rounded bg-gold-300 px-1 text-[10px] font-black text-ink-950">#{place[h]}</span>}
                </div>
                <div className="w-14 text-right text-xs text-gold-100">
                  <span title="all chips on this horse">{view.tote[h - 1]}</span>
                  {view.myBets && view.myBets[h - 1] > 0 && <b className="ml-1 text-gold-300">({view.myBets[h - 1]})</b>}
                </div>
                {canBet && (
                  <div className="flex w-[86px] items-center justify-end gap-1">
                    {blocked ? (
                      <span className="text-[10px] uppercase tracking-wider text-gold-200/40">closed</span>
                    ) : (
                      <>
                        <button
                          className="size-6 rounded bg-black/30 text-gold-100 disabled:opacity-30"
                          disabled={!stake[h]}
                          onClick={() => setStake((s) => ({ ...s, [h]: (s[h] ?? 0) - 1 }))}
                        >
                          −
                        </button>
                        <span className="w-4 text-center text-sm font-bold text-gold-50">{stake[h] ?? 0}</span>
                        <button className="size-6 rounded bg-black/30 text-gold-100 disabled:opacity-30" disabled={room <= 0} onClick={() => setStake((s) => ({ ...s, [h]: (s[h] ?? 0) + 1 }))}>
                          +
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="mt-1 text-right text-[10px] uppercase tracking-widest text-gold-200/50">tote · (yours) · shaded: no bets</div>

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={canBet} deadline={view.deadline} total={view.window} />
        {canBet && (
          <div className="mt-4 flex justify-center gap-3">
            <FeltButton
              disabled={used === 0}
              onClick={() => act({ type: "bet", bets: Object.fromEntries(Object.entries(stake).filter(([, c]) => c > 0)) })}
            >
              Bet {used} chip{used === 1 ? "" : "s"}
            </FeltButton>
            <FeltButton tone="ghost" onClick={() => act({ type: "pass" })}>
              Pass
            </FeltButton>
          </div>
        )}

        {view.finished && view.payouts && (
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            {view.seats.map((s, i) => (
              <div key={i} className="rounded-xl bg-black/20 p-2 text-sm text-gold-50">
                <div className="flex justify-between">
                  <b>{name(i)}</b>
                  <span>{view.payouts![i]} chips</span>
                </div>
                <div className="mt-0.5 text-xs italic text-gold-200/80">“{view.allClues?.[i]}”</div>
              </div>
            ))}
          </div>
        )}
      </Felt>

      <div className="flex flex-col gap-4 lg:w-80">
        {seat !== null && (
          <SideList title="Your clues">
            <ul className="space-y-1.5">
              {view.clues.map((c, i) => (
                <li key={i} className="rounded-xl bg-gold-100 px-3 py-2 font-serif text-[15px] italic leading-snug text-ink-800">
                  {c}
                </li>
              ))}
            </ul>
          </SideList>
        )}
        <SideList title="Sealed clues">
          <ul className="space-y-1.5">
            {view.extras.map((e, k) => (
              <li key={k} className="flex items-center gap-2 rounded-xl bg-paper-100 px-3 py-2 text-sm text-ink-700">
                <span className="text-lg">✉</span>
                {e.text ? (
                  <span className="font-serif italic">{e.text}</span>
                ) : e.owner !== null ? (
                  <span>Bought by {name(e.owner)}</span>
                ) : seat !== null && !view.finished ? (
                  <button
                    onClick={() => act({ type: "buy", clue: k })}
                    disabled={bank < view.clueCost}
                    className="ml-auto rounded-full bg-oxblood-800 px-3 py-1 text-xs font-bold uppercase tracking-wider text-gold-100 disabled:opacity-40"
                  >
                    Buy for {view.clueCost}
                  </button>
                ) : (
                  <span>Unopened</span>
                )}
              </li>
            ))}
          </ul>
        </SideList>
        {!view.finished && (
          <SideList title="Bets in">
            <p className="text-sm text-ink-600">
              {view.betDone.length ? view.betDone.map(name).join(", ") : "Nobody yet"}
            </p>
          </SideList>
        )}
      </div>
    </div>
  );
}
