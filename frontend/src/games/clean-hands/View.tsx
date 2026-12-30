"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { ValueCard } from "./Card";

type Offer = { id: number; from: number; to: number; give: number[]; get: number[] };
type V = {
  endsAt: number;
  minutes: number;
  counts: number[];
  points: number[];
  done: number[];
  busy: number[];
  log: { a: number; b: number; ca: number; cb: number; winner: number | null }[];
  hand: number[] | null;
  duel: { opponent: number; played: number | null; theyPlayed: boolean; deadline: number } | null;
  incoming: number[];
  outgoing: number[];
  offersIn: Offer[];
  offersOut: Offer[];
  finalHands: number[][] | null;
};

function cardsText(c: number[]) {
  const parts = c.map((n, v) => (n ? `${n}×${v + 1}` : "")).filter(Boolean);
  return parts.length ? parts.join(" ") : "nothing";
}

function Picker({ label, value, max, onChange }: { label: string; value: number[]; max: number[]; onChange: (v: number[]) => void }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-16 text-xs uppercase tracking-wider text-gold-200/80">{label}</span>
      {[0, 1, 2].map((v) => (
        <div key={v} className="flex items-center gap-1 rounded-lg bg-black/25 px-1.5 py-1">
          <ValueCard v={v + 1} size="sm" />
          <button className="size-6 rounded bg-black/30 text-gold-100 disabled:opacity-30" disabled={!value[v]} onClick={() => onChange(value.map((x, k) => (k === v ? x - 1 : x)))}>
            −
          </button>
          <span className="w-4 text-center text-sm font-bold text-gold-50">{value[v]}</span>
          <button className="size-6 rounded bg-black/30 text-gold-100 disabled:opacity-30" disabled={value[v] >= max[v]} onClick={() => onChange(value.map((x, k) => (k === v ? x + 1 : x)))}>
            +
          </button>
        </div>
      ))}
    </div>
  );
}

export default function CleanHandsView({ view, seat, act }: ViewProps<V>) {
  const [tradeWith, setTradeWith] = useState<number | null>(null);
  const [give, setGive] = useState([0, 0, 0]);
  const [get, setGet] = useState([0, 0, 0]);
  const name = (i: number) => (i === seat ? "You" : view.seats[i]?.name);
  const hand = view.hand ?? [0, 0, 0];
  const held = hand.reduce((a, b) => a + b, 0);
  const inDuel = view.duel;
  const needPlay = !!inDuel && inDuel.played === null && !view.finished;
  useSoundOn(view.incoming.join() + "|" + view.offersIn.map((o) => o.id).join(), "join", view.incoming.length + view.offersIn.length > 0);
  useSoundOn(view.log.length, "flip");
  useSoundOn(needPlay ? inDuel?.deadline : null, "turn", needPlay);

  const status = (() => {
    if (view.finished) return held ? "Time's up, and you're holding cards." : "Time's up.";
    if (needPlay) return `Duel with ${name(inDuel!.opponent)}: play a card.`;
    if (inDuel) return `You played a ${inDuel.played}. Waiting for ${name(inDuel.opponent)}…`;
    if (view.incoming.length) return `${name(view.incoming[0])} challenges you!`;
    if (seat !== null && !held) return "Clean hands. Watch the others squirm.";
    return "Challenge someone, or make a deal.";
  })();

  const sendOffer = () => {
    if (tradeWith === null) return;
    act({ type: "offer", target: tradeWith, give, get });
    setTradeWith(null);
    setGive([0, 0, 0]);
    setGet([0, 0, 0]);
  };

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>{seat !== null ? `${view.points[seat]} point${view.points[seat] === 1 ? "" : "s"} · ${held} card${held === 1 ? "" : "s"} left` : "spectating"}</span>
          <span>{view.minutes} minute game</span>
        </div>

        {view.hand && (
          <div className="mt-4 flex justify-center gap-6">
            {[0, 1, 2].map((v) => (
              <div key={v} className="flex flex-col items-center gap-1">
                <div className="relative h-24 w-20">
                  {Array.from({ length: Math.max(1, hand[v]) }, (_, k) => (
                    <div key={k} className="absolute" style={{ left: k * 5, top: k * -3 }}>
                      <ValueCard v={v + 1} size="lg" dim={!hand[v]} />
                    </div>
                  ))}
                </div>
                <span className="text-xs font-bold text-gold-100">×{hand[v]}</span>
              </div>
            ))}
          </div>
        )}

        {inDuel && (
          <div className="mt-4 rounded-2xl bg-oxblood-950/50 p-3 text-center ring-1 ring-gold-300/40">
            <div className="text-xs uppercase tracking-[0.25em] text-gold-200/80">
              duel with {name(inDuel.opponent)} · {inDuel.theyPlayed ? "they've played" : "they're choosing"}
            </div>
            {needPlay ? (
              <div className="mt-2 flex justify-center gap-3">
                {[1, 2, 3].map((v) => (
                  <button key={v} disabled={!hand[v - 1]} onClick={() => act({ type: "play", value: v })} className="transition hover:-translate-y-1 disabled:opacity-30">
                    <ValueCard v={v} size="lg" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="mt-2 flex justify-center">
                <ValueCard v={inDuel.played ?? 1} size="md" />
              </div>
            )}
          </div>
        )}

        {view.incoming.length > 0 && !view.finished && (
          <div className="mt-4 space-y-2">
            {view.incoming.map((a) => (
              <div key={a} className="flex items-center justify-center gap-2 rounded-xl bg-gold-300/15 p-2 ring-1 ring-gold-300">
                <Avatar name={view.seats[a].name} bot={view.seats[a].bot} size={24} />
                <span className="text-sm text-gold-50">{name(a)} challenges you</span>
                <FeltButton className="h-8 px-3 text-xs" onClick={() => act({ type: "accept", target: a })} disabled={!!inDuel}>
                  Duel
                </FeltButton>
                <FeltButton tone="ghost" className="h-8 px-3 text-xs" onClick={() => act({ type: "decline", target: a })}>
                  Decline
                </FeltButton>
              </div>
            ))}
          </div>
        )}

        {view.offersIn.length > 0 && !view.finished && (
          <div className="mt-3 space-y-2">
            {view.offersIn.map((o) => (
              <div key={o.id} className="flex flex-wrap items-center justify-center gap-2 rounded-xl bg-black/25 p-2">
                <span className="text-sm text-gold-50">
                  {name(o.from)} offers <b>{cardsText(o.give)}</b>
                  {o.get.some(Boolean) ? (
                    <>
                      {" "}
                      for your <b>{cardsText(o.get)}</b>
                    </>
                  ) : (
                    " as a gift"
                  )}
                </span>
                <FeltButton className="h-8 px-3 text-xs" onClick={() => act({ type: "respond", offer: o.id, accept: true })}>
                  Accept
                </FeltButton>
                <FeltButton tone="ghost" className="h-8 px-3 text-xs" onClick={() => act({ type: "respond", offer: o.id, accept: false })}>
                  Refuse
                </FeltButton>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4 min-h-7">
          <LastEvent events={view.events.filter((e) => e.kind !== "challenge" && e.kind !== "offer")} />
        </div>
        <Status className="mt-2" text={status} mine={needPlay || view.incoming.length > 0} deadline={needPlay ? inDuel!.deadline : view.endsAt} total={needPlay ? 30 : view.minutes * 60} />

        {tradeWith !== null && !view.finished && (
          <div className="mt-4 space-y-2 rounded-2xl bg-oxblood-950/40 p-3">
            <div className="text-center text-xs uppercase tracking-[0.25em] text-gold-200/80">deal with {name(tradeWith)}</div>
            <Picker label="You give" value={give} max={hand} onChange={setGive} />
            <Picker label="You get" value={get} max={[9, 9, 9]} onChange={setGet} />
            <div className="flex justify-center gap-2 pt-1">
              <FeltButton className="h-9 px-4 text-sm" onClick={sendOffer} disabled={!give.some(Boolean) && !get.some(Boolean)}>
                Send offer
              </FeltButton>
              <FeltButton tone="ghost" className="h-9 px-4 text-sm" onClick={() => setTradeWith(null)}>
                Cancel
              </FeltButton>
            </div>
          </div>
        )}

        {seat !== null && !view.finished && (
          <div className="mt-4 grid gap-1.5">
            {view.seats.map((s, i) => {
              if (i === seat) return null;
              const busy = view.busy.includes(i);
              const asked = view.outgoing.includes(i);
              return (
                <div key={i} className="flex items-center gap-2 rounded-xl bg-oxblood-950/35 p-2">
                  <Avatar name={s.name} bot={s.bot} size={26} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-gold-50">{s.name}</div>
                    <div className="text-[11px] text-gold-200/70">
                      {view.counts[i]} cards · {view.points[i]} pts{busy ? " · duelling" : view.done.includes(i) ? " · done" : ""}
                    </div>
                  </div>
                  {asked ? (
                    <FeltButton tone="ghost" className="h-8 px-2 text-xs" onClick={() => act({ type: "withdraw", target: i })}>
                      Withdraw
                    </FeltButton>
                  ) : (
                    <FeltButton className="h-8 px-2 text-xs" disabled={busy || !!inDuel || !held || !view.counts[i]} onClick={() => act({ type: "challenge", target: i })}>
                      Duel
                    </FeltButton>
                  )}
                  <FeltButton tone="ghost" className="h-8 px-2 text-xs" disabled={!!inDuel} onClick={() => setTradeWith(i)}>
                    Deal
                  </FeltButton>
                </div>
              );
            })}
          </div>
        )}

        {seat !== null && !view.finished && (
          <div className="mt-3 flex justify-center">
            <FeltButton tone="ghost" className="h-8 px-3 text-xs" onClick={() => act({ type: "done", value: !view.done.includes(seat) })}>
              {view.done.includes(seat) ? "Not done after all" : "I'm done: end early if everyone agrees"}
            </FeltButton>
          </div>
        )}
      </Felt>

      <div className="flex flex-col gap-4 lg:w-80">
        {view.offersOut.length > 0 && (
          <SideList title="Your offers">
            <ul className="space-y-1.5">
              {view.offersOut.map((o) => (
                <li key={o.id} className="flex items-center gap-2 rounded-xl bg-paper-100 px-2 py-1.5 text-sm text-ink-700">
                  <span className="flex-1">
                    To {name(o.to)}: {cardsText(o.give)}
                    {o.get.some(Boolean) ? ` for ${cardsText(o.get)}` : " (gift)"}
                  </span>
                  <button className="text-xs font-bold uppercase text-garnet-600" onClick={() => act({ type: "cancel", offer: o.id })}>
                    Cancel
                  </button>
                </li>
              ))}
            </ul>
          </SideList>
        )}
        <SideList title="Duels">
          {!view.log.length && <p className="text-sm text-ink-500">No duels yet.</p>}
          <ul className="space-y-1 text-sm text-ink-700">
            {[...view.log].reverse().map((l, k) => (
              <li key={k} className="flex items-center gap-1.5">
                <span className={l.winner === l.a ? "font-bold text-ink-900" : ""}>{name(l.a)}</span>
                <ValueCard v={l.ca} size="sm" />
                <span className="text-ink-400">vs</span>
                <ValueCard v={l.cb} size="sm" />
                <span className={l.winner === l.b ? "font-bold text-ink-900" : ""}>{name(l.b)}</span>
              </li>
            ))}
          </ul>
        </SideList>
        {view.finalHands && (
          <SideList title="Left holding">
            <ul className="space-y-1 text-sm text-ink-700">
              {view.finalHands.map((h, i) => (
                <li key={i}>
                  {name(i)}: {cardsText(h)}
                </li>
              ))}
            </ul>
          </SideList>
        )}
      </div>
    </div>
  );
}
