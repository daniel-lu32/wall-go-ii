"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, SideList, Status, Stepper, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { TwoFaceCard } from "./Card";

type Legal = { check: boolean; call: boolean; fold: boolean; raise_min: number; raise_max: number; owe: number };
type Hand = { hand: number; cards: number[][]; sides: string[]; bets: number[]; winner: number | null; folded: number | null; pot: number; bonus: number };
type V = {
  phase: "side" | "bet";
  hand: number;
  handLimit: number;
  chips: number[];
  bets: number[];
  pot: number;
  cards: ((number | null)[] | null)[];
  sides: (string | null)[];
  toAct: number | null;
  legal: Legal | null;
  history: Hand[];
  deckLeft: number;
  seen: number[][];
  bonus: number;
};

const SAY: Record<string, string> = { front: "front", back: "back", both: "both faces", chosen: "chosen" };

export default function TwoFacesView({ view, seat, room, act }: ViewProps<V>) {
  const me = seat ?? 0;
  const opp = 1 - me;
  const lg = view.legal;
  const myBet = !!lg && !view.finished;
  const mySide = seat !== null && view.phase === "side" && view.sides[me] === null && !view.finished;
  const [raiseTo, setRaiseTo] = useState(0);
  const turnSecs = Number(room.opts.turn ?? 30);
  const last = view.history[view.history.length - 1];
  const canRaise = !!lg && lg.raise_min <= lg.raise_max;
  useEffect(() => {
    if (lg) setRaiseTo(lg.raise_min);
  }, [lg?.raise_min, view.hand]); // eslint-disable-line react-hooks/exhaustive-deps
  useSoundOn(myBet ? `${view.hand}:${view.bets.join()}` : mySide ? `s${view.hand}` : null, "turn", myBet || mySide);
  useSoundOn(view.history.length, "flip");
  const name = (s: number) => (s === seat ? "You" : view.seats[s]?.name);

  const status = (() => {
    if (view.finished) {
      if (seat === null) return `${view.seats[0].name} ${view.chips[0]} – ${view.chips[1]} ${view.seats[1].name}`;
      return view.chips[me] > view.chips[opp] ? "You take the table." : view.chips[me] < view.chips[opp] ? "You lose the match." : "Dead even.";
    }
    if (view.phase === "side") return mySide ? "Choose a face to play." : "Waiting for your rival to choose a face…";
    if (myBet) return lg!.owe > 0 ? `They raised. ${lg!.owe} to call.` : "Check or raise.";
    return `${view.toAct !== null ? view.seats[view.toAct].name : "They"} is deciding…`;
  })();

  const card = view.cards[me];
  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>
            Hand {view.hand}
            {view.handLimit ? ` of ${view.handLimit}` : ""}
          </span>
          <span>{view.deckLeft} cards in the deck</span>
        </div>
        <div className="mt-3 grid gap-3">
          {(seat === null ? [0, 1] : [opp, me]).map((s) => {
            const c = view.cards[s];
            const side = view.sides[s];
            return (
              <div key={s} className={`flex items-center gap-4 rounded-2xl p-3 ${view.toAct === s ? "bg-gold-300/10 ring-1 ring-gold-300/50" : "bg-oxblood-950/35"}`}>
                <div className="flex w-24 flex-col items-center gap-1">
                  <Avatar name={view.seats[s].name} bot={view.seats[s].bot} size={36} />
                  <div className="max-w-full truncate text-sm font-semibold text-gold-50">{name(s)}</div>
                  <div className="text-xs text-gold-200/80">
                    <b className="text-gold-100">{view.chips[s]}</b> chips
                  </div>
                </div>
                {c ? <TwoFaceCard key={`${view.hand}-${s}`} front={c[0]} back={c[1]} side={side === "chosen" ? null : side} /> : <div className="h-32 w-28" />}
                <div className="ml-auto flex flex-col items-end gap-1">
                  <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-widest ${side === "both" ? "bg-garnet-500 text-paper-50" : side ? "bg-gold-300 text-ink-950" : "bg-black/25 text-gold-100/60"}`}>
                    {side ? (side === "chosen" ? "face chosen" : `plays ${SAY[side]}`) : view.finished ? "" : "choosing…"}
                  </span>
                  <span className="text-xs text-gold-200/70">bet {view.bets[s]}</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="my-3 flex flex-col items-center gap-2">
          <div className="rounded-full border border-gold-400/50 bg-oxblood-950/60 px-5 py-1.5 font-display text-gold-100">
            Pot <span className="text-xl font-bold tabular-nums">{view.pot}</span>
          </div>
          {last && !view.finished && (
            <p key={last.hand} className="animate-rise text-center font-serif text-base italic text-gold-100/90">
              Hand {last.hand}: {view.seats[0].name} {last.cards[0].join("/")} ({last.sides[0]}) · {view.seats[1].name} {last.cards[1].join("/")} ({last.sides[1]}) —{" "}
              {last.winner === null ? "tie" : `${name(last.winner)} won ${last.pot}${last.bonus ? ` +${last.bonus} bonus` : ""}`}
              {last.folded !== null && " (fold)"}
            </p>
          )}
        </div>

        <Status text={status} mine={myBet || mySide} deadline={view.finished ? null : view.deadline} total={turnSecs} />

        {mySide && card && (
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <FeltButton onClick={() => act({ type: "side", side: "front" })}>Front ({card[0]})</FeltButton>
            <FeltButton onClick={() => act({ type: "side", side: "back" })}>Back ({card[1]})</FeltButton>
            <FeltButton tone="garnet" onClick={() => act({ type: "side", side: "both" })}>
              Both (+{view.bonus} if both win)
            </FeltButton>
          </div>
        )}
        {myBet && lg && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            {lg.check && <FeltButton onClick={() => act({ type: "check" })}>Check</FeltButton>}
            {lg.call && <FeltButton onClick={() => act({ type: "call" })}>Call {lg.owe}</FeltButton>}
            {canRaise && (
              <div className="flex items-center gap-2 rounded-full bg-oxblood-950/40 py-1 pl-3 pr-1">
                <span className="text-xs uppercase tracking-widest text-gold-200/80">to</span>
                <Stepper value={Math.min(Math.max(raiseTo, lg.raise_min), lg.raise_max)} min={lg.raise_min} max={lg.raise_max} onChange={setRaiseTo} />
                <FeltButton tone="ghost" onClick={() => setRaiseTo(lg.raise_max)} className="h-9 px-3">
                  All
                </FeltButton>
                <FeltButton onClick={() => act({ type: "raise", to: Math.min(Math.max(raiseTo, lg.raise_min), lg.raise_max) })}>Raise</FeltButton>
              </div>
            )}
            {lg.fold && (
              <FeltButton tone="garnet" onClick={() => act({ type: "fold" })}>
                Fold
              </FeltButton>
            )}
          </div>
        )}
      </Felt>

      <SideList title="Cards out" className="lg:w-72">
        <p className="text-xs text-ink-500">Every card shown since the last shuffle (front/back).</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {view.seen.length === 0 && <span className="text-xs text-ink-400">None yet.</span>}
          {view.seen.map((c, i) => (
            <span key={i} className="rounded-md bg-paper-100 px-1.5 py-0.5 font-display text-sm font-bold text-ink-800">
              {c[0]}
              <span className="text-ink-400">/</span>
              <span className="text-[#4a3f8a]">{c[1]}</span>
            </span>
          ))}
        </div>
        <h3 className="mb-2 mt-5 text-sm font-bold uppercase tracking-[0.2em] text-ink-700">Hands</h3>
        <ol className="space-y-1 text-xs">
          {[...view.history].reverse().map((h) => (
            <li key={h.hand} className="flex items-center justify-between rounded-lg bg-paper-100 px-2 py-1 text-ink-700">
              <span className="text-ink-500">#{h.hand}</span>
              <span>
                {h.cards[0].join("/")} {h.sides[0][0].toUpperCase()} · {h.cards[1].join("/")} {h.sides[1][0].toUpperCase()}
              </span>
              <span className="font-semibold">{h.winner === null ? "tie" : `${name(h.winner)} +${h.pot + h.bonus}`}</span>
            </li>
          ))}
        </ol>
      </SideList>
    </div>
  );
}
