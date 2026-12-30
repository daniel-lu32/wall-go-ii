"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { Block } from "./Block";

type Offer = { provider: number; amount: number; status: "open" | "accepted" | "declined" };
type V = {
  round: number;
  rounds: number;
  order: number[];
  turn: number;
  broker: number | null;
  combo: string[];
  budget: number;
  rate: number;
  offers: Record<string, Offer>;
  blocks: string[][];
  points: number[];
  partners: number[];
  history: { round: number; broker: number; combo: string[]; budget: number; paid: { colour: string; provider: number; amount: number }[]; kept: number; done: boolean }[];
  teams: number[][] | null;
  time: number;
};

function OfferRow({ colour, view, names, seat, act }: { colour: string; view: V; names: string[]; seat: number; act: (a: Record<string, unknown>) => void }) {
  const holders = view.blocks.map((b, p) => (p !== seat && b.includes(colour) ? p : -1)).filter((p) => p >= 0);
  const cur = view.offers[colour];
  const [provider, setProvider] = useState<number | null>(cur?.provider ?? holders[0] ?? null);
  const [amount, setAmount] = useState(cur?.amount ?? Math.max(1, Math.floor(view.budget / view.combo.length) - 1));
  const others = Object.entries(view.offers)
    .filter(([c, o]) => c !== colour && o.status !== "declined")
    .reduce((s, [, o]) => s + o.amount, 0);
  const room = view.budget - others;
  if (cur?.status === "accepted") return null;
  if (!holders.length) return <div className="text-xs text-garnet-300">Nobody else holds {colour}. You'll have to walk away.</div>;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-black/20 px-2 py-1.5 text-xs text-gold-100">
      <Block c={colour} size={18} />
      <select className="rounded-lg bg-black/30 px-2 py-1 text-xs text-gold-50" value={provider ?? ""} onChange={(e) => setProvider(Number(e.target.value))}>
        {holders.map((p) => (
          <option key={p} value={p}>
            {names[p]}
            {view.partners.includes(p) ? " (partner)" : ""}
          </option>
        ))}
      </select>
      <button className="size-6 rounded bg-black/30 disabled:opacity-30" disabled={amount <= 0} onClick={() => setAmount(amount - 1)}>
        −
      </button>
      <b className="w-6 text-center text-sm">{amount}</b>
      <button className="size-6 rounded bg-black/30 disabled:opacity-30" disabled={amount >= room} onClick={() => setAmount(amount + 1)}>
        +
      </button>
      <FeltButton className="h-7 px-3 text-[11px]" disabled={provider === null || amount > room} onClick={() => act({ type: "offer", colour, provider, amount })}>
        {cur ? "Re-offer" : "Offer"}
      </FeltButton>
    </div>
  );
}

export default function ColorBrokersView({ view, seat, act }: ViewProps<V>) {
  const name = (i: number) => (i === seat ? "You" : view.seats[i]?.name);
  const broker = view.broker;
  const amBroker = broker !== null && broker === seat;
  const asks = Object.entries(view.offers).filter(([, o]) => o.provider === seat && o.status === "open");
  const missing = broker !== null ? view.combo.filter((c) => !view.blocks[broker].includes(c)) : [];
  const committed = Object.values(view.offers)
    .filter((o) => o.status !== "declined")
    .reduce((s, o) => s + o.amount, 0);
  useSoundOn(`${view.round}.${view.turn}`, "turn", amBroker);
  useSoundOn(asks.map(([c]) => c).join(), "join", asks.length > 0);
  useSoundOn(view.history.length, "chip");

  const status = (() => {
    if (view.finished) return "Pairs revealed.";
    if (amBroker) return `You're the broker: buy ${missing.join(", ")} within ${view.budget}.`;
    if (asks.length) return `${name(broker!)} wants your ${asks.map(([c]) => c).join(" and ")}.`;
    return `${name(broker!)} is brokering.`;
  })();

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>
            round {view.round} / {view.rounds} · turn {Math.max(0, view.turn) + 1} / {view.order.length}
          </span>
          <span>{view.rate === 10 ? "final round · 10 per colour" : "5 per colour"}</span>
        </div>

        {broker !== null && !view.finished && (
          <div className="mt-4 rounded-2xl bg-oxblood-950/40 p-4">
            <div className="flex flex-wrap items-center gap-3">
              <Avatar name={view.seats[broker].name} bot={view.seats[broker].bot} size={36} />
              <div>
                <div className="font-display text-lg font-bold text-gold-50">{name(broker)} {amBroker ? "are" : "is"} brokering</div>
                <div className="text-xs text-gold-200/70">
                  budget <b className="text-gold-100">{view.budget}</b> · committed {committed} · keeps {view.budget - committed} if it all goes through
                </div>
              </div>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {view.combo.map((c) => {
                const held = view.blocks[broker].includes(c);
                const o = view.offers[c];
                return (
                  <div key={c} className={`flex items-center gap-2 rounded-xl px-2.5 py-2 ${held || o?.status === "accepted" ? "bg-jade-500/20" : "bg-black/20"}`}>
                    <Block c={c} size={28} />
                    <span className="text-sm capitalize text-gold-50">{c}</span>
                    <span className="ml-auto text-xs text-gold-200/80">
                      {held ? "held" : o ? `${name(o.provider)} · ${o.amount} · ${o.status}` : "needed"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events.filter((e) => e.kind !== "ask" && e.kind !== "partner")} />
        </div>
        <Status className="mt-2" text={status} mine={amBroker || asks.length > 0} deadline={view.finished ? null : view.deadline} total={view.time} />

        {asks.map(([c, o]) => (
          <div key={c} className="mt-3 flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-gold-300/15 p-3 ring-1 ring-gold-300/70">
            <Block c={c} size={22} />
            <span className="text-sm text-gold-50">
              {name(broker!)} offers <b>{o.amount}</b> for your {c}
              {view.partners.includes(broker!) ? " (your partner)" : ""}
            </span>
            <FeltButton className="h-8 px-3 text-xs" onClick={() => act({ type: "respond", colour: c, accept: true })}>
              Accept
            </FeltButton>
            <FeltButton tone="ghost" className="h-8 px-3 text-xs" onClick={() => act({ type: "respond", colour: c, accept: false })}>
              Decline
            </FeltButton>
          </div>
        ))}

        {amBroker && seat !== null && (
          <div className="mt-3 space-y-2">
            {missing.map((c) => (
              <OfferRow key={`${c}.${view.turn}.${view.round}`} colour={c} view={view} names={view.seats.map((s) => s.name)} seat={seat} act={act} />
            ))}
            <div className="text-right">
              <FeltButton tone="ghost" className="h-8 px-3 text-xs" onClick={() => act({ type: "fallback" })}>
                Walk away with {view.rate}
              </FeltButton>
            </div>
          </div>
        )}

        <div className="mt-4 grid gap-1.5 sm:grid-cols-2">
          {view.seats.map((s, p) => (
            <div key={p} className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 ${p === broker ? "bg-gold-300/20 ring-1 ring-gold-300/60" : "bg-black/20"}`}>
              <Avatar name={s.name} bot={s.bot} size={22} />
              <span className="flex-1 truncate text-sm text-gold-50">
                {name(p)}
                {view.partners.includes(p) && <span className="ml-1 text-[10px] uppercase tracking-wider text-gold-300">partner</span>}
              </span>
              {view.blocks[p].map((c) => (
                <Block key={c} c={c} size={18} ring={broker !== null && p !== broker && missing.includes(c)} />
              ))}
              <b className="w-8 text-right text-sm text-gold-100">{view.points[p]}</b>
            </div>
          ))}
        </div>

        {view.teams && (
          <div className="mt-4 space-y-1.5">
            {view.teams
              .map((t) => ({ t, avg: t.reduce((s, p) => s + view.points[p], 0) / t.length }))
              .sort((a, b) => b.avg - a.avg)
              .map(({ t, avg }, k) => (
                <div key={k} className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm ${k === 0 ? "bg-gold-300/25 ring-1 ring-gold-300" : "bg-black/20"} text-gold-50`}>
                  <span>{t.map(name).join(" & ")}</span>
                  <b>{Number.isInteger(avg) ? avg * t.length : `${(avg * t.length).toFixed(0)} (avg ${avg.toFixed(1)})`}</b>
                </div>
              ))}
          </div>
        )}
      </Felt>

      <SideList title="Deals" className="lg:w-80">
        {!view.history.length && <p className="text-sm text-ink-500">No turns finished yet.</p>}
        <ul className="space-y-1.5 text-sm text-ink-700">
          {[...view.history].reverse().map((h, k) => (
            <li key={k} className="rounded-xl bg-paper-100 px-2 py-1.5">
              <div className="flex items-center gap-1">
                <span className="mr-1 text-xs text-ink-400">R{h.round}</span>
                <b className="mr-1">{name(h.broker)}</b>
                {h.combo.map((c) => (
                  <Block key={c} c={c} size={12} />
                ))}
                <span className="ml-auto text-xs">{h.done ? `kept ${h.kept}` : `walked (+${h.kept})`}</span>
              </div>
              {h.paid.length > 0 && <div className="text-xs text-ink-500">{h.paid.map((x) => `${name(x.provider)} ${x.amount}`).join(", ")}</div>}
            </li>
          ))}
        </ul>
      </SideList>
    </div>
  );
}
