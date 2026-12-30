"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { PrismCard, isPrism, type PCard } from "./Card";

type Trader = { id: number | string; name: string; cards: PCard[] | null; tradedWith: number[] };
type V = {
  phase: "back" | "reveal" | "trade" | "done";
  stage: number;
  hands: (PCard | null)[][];
  revealed: boolean[][];
  traders: Trader[];
  picked: number[];
  active: number | null;
  offer: { duelist: number; trader: number | string; card: PCard | null } | null;
  mustTrade: boolean;
  backing: Record<string, number>;
  winner: number | null;
  keys: number[][] | null;
};

export default function PrismView({ view, seat, room, act }: ViewProps<V>) {
  const turnSecs = Number(room.opts.turn ?? 0);
  const duelist = seat === 0 || seat === 1;
  const [slot, setSlot] = useState<number | null>(null);
  const [trader, setTrader] = useState<number | string | null>(null);
  useEffect(() => {
    setSlot(null);
    setTrader(null);
  }, [view.phase, view.stage, view.offer?.trader, view.traders.map((t) => t.tradedWith.join()).join()]);

  const myTrader = view.traders.find((t) => t.id === seat);
  const waitingBack = view.phase === "back" && !!myTrader && view.backing[String(seat)] === undefined;
  const waitingReveal = view.phase === "reveal" && duelist && !view.picked.includes(seat!);
  const waitingTrade = view.phase === "trade" && duelist && view.active === seat && !view.offer;
  const waitingGive = view.phase === "trade" && !!view.offer && view.offer.trader === seat;
  const mine = waitingBack || waitingReveal || waitingTrade || waitingGive;
  useSoundOn(mine ? `${view.phase}${view.stage}${view.offer?.trader ?? ""}` : null, "turn", mine);
  useSoundOn(view.stage, "flip");

  const name = (i: number) => (i === seat ? "You" : view.seats[i]?.name);
  const status = (() => {
    if (view.finished) {
      if (view.winner === null) return "Dead even: a draw.";
      return view.winner === seat ? "Your prism wins!" : `${name(view.winner)} wins.`;
    }
    if (view.phase === "back") return waitingBack ? "Choose the duelist you'll back." : "Traders are choosing sides…";
    if (view.phase === "reveal") return waitingReveal ? "Pick a face-down card to reveal." : duelist ? "Waiting for your rival to reveal…" : "Duelists are revealing…";
    if (view.offer) return waitingGive ? `${name(view.offer.duelist)} offers you a card. Choose one of yours to give back.` : `Waiting for ${view.traders.find((t) => t.id === view.offer!.trader)?.name}…`;
    if (waitingTrade) return view.mustTrade ? "Last chance: you must trade with every trader you haven't yet." : "Trade a face-down card, or stop trading for now.";
    return `${name(view.active ?? 0)} is trading…`;
  })();

  const hand = (d: number) => (
    <div className={`rounded-2xl p-3 ${view.active === d && view.phase === "trade" ? "bg-gold-300/10 ring-1 ring-gold-300/60" : "bg-oxblood-950/35"}`}>
      <div className="mb-2 flex items-center gap-2 text-sm">
        <Avatar name={view.seats[d].name} bot={view.seats[d].bot} size={26} />
        <span className="font-semibold text-gold-50">{name(d)}</span>
        <span className="text-[11px] uppercase tracking-widest text-gold-200/70">duelist</span>
        {(view.finished || d === seat) && view.hands[d].every(Boolean) && (
          <span className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold ${isPrism(view.hands[d]) ? "bg-jade-500 text-white" : "bg-black/30 text-gold-200/70"}`}>
            {isPrism(view.hands[d]) ? `prism · ${view.hands[d].reduce((a, c) => a + (c ? c[1] : 0), 0)}` : "no prism yet"}
          </span>
        )}
      </div>
      <div className="flex gap-2">
        {view.hands[d].map((c, k) => {
          const up = view.revealed[d][k];
          const selectable = d === seat && !up && (waitingReveal || waitingTrade);
          return (
            <PrismCard
              key={k}
              card={c}
              size="lg"
              faceUp={up}
              selected={selectable && slot === k}
              onClick={selectable ? () => setSlot(k) : undefined}
            />
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>{view.stage} of 4 revealed</span>
          {myTrader && view.backing[String(seat)] !== undefined && <span>you back {view.seats[view.backing[String(seat)]]?.name}</span>}
        </div>

        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {seat === 1 ? [1, 0].map((d) => <div key={d}>{hand(d)}</div>) : [0, 1].map((d) => <div key={d}>{hand(d)}</div>)}
        </div>

        <h4 className="mb-2 mt-5 text-[11px] uppercase tracking-[0.25em] text-gold-200/70">Traders</h4>
        <div className="flex flex-wrap gap-2">
          {view.traders.map((t) => {
            const usedByMe = duelist && t.tradedWith.includes(seat!);
            const pickable = waitingTrade && !usedByMe;
            return (
              <button
                key={String(t.id)}
                disabled={!pickable}
                onClick={() => setTrader(t.id)}
                className={`rounded-xl px-3 py-2 text-left text-xs transition ${
                  trader === t.id ? "bg-gold-300 text-ink-950" : pickable ? "bg-oxblood-900/70 text-gold-50 ring-1 ring-gold-300/50 hover:bg-oxblood-800" : "bg-black/20 text-gold-200/70"
                } ${view.offer?.trader === t.id ? "ring-2 ring-gold-300 animate-pulse-ring" : ""}`}
              >
                <div className="font-semibold">{t.id === seat ? "You" : t.name}</div>
                <div className="mt-0.5 opacity-80">
                  traded: {t.tradedWith.length ? t.tradedWith.map((d) => view.seats[d]?.name.split(" ")[0]).join(", ") : "nobody"}
                </div>
                {t.cards && (
                  <div className="mt-1.5 flex gap-1">
                    {t.cards.map((c, k) => (
                      <PrismCard key={k} card={c} size="sm" />
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-4 min-h-7">
          <LastEvent events={view.events.filter((e) => e.kind !== "swap")} />
        </div>
        <Status className="mt-2" text={status} mine={mine} deadline={view.deadline} total={turnSecs} />

        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          {waitingBack &&
            [0, 1].map((d) => (
              <FeltButton key={d} onClick={() => act({ type: "back", duelist: d })}>
                Back {view.seats[d].name}
              </FeltButton>
            ))}
          {waitingReveal && (
            <FeltButton disabled={slot === null} onClick={() => act({ type: "reveal", slot })}>
              Reveal this card
            </FeltButton>
          )}
          {waitingTrade && (
            <>
              <FeltButton disabled={slot === null || trader === null} onClick={() => act({ type: "offer", slot, trader })}>
                {slot === null ? "Pick a face-down card" : trader === null ? "Pick a trader" : "Offer the card"}
              </FeltButton>
              <FeltButton tone="ghost" disabled={view.mustTrade} onClick={() => act({ type: "done" })}>
                Stop trading
              </FeltButton>
            </>
          )}
          {waitingGive && myTrader?.cards && (
            <div className="flex flex-col items-center gap-2">
              {view.offer?.card && (
                <div className="flex items-center gap-2 text-sm text-gold-100">
                  You receive <PrismCard card={view.offer.card} size="sm" />. Give back:
                </div>
              )}
              <div className="flex gap-2">
                {myTrader.cards.map((c, k) => (
                  <PrismCard key={k} card={c} size="md" onClick={() => act({ type: "give", slot: k })} />
                ))}
              </div>
            </div>
          )}
        </div>
      </Felt>

      <SideList title="Your trades" className="lg:w-72">
        <ul className="space-y-1.5 text-sm">
          {view.events
            .filter((e) => e.kind === "swap")
            .map((e) => (
              <li key={e.id} className="rounded-xl bg-paper-100 px-2 py-1.5 text-ink-700">
                {e.text}
              </li>
            ))}
        </ul>
        {!view.events.some((e) => e.kind === "swap") && <p className="text-sm text-ink-500">What you give and get appears here, for your eyes only.</p>}
      </SideList>
    </div>
  );
}
