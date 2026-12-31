"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { COLOUR, Spark } from "./Spark";

type Tip = { day: number; company: number; kind: "exact" | "direction" | "size"; move?: number; dir?: string; size?: number };
type V = {
  companies: string[];
  day: number;
  days: number;
  prices: number[];
  history: number[][];
  pool: number[];
  maxHold: number;
  ordered: number[];
  firstBuyer: number;
  last: { day: number; moves: number[]; mine: number[] | null } | null;
  me: { cash: number; hold: number[]; tips: Tip[]; order: number[] | null; worth: number } | null;
  worths: number[] | null;
  holds: number[][] | null;
  moves: number[][] | null;
  time: number;
};

function tipText(t: Tip, names: string[]) {
  const c = names[t.company];
  if (t.kind === "exact") return `${c} ${t.move! > 0 ? "+" : ""}${t.move}`;
  if (t.kind === "direction") return `${c} goes ${t.dir}`;
  return `${c} moves by ${t.size}`;
}

export default function StormTickerView({ view, seat, act }: ViewProps<V>) {
  const me = view.me;
  const k = view.companies.length;
  const [want, setWant] = useState<number[]>(me?.hold ?? Array(k).fill(0));
  useEffect(() => {
    if (me) setWant(me.order ?? me.hold);
  }, [view.day, me?.order?.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const name = (s: number) => (s === seat ? "You" : view.seats[s]?.name);
  const trading = !!me && !me.order && !view.finished;
  useSoundOn(view.day, "flip");
  useSoundOn(trading ? view.day : null, "turn", trading);

  const cashAfter = me ? me.cash + want.reduce((s, w, c) => s + (me.hold[c] - w) * view.prices[c], 0) : 0;
  const status = view.finished
    ? `Final prices: ${view.companies.map((c, i) => `${c} $${view.prices[i]}`).join(", ")}.`
    : !me
      ? `Day ${view.day} of ${view.days}.`
      : me.order
        ? `Order in. Waiting for ${view.seats.length - view.ordered.length}…`
        : `Day ${view.day} of ${view.days}: set your holdings.`;

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>
            day {Math.min(view.day, view.days)} of {view.days}
          </span>
          {me && (
            <span className="normal-case tracking-normal text-gold-100">
              cash <b>${me.cash}</b> · worth <b>${me.worth}</b>
            </span>
          )}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {view.companies.map((c, i) => {
            const mv = view.last?.moves[i];
            const delta = me ? want[i] - me.hold[i] : 0;
            return (
              <div key={c} className="rounded-2xl bg-black/25 p-2.5 ring-1 ring-white/5">
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-bold" style={{ color: COLOUR[i] }}>
                    {c}
                  </span>
                  {mv !== undefined && !view.finished && (
                    <span className={`text-xs font-bold ${mv > 0 ? "text-jade-400" : mv < 0 ? "text-garnet-300" : "text-gold-200/60"}`}>
                      {mv > 0 ? "▲" : mv < 0 ? "▼" : "•"} {Math.abs(mv)}
                    </span>
                  )}
                </div>
                <div className="font-display text-3xl font-bold text-gold-50">${view.prices[i]}</div>
                <Spark values={view.history.map((h) => h[i])} colour={COLOUR[i]} days={view.days} />
                <div className="mt-1 flex items-center justify-between text-[10px] text-gold-200/70">
                  <span>stock {view.pool[i]}</span>
                  {me && <span>yours {me.hold[i]}</span>}
                </div>
                {trading && (
                  <div className="mt-2 flex items-center justify-between rounded-lg bg-black/25 p-1">
                    <button onClick={() => setWant((w) => w.map((x, j) => (j === i ? Math.max(0, x - 1) : x)))} className="size-7 rounded-md bg-black/30 text-gold-100 hover:bg-black/50" aria-label={`Less ${c}`}>
                      −
                    </button>
                    <span className="text-center">
                      <b className="text-lg text-gold-50">{want[i]}</b>
                      {delta !== 0 && <span className={`ml-1 text-[10px] ${delta > 0 ? "text-jade-400" : "text-garnet-300"}`}>{delta > 0 ? `+${delta}` : delta}</span>}
                    </span>
                    <button onClick={() => setWant((w) => w.map((x, j) => (j === i ? Math.min(view.maxHold, x + 1) : x)))} className="size-7 rounded-md bg-black/30 text-gold-100 hover:bg-black/50" aria-label={`More ${c}`}>
                      +
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {trading && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
            <span className={`text-sm font-semibold ${cashAfter >= 0 ? "text-gold-100" : "text-garnet-300"}`}>cash after: ${cashAfter}</span>
            <FeltButton className="h-9 px-4 text-sm" disabled={cashAfter < 0} onClick={() => act({ type: "order", hold: want })}>
              Place order
            </FeltButton>
          </div>
        )}
        {me?.order && !view.finished && (
          <div className="mt-3 flex justify-center">
            <FeltButton tone="ghost" className="h-9 px-3 text-sm" onClick={() => act({ type: "unorder" })}>
              Change order
            </FeltButton>
          </div>
        )}

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={trading} deadline={view.finished ? null : view.deadline} total={view.time} />
      </Felt>

      <div className="flex flex-col gap-4 lg:w-80">
        {me && (
          <SideList title="Your tips">
            <ul className="space-y-1 text-sm">
              {me.tips.map((t, i) => (
                <li key={i} className={`flex items-center justify-between rounded-lg px-2 py-1 ${t.day === view.day && !view.finished ? "bg-gold-100/70 font-semibold" : t.day < view.day ? "bg-paper-100 text-ink-400" : "bg-paper-100 text-ink-700"}`}>
                  <span>day {t.day}</span>
                  <span style={{ color: t.day >= view.day ? COLOUR[t.company] : undefined }}>{tipText(t, view.companies)}</span>
                </li>
              ))}
            </ul>
          </SideList>
        )}
        <SideList title={view.finished ? "Fortunes" : "Traders"}>
          <ul className="space-y-1.5">
            {view.seats
              .map((s, p) => ({ s, p }))
              .sort((a, b) => (view.worths ? view.worths[b.p] - view.worths[a.p] : 0))
              .map(({ s, p }) => (
                <li key={p} className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ${p === seat ? "bg-gold-100/60" : "bg-paper-100"}`}>
                  <Avatar name={s.name} bot={s.bot} size={22} />
                  <span className="flex-1 truncate text-sm font-semibold text-ink-800">{name(p)}</span>
                  {view.holds ? (
                    <>
                      <span className="text-[11px] text-ink-500">{view.holds[p].join("·")}</span>
                      <b className="w-10 text-right text-oxblood-800">${view.worths![p]}</b>
                    </>
                  ) : (
                    <span className="text-xs text-ink-400">{view.ordered.includes(p) ? "ordered" : p === view.firstBuyer ? "buys first" : "…"}</span>
                  )}
                </li>
              ))}
          </ul>
        </SideList>
        {view.moves && (
          <SideList title="Every move">
            <table className="w-full text-center text-xs text-ink-700">
              <thead>
                <tr>
                  <th className="text-left">day</th>
                  {view.companies.map((c, i) => (
                    <th key={c} style={{ color: COLOUR[i] }}>
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {view.moves.map((row, d) => (
                  <tr key={d}>
                    <td className="text-left">{d + 1}</td>
                    {row.map((m, i) => (
                      <td key={i} className={m > 0 ? "text-jade-600" : m < 0 ? "text-garnet-600" : ""}>
                        {m > 0 ? `+${m}` : m}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </SideList>
        )}
      </div>
    </div>
  );
}
