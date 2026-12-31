"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { ThrowIcon } from "../hot-hand/Hands";

type Throw = "rock" | "paper" | "scissors";
type Call = "win" | "lose" | "draw";
type Spectator = { hand: Throw | null; used: boolean; tip: Throw | null };
type Round = { round: number; challenger: number; spectator: number; throw: Throw; hand: Throw; call: Call; result: Call; right: boolean; amount: number };
type V = {
  phase: "pick" | "bet" | "reveal";
  round: number;
  rounds: number;
  stake: number;
  stakes: number[];
  challenger: number;
  bettor: number;
  crowd: Spectator[];
  left: Record<Throw, number>;
  pick: { spectator: number; throw: Throw } | null;
  last: Round | null;
  chips: number[];
  history: Round[];
  time: number;
};

const THROWS: Throw[] = ["rock", "paper", "scissors"];
const BEATS: Record<Throw, Throw> = { rock: "scissors", paper: "rock", scissors: "paper" };
const result = (t: Throw, h: Throw): Call => (t === h ? "draw" : BEATS[t] === h ? "win" : "lose");
const CALL_LABEL: Record<Call, string> = { win: "They win", lose: "They lose", draw: "Draw" };

function Seat({ i, s, selected, picked, onClick }: { i: number; s: Spectator; selected: boolean; picked: boolean; onClick?: () => void }) {
  const face = s.hand ?? s.tip;
  return (
    <button
      type="button"
      disabled={!onClick}
      onClick={onClick}
      className={`relative flex flex-col items-center gap-1 rounded-2xl px-1.5 pb-1.5 pt-2 transition ${onClick ? "cursor-pointer hover:-translate-y-0.5" : "cursor-default"} ${
        selected || picked ? "bg-gold-300/25 ring-2 ring-gold-300" : s.used ? "opacity-45" : "bg-black/15"
      }`}
    >
      <span className={`grid size-12 place-items-center rounded-full shadow-inner ${s.hand ? "bg-paper-50" : s.tip ? "bg-paper-50/85 ring-2 ring-dashed ring-jade-400" : "bg-oxblood-900 ring-1 ring-gold-300/30"}`}>
        {face ? <ThrowIcon t={face} size={30} /> : <span className="font-display text-lg font-bold text-gold-200/80">?</span>}
      </span>
      <span className="text-[10px] font-semibold uppercase tracking-wider text-gold-100/80">#{i + 1}</span>
      {s.tip && !s.hand && <span className="absolute -right-1 -top-1 rounded-full bg-jade-500 px-1.5 text-[9px] font-bold uppercase text-white">you know</span>}
    </button>
  );
}

export default function HandPickedView({ view, seat, act }: ViewProps<V>) {
  const [spec, setSpec] = useState<number | null>(null);
  const [thr, setThr] = useState<Throw>("rock");
  const name = (s: number) => (s === seat ? "You" : view.seats[s]?.name);
  const picking = view.phase === "pick" && view.challenger === seat && !view.finished;
  const betting = view.phase === "bet" && view.bettor === seat && !view.finished;
  const chosen = spec !== null && !view.crowd[spec]?.used ? spec : null;
  useSoundOn(`${view.round}-${view.phase}`, view.phase === "reveal" ? "flip" : "chip", view.round > 0);
  useSoundOn(picking || betting ? `${view.round}-${view.phase}` : null, "turn", picking || betting);

  // From my seat: throws not yet seen and not among the spectators I know.
  const hidden = { ...view.left };
  view.crowd.forEach((s) => {
    if (s.tip && !s.used) hidden[s.tip] -= 1;
  });
  const pickedTip = view.pick ? view.crowd[view.pick.spectator].tip : null;
  const odds = (() => {
    if (!view.pick || !betting) return null;
    if (pickedTip) return { [result(view.pick.throw, pickedTip)]: 1 } as Partial<Record<Call, number>>;
    const n = THROWS.reduce((a, t) => a + hidden[t], 0) || 1;
    const o: Partial<Record<Call, number>> = {};
    THROWS.forEach((h) => (o[result(view.pick!.throw, h)] = hidden[h] / n));
    return o;
  })();

  const status = (() => {
    if (view.finished) return "The duel is over.";
    if (view.phase === "reveal") return view.last?.right ? `${name(view.bettor)} called it.` : `${name(view.challenger)} got away with it.`;
    if (view.phase === "pick") return picking ? "Pick a spectator and a throw." : `${view.seats[view.challenger].name} is choosing a spectator…`;
    return betting ? "Call the result." : `${view.seats[view.bettor].name} is making the call…`;
  })();

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>
            round {Math.max(1, view.round)} of {view.rounds}
          </span>
          <span className="flex items-center gap-1">
            {view.stakes.map((s, i) => (
              <span key={i} className={`grid size-5 place-items-center rounded-full text-[10px] font-bold ${i + 1 === view.round ? "bg-gold-300 text-ink-950" : i + 1 < view.round ? "bg-black/30 text-gold-200/40" : "bg-black/20 text-gold-100/70"}`}>
                {s}
              </span>
            ))}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-6 gap-2 rounded-2xl bg-[radial-gradient(ellipse_at_top,#3a2030,#1d1118)] p-3 shadow-inner ring-1 ring-black/40">
          {view.crowd.map((s, i) => (
            <Seat key={i} i={i} s={s} selected={picking && chosen === i} picked={!picking && view.pick?.spectator === i && view.phase !== "pick"} onClick={picking && !s.used ? () => setSpec(i) : undefined} />
          ))}
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-3 text-[11px] text-gold-200/70">
          <span>not yet shown:</span>
          {THROWS.map((t) => (
            <span key={t} className="flex items-center gap-1">
              <ThrowIcon t={t} size={16} /> {view.left[t]}
            </span>
          ))}
          <span className="text-gold-200/40">·</span>
          <span>unknown to you:</span>
          {THROWS.map((t) => (
            <span key={t} className="flex items-center gap-1">
              <ThrowIcon t={t} size={16} /> {hidden[t]}
            </span>
          ))}
        </div>

        <div className="mt-4 flex min-h-36 flex-col items-center justify-center gap-3">
          {picking && (
            <>
              <div className="flex gap-2">
                {THROWS.map((t) => (
                  <button key={t} onClick={() => setThr(t)} className={`grid size-16 place-items-center rounded-2xl bg-paper-50 shadow transition hover:-translate-y-0.5 ${thr === t ? "ring-4 ring-gold-300" : "opacity-70"}`} aria-label={t}>
                    <ThrowIcon t={t} size={44} />
                  </button>
                ))}
              </div>
              <FeltButton disabled={chosen === null} onClick={() => chosen !== null && act({ type: "pick", spectator: chosen, throw: thr })}>
                {chosen === null ? "Pick a spectator" : `Play ${thr} against #${chosen + 1}`}
              </FeltButton>
            </>
          )}
          {view.pick && view.phase !== "pick" && (
            <div className="flex items-center gap-4">
              <div className="flex flex-col items-center gap-1">
                <span className="grid size-20 place-items-center rounded-2xl bg-paper-50 shadow-lg">
                  <ThrowIcon t={view.pick.throw} size={56} />
                </span>
                <span className="text-xs text-gold-100/80">{name(view.challenger)}</span>
              </div>
              <span className="font-display text-2xl font-bold text-gold-300">vs</span>
              <div className="flex flex-col items-center gap-1">
                <span className={`grid size-20 place-items-center rounded-2xl shadow-lg ${view.phase === "reveal" ? "animate-flip bg-paper-50" : "bg-oxblood-900 ring-2 ring-gold-300/40"}`}>
                  {view.phase === "reveal" && view.last ? <ThrowIcon t={view.last.hand} size={56} /> : <span className="font-display text-3xl text-gold-200">?</span>}
                </span>
                <span className="text-xs text-gold-100/80">spectator #{view.pick.spectator + 1}</span>
              </div>
            </div>
          )}
          {view.phase === "reveal" && view.last && (
            <p className="animate-rise font-display text-lg text-gold-100">
              A {view.last.result} for {name(view.last.challenger)} · {name(view.bettor)} called {view.last.call}{" "}
              <b className={view.last.right ? "text-jade-400" : "text-garnet-300"}>{view.last.right ? `(+${view.last.amount})` : `(−${view.last.amount})`}</b>
            </p>
          )}
          {betting && (
            <div className="flex flex-wrap justify-center gap-2">
              {(["win", "lose", "draw"] as Call[]).map((c) => (
                <FeltButton key={c} tone={c === "draw" ? "ghost" : c === "win" ? "gold" : "garnet"} onClick={() => act({ type: "bet", call: c })}>
                  {CALL_LABEL[c]}
                  {odds && <span className="ml-1.5 text-[11px] opacity-70">{Math.round((odds[c] ?? 0) * 100)}%</span>}
                </FeltButton>
              ))}
            </div>
          )}
        </div>

        <div className="mt-2 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={picking || betting} deadline={view.finished || view.phase === "reveal" ? null : view.deadline} total={view.time} />
      </Felt>

      <div className="flex flex-col gap-4 lg:w-72">
        <SideList title="Chips">
          <ul className="space-y-1.5">
            {view.seats.map((s, p) => (
              <li key={p} className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ${p === seat ? "bg-gold-100/60" : "bg-paper-100"}`}>
                <Avatar name={s.name} bot={s.bot} size={24} />
                <span className="flex-1 truncate text-sm font-semibold text-ink-800">{name(p)}</span>
                {!view.finished && <span className="text-[10px] uppercase tracking-wider text-ink-400">{p === view.challenger ? "challenger" : "bettor"}</span>}
                <b className="w-7 text-right text-lg text-oxblood-800">{view.chips[p]}</b>
              </li>
            ))}
          </ul>
        </SideList>
        {view.history.length > 0 && (
          <SideList title="Rounds">
            <ul className="space-y-1">
              {[...view.history].reverse().map((h) => (
                <li key={h.round} className="flex items-center gap-1.5 rounded-lg bg-paper-100 px-2 py-1 text-xs text-ink-700">
                  <span className="w-5 font-bold text-ink-400">{h.round}</span>
                  <ThrowIcon t={h.throw} size={18} />
                  <span className="text-ink-400">v</span>
                  <ThrowIcon t={h.hand} size={18} />
                  <span className="flex-1 truncate">
                    #{h.spectator + 1} · called {h.call}
                  </span>
                  <b className={h.right ? "text-jade-600" : "text-garnet-600"}>{h.right ? "✓" : "✗"}</b>
                </li>
              ))}
            </ul>
          </SideList>
        )}
      </div>
    </div>
  );
}
