"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui";
import { play } from "@/lib/sound";
import { Felt, FeltButton, PlayingCard, SideList, Status, Stepper, useSoundOn } from "../kit";
import type { ViewProps } from "../types";

type Hand = { hand: number; cards: number[]; bets: number[]; winner: number | null; folded: number | null; pot: number; fine?: number; shared?: number[]; names?: string[] };
type Legal = { check: boolean; call: boolean; fold: boolean; raise_min: number; raise_max: number; owe: number };

type V = {
  hand: number;
  handLimit: number;
  chips: number[];
  bets: number[];
  carry: number;
  pot: number;
  cards: (number | null)[];
  toAct: number | null;
  legal: Legal | null;
  history: Hand[];
  deckLeft: number;
  seen: number[];
  shared?: number[] | null; // Blind Hold'em: two cards everyone sees
};

function ChipStack({ n, label }: { n: number; label: string }) {
  const shown = Math.min(n, 12);
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative h-12 w-10">
        {Array.from({ length: shown }, (_, i) => (
          <span
            key={i}
            className="absolute left-0 h-2.5 w-10 rounded-[50%] border border-gold-300/70 bg-[linear-gradient(180deg,#c8344c,#7e1426)] shadow-[0_1px_0_#3b0a12]"
            style={{ bottom: i * 3 }}
          />
        ))}
      </div>
      <div className="font-display text-lg font-bold text-gold-100 tabular-nums">{n}</div>
      <div className="text-[10px] uppercase tracking-[0.2em] text-gold-200/70">{label}</div>
    </div>
  );
}

export default function BlindBluffView({ view, seat, room, act }: ViewProps<V>) {
  const me = seat ?? 0;
  const opp = 1 - me;
  const lg = view.legal;
  const myTurn = !!lg && !view.finished;
  const [raiseTo, setRaiseTo] = useState(0);
  const turnSecs = Number(room.opts.turn ?? 0);
  const last = view.history[view.history.length - 1];
  const canRaise = !!lg && lg.raise_min <= lg.raise_max;
  const copies = view.shared !== undefined ? 4 : 2;

  useEffect(() => {
    if (lg) setRaiseTo(lg.raise_min);
  }, [lg?.raise_min, view.hand]); // eslint-disable-line react-hooks/exhaustive-deps
  useSoundOn(myTurn ? `${view.hand}:${view.bets.join()}` : null, "turn", myTurn);
  useSoundOn(view.history.length, "flip");
  useEffect(() => {
    if (view.finished) play((view.chips[me] ?? 0) > (view.chips[opp] ?? 0) ? "win" : "lose");
  }, [view.finished]); // eslint-disable-line react-hooks/exhaustive-deps

  const status = (() => {
    const n = (i: number) => (seat === i ? "You" : view.seats[i]?.name);
    if (view.finished) {
      if (seat === null) return `${view.seats[0].name} ${view.chips[0]} – ${view.chips[1]} ${view.seats[1].name}`;
      return view.chips[me] > view.chips[opp] ? "You take the table" : view.chips[me] < view.chips[opp] ? "You are out of chips" : "An even split";
    }
    if (myTurn) return lg!.owe > 0 ? `They raised. ${lg!.owe} to call.` : "Your bet: check or raise.";
    if (view.toAct === null) return "";
    return `${n(view.toAct)} ${seat === null ? "is" : "are"} deciding…`.replace("They are", "They're");
  })();

  const seats = seat === null ? [0, 1] : [opp, me];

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

        <div className="mt-3 grid gap-4">
          {seats.map((s, row) => {
            const isMe = s === seat;
            const card = view.cards[s];
            return (
              <div key={s} className={`flex items-center gap-4 rounded-2xl p-3 ${view.toAct === s ? "bg-gold-300/10 ring-1 ring-gold-300/50" : "bg-oxblood-950/35"}`}>
                <div className="flex w-28 flex-col items-center gap-1">
                  <Avatar name={view.seats[s].name} bot={view.seats[s].bot} size={40} />
                  <div className="max-w-full truncate text-sm font-semibold text-gold-50">{isMe ? "You" : view.seats[s].name}</div>
                </div>
                <div className="flex flex-col items-center">
                  {card !== null && card !== undefined ? (
                    <PlayingCard key={`${view.hand}-${s}`} value={card} size="lg" className="animate-flip" />
                  ) : (
                    <PlayingCard faceDown size="lg" />
                  )}
                  <span className="mt-1 text-[10px] uppercase tracking-[0.2em] text-gold-200/70">
                    {isMe ? "on your forehead" : seat === null ? "hidden" : "their card"}
                  </span>
                </div>
                <div className="ml-auto flex items-end gap-5">
                  <ChipStack n={view.bets[s]} label="bet" />
                  <ChipStack n={view.chips[s]} label="chips" />
                </div>
                {row === 0 && <span className="sr-only">vs</span>}
              </div>
            );
          })}
        </div>

        {view.shared && (
          <div className="mt-4 flex items-center justify-center gap-3">
            <span className="text-[10px] uppercase tracking-[0.25em] text-gold-200/70">shared</span>
            {view.shared.map((c, i) => (
              <PlayingCard key={`${view.hand}-s${i}`} value={c} size="md" tone="blue" className="animate-flip" />
            ))}
          </div>
        )}

        <div className="my-4 flex flex-col items-center gap-2">
          <div className="rounded-full border border-gold-400/50 bg-oxblood-950/60 px-5 py-1.5 font-display text-gold-100">
            Pot <span className="text-xl font-bold tabular-nums">{view.pot}</span>
            {view.carry > 0 && <span className="ml-2 text-xs text-gold-200/80">({view.carry} carried over)</span>}
          </div>
          {last && !view.finished && (
            <p key={last.hand} className="text-center font-serif text-lg italic text-gold-100/90 animate-rise">
              Hand {last.hand}: {view.seats[0].name} {last.names?.[0] ?? last.cards[0]} · {view.seats[1].name} {last.names?.[1] ?? last.cards[1]}
              {last.shared ? ` (shared ${last.shared.join(", ")})` : ""} —{" "}
              {last.winner === null ? "tie, pot carries" : `${last.winner === seat ? "you" : view.seats[last.winner].name} won ${last.pot}`}
              {last.folded !== null && " (fold)"}
              {last.fine ? `, +${last.fine} fine` : ""}
            </p>
          )}
        </div>

        <Status text={status} mine={myTurn} deadline={view.deadline} total={turnSecs} />

        {myTurn && lg && (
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
        <p className="text-xs text-ink-500">Shown since the last shuffle. {copies === 4 ? "Four" : "Two"} of each, 1 to 10.</p>
        <div className="mt-2 grid grid-cols-10 gap-1">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((v) => {
            const n = view.seen.filter((c) => c === v).length;
            return (
              <div key={v} className="flex flex-col items-center gap-0.5">
                <span className="text-xs font-bold text-ink-800">{v}</span>
                {Array.from({ length: copies }, (_, k) => k).map((k) => (
                  <span key={k} className={`h-3 w-4 rounded-sm ${k < n ? "bg-ink-300" : "bg-garnet-600/80"}`} title={k < n ? "out" : "still in the deck"} />
                ))}
              </div>
            );
          })}
        </div>
        <div className="mt-2 flex gap-3 text-[11px] text-ink-500">
          <span className="flex items-center gap-1">
            <span className="h-2.5 w-3 rounded-sm bg-garnet-600/80" /> unseen
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2.5 w-3 rounded-sm bg-ink-300" /> out
          </span>
        </div>

        <h3 className="mb-2 mt-5 text-sm font-bold uppercase tracking-[0.2em] text-ink-700">Hands</h3>
        <ol className="space-y-1 text-sm">
          {[...view.history].reverse().map((h) => (
            <li key={h.hand} className="flex items-center justify-between rounded-lg bg-paper-100 px-2 py-1">
              <span className="text-ink-500">#{h.hand}</span>
              <span className="font-display font-bold text-ink-800">
                {h.cards[0]} · {h.cards[1]}
              </span>
              <span className="text-xs text-ink-600">
                {h.winner === null ? "carry" : h.winner === seat ? `+${h.pot}` : `${view.seats[h.winner].name.split(" ")[0]} +${h.pot}`}
                {h.folded !== null ? " · fold" : ""}
              </span>
            </li>
          ))}
          {!view.history.length && <li className="text-ink-500">No hands yet.</li>}
        </ol>
      </SideList>
    </div>
  );
}
