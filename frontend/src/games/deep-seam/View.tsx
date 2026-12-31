"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, Stepper, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { Ore } from "./Ore";

type Session = { session: number; crew: number; drawn: string[]; haul: number; collapsed: boolean; orders: Record<string, number>; need: number; paid: boolean; gains: Record<string, number> };
type V = {
  phase: "order" | "dig";
  session: number;
  sessions: number;
  crews: number[][];
  crew: number;
  foreman: number | null;
  drawn: string[];
  haul: number;
  bombs: number;
  bust: number;
  left: Record<string, number>;
  ordered: number[];
  myOrder: number | null;
  ore: number[];
  history: Session[];
  values: Record<string, number>;
  maxOrder: number;
  time: number;
};

export default function DeepSeamView({ view, seat, act }: ViewProps<V>) {
  const [amount, setAmount] = useState(8);
  const name = (s: number) => (s === seat ? "You" : view.seats[s]?.name);
  const miners = view.crews[view.crew] ?? [];
  const mining = seat !== null && miners.includes(seat);
  const ordering = seat !== null && view.phase === "order" && !mining && view.myOrder === null && !view.finished;
  const digging = view.phase === "dig" && view.foreman === seat && !view.finished;
  const last = view.history[view.history.length - 1];
  useSoundOn(view.drawn.length, view.drawn[view.drawn.length - 1] === "bomb" ? "error" : "chip", view.drawn.length > 0);
  useSoundOn(ordering || digging ? `${view.session}-${view.phase}-${view.drawn.length}` : null, "turn", ordering || digging);

  const status = (() => {
    if (view.finished) return "The mine is closed.";
    if (view.phase === "order") {
      if (mining) return "Your crew is waiting for the orders.";
      return ordering ? "Place your order." : `Order in (${view.myOrder}). Waiting for the rest…`;
    }
    if (digging) return `Dig on, or stop and haul ${view.haul}?`;
    return `${view.seats[view.foreman!].name} is ${mining ? "leading your crew" : "digging"}…`;
  })();

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>
            dig {Math.min(view.session, view.sessions)} of {view.sessions}
          </span>
          <span>crew {view.crew + 1} in the mine</span>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          {miners.map((p) => (
            <span key={p} className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm ${view.foreman === p ? "bg-gold-300 font-bold text-ink-950" : "bg-black/25 text-gold-100"}`}>
              <Avatar name={view.seats[p].name} bot={view.seats[p].bot} size={20} /> {name(p)} {view.foreman === p && "⛏️"}
            </span>
          ))}
        </div>

        <div className="mt-3 rounded-2xl bg-[linear-gradient(180deg,#2b2119,#17110c)] p-3 shadow-inner ring-1 ring-black/50">
          <div className="flex items-center justify-between text-sm text-gold-100">
            <span>
              haul <b className="font-display text-2xl text-gold-200">{view.haul}</b>
            </span>
            <span className="flex items-center gap-1">
              {Array.from({ length: view.bust }, (_, i) => (
                <span key={i} className={`text-lg ${i < view.bombs ? "" : "opacity-25 grayscale"}`}>
                  💣
                </span>
              ))}
            </span>
          </div>
          <div className="mt-2 flex min-h-10 flex-wrap gap-1.5">
            {view.drawn.length === 0 && <span className="text-xs text-gold-200/50">Nothing dug yet.</span>}
            {view.drawn.map((k, i) => (
              <Ore key={i} kind={k} fresh={i === view.drawn.length - 1} />
            ))}
          </div>
          <div className="mt-2 flex gap-3 text-[11px] text-gold-200/60">
            in the bag:
            {Object.entries(view.left).map(([k, n]) => (
              <span key={k} className="flex items-center gap-1">
                <Ore kind={k} size={14} /> {n}
              </span>
            ))}
          </div>
        </div>

        {ordering && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <span className="text-sm text-gold-100/80">Your order</span>
            <Stepper value={amount} min={0} max={view.maxOrder} onChange={setAmount} />
            <FeltButton onClick={() => act({ type: "order", amount })}>Place order</FeltButton>
          </div>
        )}
        {digging && (
          <div className="mt-4 flex justify-center gap-3">
            <FeltButton onClick={() => act({ type: "dig" })}>Dig</FeltButton>
            <FeltButton tone="garnet" onClick={() => act({ type: "stop" })}>
              Stop and haul {view.haul}
            </FeltButton>
          </div>
        )}

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={ordering || digging} deadline={view.finished ? null : view.deadline} total={view.time} />

        {last && (
          <div className="mt-4 rounded-2xl bg-black/20 p-3 text-xs text-gold-100/85">
            <div className="font-semibold text-gold-100">
              Dig {last.session}, crew {last.crew + 1}:{" "}
              {last.collapsed ? "collapsed!" : `hauled ${last.haul} against ${last.need} ordered (${last.paid ? "covered" : "short"})`}
            </div>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {Object.entries(last.orders).map(([p, o]) => (
                <span key={p} className="rounded bg-black/25 px-1.5 py-0.5">
                  {name(Number(p))} ordered {o}
                </span>
              ))}
            </div>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {Object.entries(last.gains).map(([p, g]) => (
                <span key={p} className={`rounded px-1.5 py-0.5 ${g > 0 ? "bg-jade-500/20 text-jade-400" : "bg-garnet-500/20 text-garnet-300"}`}>
                  {name(Number(p))} {g > 0 ? `+${g}` : g}
                </span>
              ))}
            </div>
          </div>
        )}
      </Felt>

      <div className="flex flex-col gap-4 lg:w-72">
        <SideList title="Ore">
          <div className="space-y-2">
            {view.crews.map((c, i) => (
              <div key={i} className={`rounded-xl p-1.5 ${i === view.crew && !view.finished ? "bg-gold-100/50" : "bg-paper-100"}`}>
                <div className="px-1 text-[10px] font-bold uppercase tracking-[0.2em] text-ink-500">crew {i + 1}</div>
                {c.map((p) => (
                  <div key={p} className="flex items-center gap-2 px-1 py-0.5">
                    <Avatar name={view.seats[p].name} bot={view.seats[p].bot} size={20} />
                    <span className="flex-1 truncate text-sm font-semibold text-ink-800">{name(p)}</span>
                    {view.phase === "order" && view.ordered.includes(p) && !view.finished && !c.includes(seat ?? -1) && i !== view.crew && <span className="text-[10px] text-ink-400">ordered</span>}
                    <b className="w-8 text-right text-oxblood-800">{view.ore[p]}</b>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </SideList>
      </div>
    </div>
  );
}
