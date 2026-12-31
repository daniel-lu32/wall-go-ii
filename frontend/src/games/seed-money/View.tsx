"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, PlayingCard, SideList, Status, Stepper, useSoundOn } from "../kit";
import type { ViewProps } from "../types";

type Fighter = { seat: number; card: number; seed: number; total: number };
type Showdown = { round: number; fighters: Fighter[]; winner: number | null; pot: number; seeds: number[] };
type V = {
  phase: "act" | "keep" | "bet" | "reveal";
  round: number;
  rounds: number;
  lead: number;
  order: number[];
  current: number | null;
  seeds: number[];
  pile: number;
  card: number | null;
  drawn: number | null;
  moves: Record<string, { kind: "draw" | "sow"; card?: number }>;
  stake: number | null;
  fighters: number[];
  folded: number[];
  chips: number[];
  last: Showdown | null;
  maxStake: number;
  bonus: number;
  time: number;
};

export default function SeedMoneyView({ view, seat, act }: ViewProps<V>) {
  const [stake, setStake] = useState(2);
  const name = (s: number) => (s === seat ? "You" : view.seats[s]?.name);
  const mine = view.current === seat && seat !== null && !view.finished;
  const myChips = seat !== null ? view.chips[seat] : 0;
  const top = Math.max(1, Math.min(view.maxStake, myChips));
  useSoundOn(`${view.round}-${view.phase}-${view.current}`, view.phase === "reveal" ? "flip" : "chip", view.round > 0);
  useSoundOn(mine ? `${view.round}-${view.phase}` : null, "turn", mine);

  const showdown = view.phase === "reveal" || view.finished ? view.last : null;
  const status = (() => {
    if (view.finished) return "Every player has led.";
    if (view.phase === "reveal") return showdown?.winner != null ? `${name(showdown.winner)} takes the pot.` : "Nobody fought.";
    const who = view.current !== null ? view.seats[view.current].name : "";
    if (view.phase === "act") return mine ? "Draw a card, or sow a new seed." : `${who} is choosing…`;
    if (view.phase === "keep") return mine ? "Keep one of the two cards." : `${who} is looking at a card…`;
    if (mine) return view.stake === null ? "Fight for a stake, or fold." : `Pay ${view.stake} to fight, or fold.`;
    return `${who} is deciding whether to fight…`;
  })();

  const tag = (p: number) => {
    if (view.phase === "reveal" && showdown) {
      const f = showdown.fighters.find((x) => x.seat === p);
      return f ? `${f.card}${f.seed ? ` + ${f.seed}` : ""} = ${f.total}` : "folded";
    }
    if (view.fighters.includes(p)) return `fights ${view.stake}`;
    if (view.folded.includes(p)) return "folds";
    const m = view.moves[String(p)];
    if (m) return m.kind === "sow" ? `sowed ${m.card}` : "drew";
    return "";
  };

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>
            round {view.round} of {view.rounds}
          </span>
          <span>{view.pile} cards in the pile</span>
        </div>

        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {view.order.map((p) => {
            const s = view.seats[p];
            const win = showdown?.winner === p;
            return (
              <div
                key={p}
                className={`flex min-w-24 flex-col items-center gap-1 rounded-2xl px-2 py-2 transition ${
                  win ? "bg-gold-300 text-ink-950" : view.current === p ? "bg-gold-300/25 ring-2 ring-gold-300" : view.folded.includes(p) ? "bg-black/10 opacity-50" : "bg-black/20"
                }`}
              >
                <div className="flex items-center gap-1">
                  <Avatar name={s.name} bot={s.bot} size={22} />
                  {p === view.lead && <span className="rounded bg-gold-200/80 px-1 text-[9px] font-bold uppercase text-ink-950">lead</span>}
                </div>
                <span className={`max-w-24 truncate text-xs font-semibold ${win ? "" : "text-gold-100"}`}>{name(p)}</span>
                <span className={`text-[11px] ${win ? "font-bold" : "text-gold-200/70"}`}>{tag(p) || "·"}</span>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-end justify-center gap-8">
          <div className="flex flex-col items-center gap-1">
            <span className="text-[11px] uppercase tracking-[0.25em] text-gold-200/70">seeds</span>
            <div className="flex gap-2">
              {view.seeds.map((s, i) => (
                <PlayingCard key={`${s}-${i}`} value={s} tone="green" sub={<span className="text-[10px]">🌱</span>} className="animate-pop" />
              ))}
            </div>
          </div>
          {seat !== null && view.card !== null && (
            <div className="flex flex-col items-center gap-1">
              <span className="text-[11px] uppercase tracking-[0.25em] text-gold-200/70">your card</span>
              {view.phase === "keep" && view.drawn !== null && mine ? (
                <div className="flex gap-3">
                  {[view.card, view.drawn].map((c, i) => (
                    <div key={i} className="flex flex-col items-center gap-1">
                      <PlayingCard value={c} size="lg" onClick={() => act({ type: "keep", card: c })} className={i === 1 ? "animate-flip" : ""} />
                      <FeltButton tone={i === 0 ? "ghost" : "gold"} className="px-3 py-1 text-xs" onClick={() => act({ type: "keep", card: c })}>
                        Keep {c}
                      </FeltButton>
                    </div>
                  ))}
                </div>
              ) : (
                <PlayingCard value={view.card} size="lg" />
              )}
            </div>
          )}
        </div>
        <p className="mt-2 text-center text-[11px] text-gold-200/60">At the showdown the lowest fighting card gets the highest seed, the next lowest the next.</p>

        <div className="mt-4 flex min-h-12 flex-wrap items-center justify-center gap-3">
          {mine && view.phase === "act" && (
            <>
              <FeltButton onClick={() => act({ type: "draw" })}>Draw a card</FeltButton>
              <FeltButton tone="ghost" onClick={() => act({ type: "sow" })}>
                Sow a seed
              </FeltButton>
            </>
          )}
          {mine && view.phase === "bet" && view.stake === null && (
            <>
              <Stepper value={Math.min(stake, top)} min={1} max={top} onChange={setStake} />
              <FeltButton onClick={() => act({ type: "fight", stake: Math.min(stake, top) })}>Fight for {Math.min(stake, top)}</FeltButton>
              <FeltButton tone="ghost" onClick={() => act({ type: "fold" })}>
                Fold
              </FeltButton>
            </>
          )}
          {mine && view.phase === "bet" && view.stake !== null && (
            <>
              <FeltButton disabled={myChips < view.stake} onClick={() => act({ type: "fight" })}>
                Fight: pay {view.stake}
              </FeltButton>
              <FeltButton tone="ghost" onClick={() => act({ type: "fold" })}>
                Fold
              </FeltButton>
            </>
          )}
        </div>

        <div className="mt-2 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={mine} deadline={view.finished || view.phase === "reveal" ? null : view.deadline} total={view.time} />
      </Felt>

      <div className="flex flex-col gap-4 lg:w-72">
        <SideList title="Chips">
          <ul className="space-y-1.5">
            {view.seats
              .map((s, p) => ({ s, p }))
              .sort((a, b) => view.chips[b.p] - view.chips[a.p])
              .map(({ s, p }) => (
                <li key={p} className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ${p === seat ? "bg-gold-100/60" : "bg-paper-100"}`}>
                  <Avatar name={s.name} bot={s.bot} size={22} />
                  <span className="flex-1 truncate text-sm font-semibold text-ink-800">{name(p)}</span>
                  <b className="w-8 text-right text-oxblood-800">{view.chips[p]}</b>
                </li>
              ))}
          </ul>
        </SideList>
        {view.last && view.last.fighters.length > 0 && (
          <SideList title={`Round ${view.last.round} showdown`}>
            <ul className="space-y-1 text-xs text-ink-700">
              {view.last.fighters.map((f) => (
                <li key={f.seat} className={`flex items-center justify-between rounded-lg px-2 py-1 ${f.seat === view.last!.winner ? "bg-gold-100 font-bold" : "bg-paper-100"}`}>
                  <span className="truncate">{name(f.seat)}</span>
                  <span>
                    {f.card}
                    {f.seed ? <span className="text-jade-600"> + {f.seed}</span> : null} = {f.total}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-1 text-[11px] text-ink-500">
              Pot {view.last.pot} + bonus {view.bonus}
            </p>
          </SideList>
        )}
      </div>
    </div>
  );
}
