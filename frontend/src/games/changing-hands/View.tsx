"use client";

import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { IdCard, KIND } from "./IdCard";

type Offer = { id: number; from: number; kind: "official" | "quiet" };
type V = {
  deck: Record<string, number>;
  endsAt: number;
  minutes: number;
  officials: number[][];
  counts: number[];
  me: {
    card: string | null;
    points: number;
    traded: number[];
    incoming: Offer[];
    outgoing: { id: number; to: number; kind: "official" | "quiet" } | null;
    log: { with: number; kind: "official" | "quiet"; got: string | null; gain: number }[];
  } | null;
  cards: string[] | null;
  points: number[] | null;
  trades: { a: number; b: number; kind: string; cards: string[]; gain: number[] }[] | null;
  holder: number | null;
  passer: number | null;
};

export default function ChangingHandsView({ view, seat, act }: ViewProps<V>) {
  const me = view.me;
  const name = (s: number) => (s === seat ? "You" : view.seats[s]?.name);
  useSoundOn(me?.incoming.length ?? 0, "turn", (me?.incoming.length ?? 0) > 0);
  useSoundOn(me?.log.length ?? 0, "chip");

  const status = view.finished
    ? view.holder === seat
      ? "Caught holding the Convict!"
      : `${view.seats[view.holder!].name} was caught with the Convict.`
    : me?.outgoing
      ? `Waiting for ${view.seats[me.outgoing.to].name} to answer…`
      : "Make offers. Time is running.";

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
          {me && (
            <div className="flex flex-col items-center gap-2">
              <IdCard kind={view.finished ? view.cards![seat!] : me.card} />
              <span className="text-xs text-gold-100/80">
                {me.card === null && !view.finished ? "Swapped quietly: no lamp." : "Your card"} · <b className="text-gold-200">{view.finished ? view.points![seat!] : me.points}</b> pts
              </span>
            </div>
          )}
          <div className="min-w-0 flex-1 space-y-3">
            {me && me.incoming.length > 0 && !view.finished && (
              <div className="space-y-2">
                {me.incoming.map((o) => (
                  <div key={o.id} className="flex animate-rise items-center gap-2 rounded-2xl bg-gold-300/15 px-3 py-2 ring-1 ring-gold-300/40">
                    <Avatar name={view.seats[o.from].name} bot={view.seats[o.from].bot} size={24} />
                    <span className="flex-1 text-sm text-gold-100">
                      <b>{view.seats[o.from].name}</b> offers {o.kind === "official" ? "an official trade" : "a quiet swap"}
                    </span>
                    <FeltButton className="h-8 px-3 text-xs" onClick={() => act({ type: "respond", offer: o.id, accept: true })}>
                      Accept
                    </FeltButton>
                    <FeltButton tone="ghost" className="h-8 px-3 text-xs" onClick={() => act({ type: "respond", offer: o.id, accept: false })}>
                      Decline
                    </FeltButton>
                  </div>
                ))}
              </div>
            )}
            {me?.outgoing && !view.finished && (
              <div className="flex items-center gap-2 rounded-2xl bg-black/25 px-3 py-2 text-sm text-gold-100">
                <span className="flex-1">
                  You offered {view.seats[me.outgoing.to].name} {me.outgoing.kind === "official" ? "an official trade" : "a quiet swap"}.
                </span>
                <FeltButton tone="ghost" className="h-8 px-3 text-xs" onClick={() => act({ type: "cancel", offer: me.outgoing!.id })}>
                  Withdraw
                </FeltButton>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {view.seats.map((s, p) => {
                if (p === seat) return null;
                const done = me?.traded.includes(p);
                const card = view.cards?.[p];
                return (
                  <div key={p} className={`rounded-2xl bg-black/20 p-2 ring-1 ${view.holder === p ? "ring-garnet-400" : "ring-white/5"}`}>
                    <div className="flex items-center gap-1.5">
                      <Avatar name={s.name} bot={s.bot} size={22} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-gold-100">{s.name}</div>
                        <div className="text-[10px] text-gold-200/60">
                          {view.counts[p]} official trade{view.counts[p] === 1 ? "" : "s"}
                        </div>
                      </div>
                      {card && <IdCard kind={card} size="sm" />}
                    </div>
                    {view.finished ? (
                      <div className="mt-1 text-xs text-gold-100/80">
                        {view.points![p]} pts{view.passer === p ? " (incl. +3)" : ""}
                        {view.holder === p ? " · caught" : ""}
                      </div>
                    ) : (
                      me && (
                        <div className="mt-2 flex gap-1.5">
                          <button
                            disabled={done || !!me.outgoing}
                            onClick={() => act({ type: "offer", target: p, kind: "official" })}
                            className="h-7 flex-1 whitespace-nowrap rounded-lg bg-gold-300 text-xs font-bold text-ink-950 transition hover:brightness-110 disabled:opacity-35"
                          >
                            {done ? "✓ Traded" : "Official"}
                          </button>
                          <button
                            disabled={!!me.outgoing}
                            onClick={() => act({ type: "offer", target: p, kind: "quiet" })}
                            className="h-7 flex-1 whitespace-nowrap rounded-lg bg-black/30 text-xs font-semibold text-gold-100 ring-1 ring-gold-300/30 transition hover:bg-black/40 disabled:opacity-35"
                          >
                            Quiet
                          </button>
                        </div>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <div className="mt-3 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={(me?.incoming.length ?? 0) > 0} deadline={view.finished ? null : view.endsAt} total={view.minutes * 60} />
      </Felt>

      <div className="flex flex-col gap-4 lg:w-72">
        <SideList title="In play">
          <div className="flex justify-around">
            {Object.entries(view.deck).map(([k, n]) => (
              <div key={k} className="flex flex-col items-center gap-1 text-xs text-ink-700">
                <IdCard kind={k} size="sm" />
                <span>
                  {n} {KIND[k].label}
                  {n > 1 ? "s" : ""}
                </span>
              </div>
            ))}
          </div>
        </SideList>
        {me && me.log.length > 0 && (
          <SideList title="Your trades">
            <ul className="space-y-1 text-xs text-ink-700">
              {[...me.log].reverse().map((t, i) => (
                <li key={i} className="flex items-center justify-between rounded-lg bg-paper-100 px-2 py-1">
                  <span>
                    {t.kind === "official" ? "Official" : "Quiet"} with <b>{name(t.with)}</b>
                  </span>
                  <span className="font-semibold">{t.got ? `got ${KIND[t.got].label}` : "got ?"}{t.gain ? ` · +${t.gain}` : ""}</span>
                </li>
              ))}
            </ul>
          </SideList>
        )}
        {view.trades && (
          <SideList title="Every trade">
            <ul className="max-h-72 space-y-1 overflow-y-auto text-xs text-ink-700">
              {view.trades.map((t, i) => (
                <li key={i} className="rounded-lg bg-paper-100 px-2 py-1">
                  {name(t.a)} {KIND[t.cards[0]].icon} ⇄ {KIND[t.cards[1]].icon} {name(t.b)} <span className="text-ink-400">({t.kind})</span>
                  {t.gain.some(Boolean) && <span className="font-semibold"> +{t.gain.join("/+")}</span>}
                </li>
              ))}
            </ul>
          </SideList>
        )}
      </div>
    </div>
  );
}
