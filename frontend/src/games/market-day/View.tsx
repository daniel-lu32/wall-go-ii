"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { Crate, dollars } from "./Fruit";

type Sale = { kind: string; sellers: number[]; prices: Record<string, number | null>; winners: number[]; hiddenWin: boolean; pot: number; secret: number[] };
type V = {
  round: number;
  rounds: number;
  kinds: string[];
  stalls: string[][];
  locked: number[];
  history: { round: number; sales: Sale[]; earned: number | null }[];
  me: { prices: Record<string, number>; money: number; secret: string | null; secretUsed: boolean; swapUsed: boolean; locked: boolean } | null;
  money: number[] | null;
  time: number;
};

export default function MarketDayView({ view, seat, act }: ViewProps<V>) {
  const me = view.me;
  const [swapOld, setSwapOld] = useState<string | null>(null);
  const name = (s: number) => (s === seat ? "You" : view.seats[s]?.name);
  const sellers = (k: string) => view.stalls.map((s, p) => (s.includes(k) ? p : -1)).filter((p) => p >= 0);
  const last = view.history[view.history.length - 1];
  const canAct = !!me && !view.finished && !me.locked;
  useSoundOn(view.history.length, "chip");
  useSoundOn(view.round, "turn", !!me && !view.finished);

  const status = (() => {
    if (view.finished) return "The market has closed.";
    if (!me) return `Round ${view.round}: stalls are pricing.`;
    if (me.locked) return `Locked in. Waiting for ${view.seats.length - view.locked.length} more stall${view.seats.length - view.locked.length === 1 ? "" : "s"}…`;
    return "Set your prices, then lock in.";
  })();

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>
            round {Math.min(view.round, view.rounds)} / {view.rounds}
          </span>
          {me && <span className="font-display text-lg normal-case tracking-normal text-gold-100">{dollars(me.money)}</span>}
        </div>

        {me && (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {view.stalls[seat!].map((k) => {
              const price = me.prices[k];
              const secret = me.secret === k;
              return (
                <div key={k} className={`rounded-2xl bg-paper-50 p-3 text-ink-900 shadow-inner ring-1 ${secret ? "ring-2 ring-garnet-500" : "ring-black/10"}`}>
                  <div className="flex items-center gap-3">
                    <Crate kind={k} size={44} />
                    <div className="min-w-0 flex-1">
                      <div className="font-display text-lg font-bold capitalize">{k}</div>
                      <div className="text-xs text-ink-500">{sellers(k).length} stalls sell these</div>
                    </div>
                    {secret && <span className="rounded-full bg-garnet-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-paper-50">secret</span>}
                  </div>
                  <div className="mt-3 flex gap-1.5">
                    {[1, 2, 3, 4, 5].map((v) => (
                      <button
                        key={v}
                        disabled={!canAct}
                        onClick={() => act({ type: "price", fruit: k, price: v })}
                        className={`h-9 flex-1 rounded-lg text-sm font-bold transition ${price === v ? "bg-oxblood-800 text-gold-100 shadow" : "bg-paper-200 text-ink-700 hover:bg-paper-300"} disabled:opacity-60`}
                      >
                        ${v}
                      </button>
                    ))}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="text-ink-500">{price ? `selling at $${price}` : "not priced yet ($5 if you lock)"}</span>
                    {(!me.secretUsed || secret) && canAct && (
                      <button className="font-semibold text-garnet-700 hover:underline" onClick={() => act({ type: "secret", fruit: secret ? null : k })}>
                        {secret ? "undo secret" : "keep secret (once)"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {me && canAct && !me.swapUsed && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm text-gold-100">
            {swapOld === null ? (
              <button className="text-gold-200/80 underline-offset-2 hover:underline" onClick={() => setSwapOld(view.stalls[seat!][0])}>
                Swap a fruit (once per game)…
              </button>
            ) : (
              <>
                <span>Stop selling</span>
                <select className="rounded-lg bg-paper-50 px-2 py-1 text-ink-900" value={swapOld} onChange={(e) => setSwapOld(e.target.value)}>
                  {view.stalls[seat!].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
                <span>and sell</span>
                {view.kinds
                  .filter((k) => !view.stalls[seat!].includes(k))
                  .map((k) => (
                    <button key={k} className="rounded-xl bg-black/25 px-2 py-1 hover:bg-black/40" onClick={() => (act({ type: "swap", old: swapOld, new: k }), setSwapOld(null))} title={`${k} (${sellers(k).length} stalls)`}>
                      <Crate kind={k} size={26} /> <span className="text-xs">{sellers(k).length}</span>
                    </button>
                  ))}
                <button className="text-xs text-gold-200/60" onClick={() => setSwapOld(null)}>
                  cancel
                </button>
              </>
            )}
          </div>
        )}

        {me && !view.finished && (
          <div className="mt-4 flex justify-center">
            {me.locked ? (
              <FeltButton tone="ghost" onClick={() => act({ type: "unlock" })}>
                Unlock
              </FeltButton>
            ) : (
              <FeltButton onClick={() => act({ type: "lock" })}>Lock in my prices</FeltButton>
            )}
          </div>
        )}

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={canAct} deadline={view.finished ? null : view.deadline} total={view.time} />

        {last && (
          <div className="mt-4 rounded-2xl bg-black/20 p-3">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
              <span>round {last.round} sales</span>
              {last.earned !== null && <span className="normal-case tracking-normal text-gold-100">you earned {dollars(last.earned)}</span>}
            </div>
            <div className="mt-2 space-y-1.5">
              {last.sales.map((s) => (
                <div key={s.kind} className="flex flex-wrap items-center gap-2 rounded-xl bg-black/15 px-2 py-1.5">
                  <Crate kind={s.kind} size={26} />
                  <div className="flex flex-1 flex-wrap gap-1">
                    {s.sellers.map((p) => {
                      const price = s.prices[String(p)];
                      const won = s.winners.includes(p);
                      return (
                        <span key={p} className={`rounded-full px-2 py-0.5 text-xs ${won ? "bg-gold-300 font-bold text-ink-950" : "bg-black/25 text-gold-100/80"}`}>
                          {name(p)} {price === null ? "?" : `$${price}`}
                          {s.secret.includes(p) ? " 🤫" : ""}
                        </span>
                      );
                    })}
                  </div>
                  <span className="text-xs text-gold-200/70">{s.hiddenWin ? "a hidden stall sold" : `pot ${dollars(s.pot)}`}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Felt>

      <div className="flex flex-col gap-4 lg:w-80">
        <SideList title="Who sells what">
          <ul className="space-y-2">
            {view.kinds.map((k) => (
              <li key={k} className="flex items-center gap-2">
                <Crate kind={k} size={30} />
                <div className="flex flex-1 flex-wrap gap-1">
                  {sellers(k).map((p) => (
                    <span key={p} className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-xs ${p === seat ? "bg-gold-200 font-semibold text-ink-900" : "bg-paper-100 text-ink-700"}`}>
                      <Avatar name={view.seats[p].name} bot={view.seats[p].bot} size={14} />
                      {name(p)}
                      {view.locked.includes(p) && !view.finished ? " ✓" : ""}
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </SideList>
        {view.money && (
          <SideList title="Takings">
            <ol className="space-y-1 text-sm">
              {view.money
                .map((m, p) => ({ m, p }))
                .sort((a, b) => b.m - a.m)
                .map(({ m, p }, i) => (
                  <li key={p} className="flex items-center gap-2 text-ink-800">
                    <span className="w-4 text-ink-400">{i + 1}</span>
                    <span className="flex-1 truncate">{name(p)}</span>
                    <b>{dollars(m)}</b>
                  </li>
                ))}
            </ol>
          </SideList>
        )}
      </div>
    </div>
  );
}
