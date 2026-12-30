"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";

type V = {
  round: number;
  rounds: number;
  n: number;
  pos: number[];
  mine: number | null;
  traded: number[];
  ready: number[];
  incoming: number[];
  outgoing: number | null;
  claims: Record<string, number>;
  history: { round: number; longest: number; swaps: number[][]; claims: Record<string, number> }[];
  numbers: number[] | null;
  winners: number[];
  middle: number | null;
  xHolder: number | null;
  time: number;
};

const label = (k: number) => (k === 0 ? "X" : String(k));

export default function SeatShuffleView({ view, seat, act }: ViewProps<V>) {
  const [claim, setClaim] = useState<number | null>(null);
  const name = (i: number) => (i === seat ? "You" : view.seats[i]?.name);
  const atPos = (p: number) => view.pos.indexOf(p);
  const imReady = seat !== null && view.ready.includes(seat);
  const iTraded = seat !== null && view.traded.includes(seat);
  useSoundOn(view.round, "turn", !view.finished);
  useSoundOn(view.incoming.join(), "join", view.incoming.length > 0);
  useSoundOn(view.traded.length, "flip");
  const last = view.history[view.history.length - 1];

  const status = (() => {
    if (view.finished) {
      if (!view.winners.length) return "No run of five. Nobody wins.";
      return seat !== null && view.winners.includes(seat) ? "You're in the run. You win!" : "A run of five is made!";
    }
    if (view.incoming.length) return `${name(view.incoming[0])} wants to swap seats with you.`;
    if (imReady) return "You're ready. Waiting for the others…";
    return iTraded ? "You've swapped this round. Claim a number, or get ready." : "Ask someone to swap, or say you're ready.";
  })();

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>
            round {view.round} / {view.rounds}
          </span>
          <span>{last ? `last round's longest run: ${last.longest}` : "the first count comes after this round"}</span>
        </div>

        <div className="relative mx-auto mt-4 aspect-square w-full max-w-[440px]">
          <div className="absolute inset-[16%] rounded-full bg-[radial-gradient(circle,#5a2a22,#2a1210)] shadow-[inset_0_0_40px_rgb(0_0_0/.6)]" />
          <div className="absolute inset-[16%] flex flex-col items-center justify-center text-center">
            {view.mine !== null && !view.finished && (
              <>
                <span className="text-[10px] uppercase tracking-[0.3em] text-gold-200/70">you are</span>
                <span className="font-display text-6xl font-black text-gold-shine">{label(view.mine)}</span>
                <span className="mt-1 text-[10px] uppercase tracking-[0.2em] text-gold-200/60">runs go clockwise ↻</span>
              </>
            )}
            {view.finished && <span className="font-display text-xl font-bold text-gold-100">{view.winners.length ? "Run of five!" : "No run"}</span>}
          </div>
          {Array.from({ length: view.n }, (_, p) => {
            const who = atPos(p);
            const a = ((-90 + (360 * p) / view.n) * Math.PI) / 180;
            const x = 50 + 41 * Math.cos(a);
            const y = 50 + 41 * Math.sin(a);
            const claimNum = view.claims[String(who)];
            const won = view.winners.includes(who);
            const isMe = who === seat;
            const canAsk = seat !== null && !isMe && !view.finished && !iTraded && !view.traded.includes(who) && view.outgoing === null;
            const real = view.numbers?.[who];
            return (
              <div key={p} className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center" style={{ left: `${x}%`, top: `${y}%` }}>
                <button
                  disabled={!canAsk}
                  onClick={() => act({ type: "request", target: who })}
                  title={canAsk ? `Ask ${view.seats[who]?.name} to swap` : undefined}
                  className={`relative rounded-full p-0.5 transition ${isMe ? "ring-2 ring-gold-300" : ""} ${won ? "ring-2 ring-jade-400" : ""} ${canAsk ? "hover:scale-110" : ""} ${view.outgoing === who ? "ring-2 ring-white animate-pulse" : ""}`}
                >
                  <Avatar name={view.seats[who].name} bot={view.seats[who].bot} size={38} />
                  {real !== undefined && (
                    <span className={`absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full text-xs font-black ${real === 0 ? "bg-ink-900 text-gold-300" : "bg-gold-300 text-ink-950"}`}>
                      {label(real)}
                    </span>
                  )}
                  {view.ready.includes(who) && !view.finished && <span className="absolute -bottom-1 -right-1 rounded-full bg-jade-500 px-1 text-[9px] font-bold text-white">✓</span>}
                </button>
                <span className="mt-0.5 max-w-20 truncate text-[11px] font-semibold text-gold-50">{name(who)}</span>
                {claimNum !== undefined && !view.finished && <span className="rounded-full bg-black/35 px-1.5 text-[10px] text-gold-200">says {label(claimNum)}</span>}
                {view.traded.includes(who) && !view.finished && <span className="text-[9px] uppercase tracking-wider text-gold-200/50">swapped</span>}
              </div>
            );
          })}
        </div>

        <div className="mt-2 min-h-7">
          <LastEvent events={view.events.filter((e) => e.kind !== "ask" && e.kind !== "number")} />
        </div>
        <Status className="mt-2" text={status} mine={!view.finished && (!imReady || view.incoming.length > 0)} deadline={view.deadline} total={view.time} />

        {view.incoming.length > 0 && !view.finished && (
          <div className="mt-3 space-y-2">
            {view.incoming.map((a) => (
              <div key={a} className="flex items-center justify-center gap-2 rounded-xl bg-gold-300/15 p-2 ring-1 ring-gold-300">
                <span className="text-sm text-gold-50">{name(a)} asks to swap seats</span>
                <FeltButton className="h-8 px-3 text-xs" onClick={() => act({ type: "accept", target: a })}>
                  Swap
                </FeltButton>
                <FeltButton tone="ghost" className="h-8 px-3 text-xs" onClick={() => act({ type: "decline", target: a })}>
                  No
                </FeltButton>
              </div>
            ))}
          </div>
        )}

        {seat !== null && !view.finished && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {view.outgoing !== null && (
              <FeltButton tone="ghost" className="h-9 px-3 text-sm" onClick={() => act({ type: "cancel" })}>
                Cancel request to {name(view.outgoing)}
              </FeltButton>
            )}
            <select className="h-9 rounded-full bg-black/30 px-3 text-sm text-gold-50" value={claim ?? ""} onChange={(e) => setClaim(e.target.value === "" ? null : Number(e.target.value))}>
              <option value="">claim a number…</option>
              {Array.from({ length: view.n }, (_, k) => (k + 1) % view.n).map((k) => (
                <option key={k} value={k}>
                  {label(k)}
                </option>
              ))}
            </select>
            <FeltButton tone="ghost" className="h-9 px-3 text-sm" disabled={claim === null} onClick={() => claim !== null && act({ type: "claim", number: claim })}>
              Announce
            </FeltButton>
            <FeltButton className="h-9 px-3 text-sm" onClick={() => act({ type: "ready", value: !imReady })}>
              {imReady ? "Not ready" : "Ready"}
            </FeltButton>
          </div>
        )}
      </Felt>

      <SideList title="Rounds" className="lg:w-72">
        {!view.history.length && <p className="text-sm text-ink-500">After each round the table learns the longest run.</p>}
        <ul className="space-y-1.5 text-sm text-ink-700">
          {[...view.history].reverse().map((h) => (
            <li key={h.round} className="rounded-xl bg-paper-100 px-2 py-1.5">
              <span className="mr-1 text-xs text-ink-400">R{h.round}</span>
              longest run <b className="text-ink-900">{h.longest}</b>
              {h.swaps.length > 0 && <div className="text-xs text-ink-500">swaps: {h.swaps.map(([a, b]) => `${name(a)}↔${name(b)}`).join(", ")}</div>}
            </li>
          ))}
        </ul>
      </SideList>
    </div>
  );
}
