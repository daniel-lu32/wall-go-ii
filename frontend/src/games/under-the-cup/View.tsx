"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, Stepper, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { CupIcon, SymbolIcon } from "./Cup";

type Bet = { amount: number; symbol: string | null } | null;
type V = {
  phase: "hide" | "bet" | "done";
  round: number;
  rounds: number;
  chips: number[];
  bettor: number | null;
  firstBettor: number | null;
  limits: [number, number] | null;
  bets: Bet[];
  owner: (number | null)[];
  cups: (string | null)[];
  myRounds: number[];
  backing: Record<string, number>;
  ready: number[];
  history: { round: number; cup: string; by: number | null; bets: { amount: number; symbol: string }[]; delta: number[] }[];
};

const SYMS = ["sun", "moon", "star"];

function SymbolPicker({ value, onChange }: { value: string | null; onChange: (s: string) => void }) {
  return (
    <div className="flex gap-2">
      {SYMS.map((s) => (
        <button
          key={s}
          onClick={() => onChange(s)}
          className={`flex flex-col items-center rounded-xl p-1.5 transition ${value === s ? "bg-gold-300 ring-2 ring-gold-100" : "bg-[#fbf6ec]/90 hover:-translate-y-0.5"}`}
          aria-pressed={value === s}
        >
          <SymbolIcon symbol={s} size={38} />
          <span className="text-[10px] font-bold uppercase tracking-wider text-ink-800">{s}</span>
        </button>
      ))}
    </div>
  );
}

export default function UnderTheCupView({ view, seat, room, act }: ViewProps<V>) {
  const turnSecs = Number(room.opts.turn ?? 0);
  const isDuelist = seat === 0 || seat === 1;
  const isHider = seat !== null && seat >= 2;
  const myBet = view.phase === "bet" && seat !== null && view.bettor === seat && !view.finished;
  const myHide = view.phase === "hide" && isHider && !view.ready.includes(seat!);
  const [symbol, setSymbol] = useState<string | null>(null);
  const [amount, setAmount] = useState(1);
  const [hideSyms, setHideSyms] = useState<(string | null)[]>([]);
  const [back, setBack] = useState<number | null>(null);

  useEffect(() => {
    if (view.limits) setAmount(view.limits[0]);
    setSymbol(null);
  }, [view.round, view.bettor]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (myHide && hideSyms.length !== view.myRounds.length) setHideSyms(view.myRounds.map(() => null));
  }, [myHide, view.myRounds.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useSoundOn(myBet || myHide ? `${view.phase}${view.round}` : null, "turn", myBet || myHide);
  useSoundOn(view.history.length, "flip");

  const name = (i: number | null) => (i === null ? "the house" : i === seat ? "you" : view.seats[i]?.name);
  const status = (() => {
    if (view.finished) {
      const [a, b] = view.chips;
      if (a === b) return "A dead heat.";
      const w = a > b ? 0 : 1;
      if (seat === w) return "You win the duel!";
      if (isHider) return view.backing[String(seat)] === w ? `${name(w)} wins, and you backed them.` : `${name(w)} wins. You backed the wrong duelist.`;
      return `${name(w)} wins the duel.`;
    }
    if (view.phase === "hide") return myHide ? "Fill your cups and choose a duelist to back." : isHider ? "Waiting for the other hiders…" : "The hiders are filling the cups…";
    if (myBet) {
      const first = view.firstBettor === seat;
      return first ? "You bet first. Stake low or high, then pick a symbol." : `Match it at least twice over: stake ${view.limits?.[0]} or more.`;
    }
    return `${name(view.bettor)} is betting…`;
  })();

  const lo = view.limits?.[0] ?? 1;
  const hi = view.limits?.[1] ?? 1;

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="grid grid-cols-2 gap-3">
          {[0, 1].map((d) => {
            const b = view.bets[d];
            return (
              <div key={d} className={`rounded-2xl p-3 ${view.bettor === d && !view.finished ? "bg-gold-300/10 ring-1 ring-gold-300/60" : "bg-oxblood-950/35"}`}>
                <div className="flex items-center gap-2">
                  <Avatar name={view.seats[d].name} bot={view.seats[d].bot} size={30} />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-gold-50">{d === seat ? "You" : view.seats[d].name}</div>
                    <div className="text-[11px] uppercase tracking-widest text-gold-200/70">duelist{view.firstBettor === d ? " · bets first" : ""}</div>
                  </div>
                  <div className="ml-auto text-right">
                    <div className="font-display text-2xl font-bold text-gold-100 tabular-nums">{view.chips[d]}</div>
                    <div className="text-[10px] uppercase tracking-widest text-gold-200/70">chips</div>
                  </div>
                </div>
                <div className="mt-2 h-9 text-sm text-gold-100/90">
                  {b ? (
                    <span className="inline-flex items-center gap-2 rounded-full bg-oxblood-950/50 px-3 py-1">
                      staked <b>{b.amount}</b> on {b.symbol ? <SymbolIcon symbol={b.symbol} size={20} /> : <span className="text-gold-300">?</span>}
                    </span>
                  ) : (
                    <span className="text-gold-200/50">no bet yet</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-end justify-center gap-2">
          {view.cups.map((c, r) => {
            const current = view.phase === "bet" && r === view.round - 1 && !view.finished;
            const lifted = r < view.round - (view.phase === "bet" ? 1 : 0) || view.finished;
            const mine = view.myRounds.includes(r);
            return (
              <div key={r} className="relative flex w-14 flex-col items-center">
                <CupIcon size={current ? 58 : 46} lifted={lifted && c !== null} glow={current} />
                {c && (lifted || mine) && (
                  <div className={`absolute bottom-5 rounded-full bg-[#fbf6ec] p-0.5 shadow ${mine && !lifted ? "ring-2 ring-gold-300" : ""}`}>
                    <SymbolIcon symbol={c} size={20} />
                  </div>
                )}
                <span className={`mt-1 text-[10px] font-bold ${current ? "text-gold-200" : "text-gold-200/60"}`}>{r + 1}</span>
                <span className="max-w-14 truncate text-[9px] text-gold-200/50">{view.owner[r] === null ? "house" : view.owner[r] === seat ? "yours" : view.seats[view.owner[r]!]?.name.split(" ")[0]}</span>
              </div>
            );
          })}
        </div>

        <div className="mt-4 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={myBet || myHide} deadline={view.deadline} total={view.phase === "hide" ? Math.max(45, turnSecs * 2) : turnSecs} />

        {myBet && (
          <div className="mt-4 flex flex-col items-center gap-3">
            <SymbolPicker value={symbol} onChange={setSymbol} />
            <div className="flex items-center gap-3">
              <Stepper value={Math.min(Math.max(amount, lo), hi)} min={lo} max={hi} onChange={setAmount} />
              <FeltButton disabled={!symbol} onClick={() => act({ type: "bet", amount: Math.min(Math.max(amount, lo), hi), symbol })}>
                Bet {Math.min(Math.max(amount, lo), hi)}
              </FeltButton>
            </div>
          </div>
        )}

        {myHide && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap justify-center gap-4">
              {view.myRounds.map((r, k) => (
                <div key={r} className="flex flex-col items-center gap-1 rounded-2xl bg-oxblood-950/40 p-2">
                  <span className="text-[11px] uppercase tracking-widest text-gold-200/80">cup {r + 1}</span>
                  <SymbolPicker value={hideSyms[k] ?? null} onChange={(s) => setHideSyms((h) => h.map((x, j) => (j === k ? s : x)))} />
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="text-xs uppercase tracking-widest text-gold-200/80">back</span>
              {[0, 1].map((d) => (
                <FeltButton key={d} tone={back === d ? "gold" : "ghost"} onClick={() => setBack(d)}>
                  {view.seats[d].name}
                </FeltButton>
              ))}
              <FeltButton
                tone="garnet"
                disabled={back === null || hideSyms.some((s) => !s) || hideSyms.length !== view.myRounds.length}
                onClick={() => act({ type: "hide", symbols: hideSyms, back })}
              >
                Seal my cups
              </FeltButton>
            </div>
          </div>
        )}
      </Felt>

      <SideList title="Lifted cups" className="lg:w-72">
        {!isDuelist && view.backing[String(seat)] !== undefined && (
          <p className="mb-3 rounded-xl bg-paper-100 px-3 py-2 text-sm text-ink-700">
            You back <b>{view.seats[view.backing[String(seat)]]?.name}</b>.
          </p>
        )}
        {view.phase === "hide" && (
          <p className="mb-3 text-sm text-ink-600">
            Hiders ready: {view.ready.length} of {view.seats.length - 2}
          </p>
        )}
        <ol className="space-y-1.5">
          {[...view.history].reverse().map((h) => (
            <li key={h.round} className="flex items-center gap-2 rounded-xl bg-paper-100 px-2 py-1.5 text-sm">
              <span className="w-6 text-ink-500">#{h.round}</span>
              <SymbolIcon symbol={h.cup} size={22} />
              <span className="truncate text-xs text-ink-500">by {name(h.by)}</span>
              <span className="ml-auto flex gap-2 text-xs font-semibold tabular-nums">
                {h.delta.map((d, i) => (
                  <span key={i} className={d > 0 ? "text-jade-600" : "text-garnet-600"}>
                    {d > 0 ? "+" : ""}
                    {d}
                  </span>
                ))}
              </span>
            </li>
          ))}
          {!view.history.length && <li className="text-sm text-ink-500">No cups lifted yet.</li>}
        </ol>
      </SideList>
    </div>
  );
}
