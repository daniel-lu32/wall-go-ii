"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { binLabel, Bowl, DISH } from "./Dish";

type Bin = { lo: number; hi: number; points: number };
type V = {
  phase: "order" | "table";
  round: number;
  rounds: number;
  dishes: string[];
  bins: Bin[];
  ordered: number[];
  calls: (number | null)[];
  ready: number[];
  points: number[];
  history: { round: number; orders: string[]; calls: (number | null)[]; gained: number[] }[];
  me: { order: string | null; fakeUsed: boolean; heard: Record<string, string> } | null;
  orderSecs: number;
  tableSecs: number;
};

export default function OrderUpView({ view, seat, act }: ViewProps<V>) {
  const n = view.points.length;
  const me = view.me;
  const [target, setTarget] = useState<number | null>(null);
  const [fake, setFake] = useState<string | null>(null);
  const name = (s: number) => (s === seat ? "You" : view.seats[s]?.name);
  const myCall = seat !== null ? view.calls[seat] : null;
  const ready = seat !== null && view.ready.includes(seat);
  const last = view.history[view.history.length - 1];
  useSoundOn(view.phase + view.round, "turn", !!me && !view.finished);
  useSoundOn(view.history.length, "flip");

  const status = (() => {
    if (view.finished) return "The kitchen has closed.";
    if (view.phase === "order") {
      if (!me) return "Everyone is ordering.";
      return me.order ? `You ordered ${me.order}. ${n - view.ordered.length} still choosing…` : "Order a dish.";
    }
    if (!me) return "The table is open.";
    if (myCall === null) return "Call how many ordered what you did.";
    return ready ? `Ready. Waiting for ${n - view.ready.length}…` : "Change your call, show your order, or ready up.";
  })();

  const others = view.seats.map((_, p) => p).filter((p) => p !== seat);

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>
            round {view.round} / {view.rounds}
          </span>
          <span>{view.phase === "order" ? "kitchen open" : "at the table"}</span>
        </div>

        {me && view.phase === "order" && !view.finished && (
          <div className="mt-4 flex justify-center gap-3">
            {view.dishes.map((d) => (
              <button
                key={d}
                onClick={() => act({ type: "order", dish: d })}
                className={`flex w-28 flex-col items-center gap-2 rounded-2xl p-3 transition ${me.order === d ? "-translate-y-1 bg-gold-300 text-ink-950 shadow-lg" : "bg-black/25 text-gold-100 hover:bg-black/35"}`}
              >
                <Bowl dish={d} size={64} />
                <span className="font-display text-sm font-bold capitalize">{d}</span>
              </button>
            ))}
          </div>
        )}

        {me && view.phase === "table" && !view.finished && (
          <div className="mt-4 space-y-4">
            <div className="flex items-center justify-center gap-3 text-gold-100">
              {me.order && <Bowl dish={me.order} size={44} />}
              <span className="font-display text-lg">
                You ordered <b className="capitalize">{me.order}</b>. How many did?
              </span>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {view.bins.map((b, i) => (
                <button
                  key={i}
                  onClick={() => act({ type: "call", bin: i })}
                  className={`flex min-w-20 flex-col items-center rounded-xl px-3 py-2 transition ${myCall === i ? "bg-gold-300 text-ink-950 shadow-lg" : "bg-paper-50 text-ink-800 hover:bg-paper-200"}`}
                >
                  <span className="font-display text-base font-bold">{binLabel(b, n)}</span>
                  <span className="text-[11px] font-semibold opacity-70">
                    {b.points} point{b.points === 1 ? "" : "s"}
                  </span>
                </button>
              ))}
            </div>
            <div className="flex justify-center">
              {ready ? (
                <FeltButton tone="ghost" className="h-9 px-4 text-sm" onClick={() => act({ type: "unready" })}>
                  Not ready
                </FeltButton>
              ) : (
                <FeltButton className="h-9 px-4 text-sm" disabled={myCall === null} onClick={() => act({ type: "ready" })}>
                  Ready
                </FeltButton>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-black/20 p-3 text-sm text-gold-100">
              <span>Show my order to</span>
              <select className="rounded-lg bg-paper-50 px-2 py-1 text-ink-900" value={target ?? ""} onChange={(e) => setTarget(e.target.value === "" ? null : Number(e.target.value))}>
                <option value="">someone…</option>
                {others.map((p) => (
                  <option key={p} value={p}>
                    {view.seats[p].name}
                  </option>
                ))}
              </select>
              {!me.fakeUsed && (
                <select className="rounded-lg bg-paper-50 px-2 py-1 text-ink-900" value={fake ?? ""} onChange={(e) => setFake(e.target.value || null)}>
                  <option value="">truthfully</option>
                  {view.dishes
                    .filter((d) => d !== me.order)
                    .map((d) => (
                      <option key={d} value={d}>
                        as {d} (fake, once)
                      </option>
                    ))}
                </select>
              )}
              <FeltButton
                tone={fake ? "garnet" : "gold"}
                className="h-8 px-3 text-xs"
                disabled={target === null}
                onClick={() => {
                  act(fake ? { type: "show", target, fake } : { type: "show", target });
                  setFake(null);
                }}
              >
                Show
              </FeltButton>
            </div>
            {Object.keys(me.heard).length > 0 && (
              <div className="flex flex-wrap justify-center gap-1.5 text-xs">
                {Object.entries(me.heard).map(([p, d]) => (
                  <span key={p} className="rounded-full bg-black/25 px-2 py-1 text-gold-100">
                    {name(Number(p))} showed you {DISH[d]} {d}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events.filter((e) => e.kind !== "show")} />
        </div>
        <Status
          className="mt-2"
          text={status}
          mine={!!me && !view.finished && (view.phase === "order" ? !me.order : !ready)}
          deadline={view.finished ? null : view.deadline}
          total={view.phase === "order" ? view.orderSecs : view.tableSecs}
        />

        {last && (
          <div className="mt-4 rounded-2xl bg-black/20 p-3">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
              <span>round {last.round} from the kitchen</span>
              <span className="flex gap-3 normal-case tracking-normal">
                {view.dishes.map((d) => (
                  <span key={d}>
                    {DISH[d]} {last.orders.filter((o) => o === d).length}
                  </span>
                ))}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {last.orders.map((d, p) => (
                <span key={p} className={`rounded-full px-2 py-1 text-xs ${last.gained[p] ? "bg-gold-300 font-semibold text-ink-950" : "bg-black/25 text-gold-100/80"}`}>
                  {name(p)} {DISH[d]} {last.calls[p] !== null ? binLabel(view.bins[last.calls[p]!], n) : "no call"}
                  {last.gained[p] ? ` +${last.gained[p]}` : ""}
                </span>
              ))}
            </div>
          </div>
        )}
      </Felt>

      <div className="flex flex-col gap-4 lg:w-80">
        <SideList title="The table">
          <ul className="space-y-1.5">
            {view.seats
              .map((s, p) => ({ s, p }))
              .sort((a, b) => view.points[b.p] - view.points[a.p])
              .map(({ s, p }) => {
                const c = view.calls[p];
                return (
                  <li key={p} className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ${p === seat ? "bg-gold-100/60" : "bg-paper-100"}`}>
                    <Avatar name={s.name} bot={s.bot} size={22} />
                    <span className="flex-1 truncate text-sm font-semibold text-ink-800">{name(p)}</span>
                    {view.phase === "order" ? (
                      <span className="text-xs text-ink-500">{view.ordered.includes(p) ? "ordered" : "…"}</span>
                    ) : (
                      <span className="rounded-full bg-paper-200 px-2 py-0.5 text-xs font-semibold text-ink-700">{c === null ? "…" : binLabel(view.bins[c], n)}</span>
                    )}
                    {view.ready.includes(p) && view.phase === "table" && <span className="text-xs text-jade-600">✓</span>}
                    <b className="w-6 text-right text-oxblood-800">{view.points[p]}</b>
                  </li>
                );
              })}
          </ul>
        </SideList>
      </div>
    </div>
  );
}
