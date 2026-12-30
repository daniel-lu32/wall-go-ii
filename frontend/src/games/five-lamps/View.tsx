"use client";

import { useEffect, useState } from "react";
import { Avatar, Timer } from "@/components/ui";
import { FeltButton, LastEvent, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { BidCard, Lamps } from "./Lamp";

type Colour = "white" | "black";
type Round = { round: number; leader: number; colours: Colour[]; bids: (number | null)[]; winner: number | null };
type V = {
  round: number;
  rounds: number;
  leader: number;
  toMove: number | null;
  scores: number[];
  lamps: number[];
  table: (Colour | null)[];
  history: Round[];
  replay: number;
  points: number | null;
  mine: number | null;
  whiteAt: number;
  start: number;
  archive: Round[][] | null;
  time: number;
};

export default function FiveLampsView({ view, seat, act }: ViewProps<V>) {
  const me = seat === 0 || seat === 1 ? seat : 0;
  const opp = 1 - me;
  const playing = seat === 0 || seat === 1;
  const myTurn = playing && view.toMove === seat && !view.finished;
  const max = view.points ?? 0;
  const [amount, setAmount] = useState(0);
  useEffect(() => setAmount((a) => Math.min(a, max)), [max]);
  useSoundOn(myTurn ? view.round * 2 + (view.table[opp] ? 1 : 0) : null, "turn", myTurn);
  useSoundOn(view.history.length, "flip");
  const last = view.history[view.history.length - 1];
  const name = (s: number) => (playing && s === me ? "You" : view.seats[s]?.name);
  const colour: Colour = amount >= view.whiteAt ? "white" : "black";

  const status = (() => {
    if (view.finished) {
      const [a, b] = [view.scores[me], view.scores[opp]];
      if (!playing) return `${view.seats[0].name} ${view.scores[0]} – ${view.scores[1]} ${view.seats[1].name}`;
      return a > b ? `You win ${a}–${b}` : a < b ? `You lose ${a}–${b}` : `Drawn ${a}–${b}`;
    }
    if (!playing) return `${view.seats[view.toMove ?? 0]?.name} to bid`;
    if (myTurn) {
      const led = view.table[opp];
      return led ? `They led ${led === "white" ? "white (10+)" : "black (0–9)"}. Your answer?` : "You lead. Bid in secret.";
    }
    return view.table[me] !== null ? "Waiting for their answer…" : "They are choosing a bid…";
  })();

  const side = (s: number) => (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-oxblood-950/35 px-3 py-2">
      <div className="flex min-w-0 items-center gap-2">
        <Avatar name={view.seats[s]?.name ?? "?"} bot={view.seats[s]?.bot} size={34} />
        <div className="min-w-0">
          <div className="truncate font-display text-sm font-semibold text-gold-100">
            {name(s)}
            {view.leader === s && !view.finished && <span className="ml-1 text-gold-300">★ leads</span>}
          </div>
          <Lamps lit={view.lamps[s]} size={20} />
        </div>
      </div>
      <div className="text-right">
        {playing && s === me && view.points !== null && <div className="text-[11px] text-gold-200/70">{view.points} points left</div>}
        <div className="font-display text-3xl font-bold leading-none text-gold">{view.scores[s]}</div>
        <div className="text-[10px] uppercase tracking-widest text-gold-100/60">rounds</div>
      </div>
    </div>
  );

  const slot = (s: number) => (
    <div className="flex flex-col items-center gap-2">
      <div className="flex h-[6.5rem] w-[5rem] items-center justify-center rounded-2xl border-2 border-dashed border-gold-400/30 bg-oxblood-950/30">
        {view.table[s] ? <BidCard key={`${view.round}-${s}`} colour={view.table[s]!} value={playing && s === me ? view.mine : null} className="animate-pop" /> : null}
      </div>
      <span className="max-w-24 truncate text-xs text-gold-100/80">{name(s)}</span>
    </div>
  );

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <div className="relative flex-1 overflow-hidden rounded-3xl bg-felt p-4 frame-gold sm:p-6">
        {view.replay > 0 && (
          <div className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full border border-gold-400/50 bg-oxblood-950/70 px-3 py-1 font-display text-[11px] tracking-widest text-gold-200">
            REPLAY {view.replay}
          </div>
        )}
        {side(opp)}
        <div className="my-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:my-7">
          <div className="flex justify-end">{slot(opp)}</div>
          <div className="flex flex-col items-center gap-2 px-2 text-center">
            <span className="font-display text-[11px] uppercase tracking-[0.3em] text-gold-300/80">Round</span>
            <span className="font-display text-3xl font-bold text-gold">
              {view.round}
              <span className="text-lg text-gold-300/60">/{view.rounds}</span>
            </span>
            {!view.finished && <Timer deadline={view.deadline} total={view.time} />}
          </div>
          <div className="flex justify-start">{slot(me)}</div>
        </div>

        <div key={view.history.length} className="mb-3 min-h-6 text-center animate-rise">
          {last && !view.finished && (
            <span className="font-serif text-lg italic text-gold-100/90">
              Round {last.round}: {last.winner === null ? "a draw" : `${name(last.winner)} won`} · <span className="not-italic">{last.colours.join(" vs ")}</span>
            </span>
          )}
          {view.finished && <LastEvent events={view.events} />}
        </div>

        <div className={`mx-auto mb-4 w-fit rounded-full px-4 py-1.5 text-center font-display text-sm tracking-wide ${myTurn ? "bg-gold-300 text-ink-950 animate-pulse-ring" : "bg-oxblood-950/50 text-gold-100"}`}>
          {status}
        </div>

        {side(me)}

        {myTurn && (
          <div className="mt-5 flex flex-col items-center gap-3">
            <div className="flex items-center gap-3">
              <FeltButton tone="ghost" className="size-10 p-0 text-xl" disabled={amount <= 0} onClick={() => setAmount(amount - 1)}>
                −
              </FeltButton>
              <BidCard colour={colour} value={amount} />
              <FeltButton tone="ghost" className="size-10 p-0 text-xl" disabled={amount >= max} onClick={() => setAmount(amount + 1)}>
                +
              </FeltButton>
            </div>
            <input type="range" min={0} max={max} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="w-64 accent-gold-300" aria-label="Bid" />
            <div className="flex flex-wrap justify-center gap-1.5">
              {[0, 5, 9, 10, 15, 20, 30].filter((v) => v <= max).map((v) => (
                <button key={v} onClick={() => setAmount(v)} className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${amount === v ? "bg-gold-300 text-ink-950" : "bg-black/25 text-gold-100 hover:bg-black/40"}`}>
                  {v}
                </button>
              ))}
              <button onClick={() => setAmount(max)} className="rounded-full bg-black/25 px-2.5 py-0.5 text-xs font-bold text-gold-100 hover:bg-black/40">
                all {max}
              </button>
            </div>
            <FeltButton onClick={() => act({ type: "bid", amount })}>
              Bid {amount} ({colour})
            </FeltButton>
          </div>
        )}
      </div>

      <aside className="h-fit rounded-3xl border border-paper-300 bg-ivory p-4 shadow-card lg:w-72">
        <h3 className="mb-3 text-sm font-bold uppercase tracking-[0.2em] text-ink-700">Rounds</h3>
        <div className="grid grid-cols-[auto_repeat(9,minmax(0,1fr))] items-center gap-x-1 gap-y-2 text-center">
          <span />
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} className="text-[10px] font-semibold text-ink-500">
              {i + 1}
            </span>
          ))}
          {[me, opp].map((p) => (
            <Row key={p} label={name(p)} p={p} rounds={view.history} />
          ))}
        </div>
        <p className="mt-4 text-xs leading-relaxed text-ink-600">
          {view.finished ? "Every bid revealed." : "You see your own bids. Theirs stay hidden until the end: only colours and who won."}
        </p>
        {view.archive && view.archive.length > 1 && <p className="mt-2 text-xs text-ink-500">Replays played: {view.archive.length - 1}.</p>}
      </aside>
    </div>
  );
}

function Row({ label, p, rounds }: { label?: string; p: number; rounds: Round[] }) {
  return (
    <>
      <span className="max-w-16 truncate pr-1 text-left text-xs font-semibold text-ink-700">{label}</span>
      {Array.from({ length: 9 }, (_, i) => {
        const r = rounds[i];
        if (!r) return <span key={i} className="mx-auto h-7 w-5 rounded border border-dashed border-paper-400" />;
        return (
          <span key={i} className="relative mx-auto">
            <BidCard colour={r.colours[p]} value={r.bids[p]} size="xs" />
            {r.winner === p && <span className="absolute -right-1 -top-1 size-2.5 rounded-full bg-gold-400 ring-1 ring-ink-900/40" title="won" />}
          </span>
        );
      })}
    </>
  );
}
