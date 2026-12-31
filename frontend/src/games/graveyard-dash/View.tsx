"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { Coin, MONSTER } from "./Monster";

type V = {
  phase: "back" | "place";
  round: number;
  monsters: string[];
  squares: number[];
  track: number;
  pos: Record<string, number>;
  ready: number[];
  history: { round: number; counts: Record<string, Record<string, number>>; moves: { square: number; monster: string | null }[] }[];
  me: { backs: string[] | null; hand: string[]; placed: number[] | null } | null;
  backs: string[][] | null;
  points: number[] | null;
  order: string[][] | null;
  time: number;
};

export default function GraveyardDashView({ view, seat, act }: ViewProps<V>) {
  const me = view.me;
  const [pick, setPick] = useState<string[]>([]);
  const [plan, setPlan] = useState<number[]>([]);
  useEffect(() => setPlan(me?.hand.map(() => 0) ?? []), [view.round, me?.hand.length]);
  const name = (s: number) => (s === seat ? "You" : view.seats[s]?.name);
  const last = view.history[view.history.length - 1];
  const mustBack = !!me && view.phase === "back" && !me.backs && !view.finished;
  const mustPlace = !!me && view.phase === "place" && !me.placed && !view.finished;
  useSoundOn(view.round, "flip");
  useSoundOn(mustPlace ? view.round : null, "turn", mustPlace);

  const status = (() => {
    if (view.finished) return `${view.order?.[0].map((m) => m[0].toUpperCase() + m.slice(1)).join(" & ")} wins the race.`;
    if (view.phase === "back") return mustBack ? "Back two monsters, secretly." : `Waiting for ${view.seats.length - view.ready.length} to choose…`;
    if (mustPlace) return "Put each of your coins on a square.";
    return `Coins down. Waiting for ${view.seats.length - view.ready.length}…`;
  })();

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>{view.phase === "back" ? "before the race" : `round ${view.round}`}</span>
          {me?.backs && (
            <span className="flex items-center gap-1 normal-case tracking-normal text-gold-100">
              backing <Coin monster={me.backs[0]} size={22} /> <Coin monster={me.backs[1]} size={22} />
            </span>
          )}
        </div>

        <div className="mt-3 space-y-2 rounded-2xl bg-[#1d2420] p-3 shadow-inner ring-1 ring-black/40">
          {view.monsters.map((m) => {
            const p = view.pos[m];
            const moved = last?.moves.find((x) => x.monster === m);
            return (
              <div key={m} className="flex items-center gap-2">
                <span className="w-20 truncate text-xs capitalize text-gold-100/80">{m}</span>
                <div className="relative h-8 flex-1 rounded-full bg-[#2c3830]">
                  {Array.from({ length: view.track - 1 }, (_, i) => (
                    <span key={i} className="absolute top-1/2 h-3 w-px -translate-y-1/2 bg-white/10" style={{ left: `${((i + 1) / view.track) * 100}%` }} />
                  ))}
                  <span className="absolute right-1 top-1/2 -translate-y-1/2 text-base">⛩️</span>
                  <span className="absolute top-0 transition-[left] duration-700 ease-out" style={{ left: `calc(${(p / view.track) * 100}% - ${p >= view.track ? 32 : 0}px)` }}>
                    <Coin monster={m} size={32} />
                  </span>
                </div>
                <span className="w-12 text-right text-xs text-gold-200/70">
                  {p}/{view.track}
                  {moved && !view.finished ? <b className="text-gold-300"> +{moved.square}</b> : null}
                </span>
              </div>
            );
          })}
        </div>

        {mustBack && (
          <div className="mt-4">
            <div className="flex flex-wrap justify-center gap-2">
              {view.monsters.map((m) => (
                <button
                  key={m}
                  onClick={() => setPick((s) => (s.includes(m) ? s.filter((x) => x !== m) : s.length < 2 ? [...s, m] : [s[1], m]))}
                  className={`flex flex-col items-center gap-1 rounded-2xl px-3 py-2 transition ${pick.includes(m) ? "-translate-y-1 bg-gold-300 text-ink-950 shadow-lg" : "bg-black/25 text-gold-100 hover:bg-black/35"}`}
                >
                  <Coin monster={m} size={44} />
                  <span className="text-xs font-bold capitalize">{m}</span>
                </button>
              ))}
            </div>
            <div className="mt-3 flex justify-center">
              <FeltButton disabled={pick.length !== 2} onClick={() => act({ type: "back", monsters: pick })}>
                Back these two
              </FeltButton>
            </div>
          </div>
        )}

        {me && view.phase === "place" && !view.finished && (
          <div className="mt-4 space-y-2">
            {me.hand.map((coin, i) => (
              <div key={i} className="flex items-center justify-center gap-3">
                <Coin monster={coin} size={36} />
                <div className="flex gap-1.5">
                  {view.squares.map((sq, k) => {
                    const chosen = me.placed ? me.placed[i] === sq : plan[i] === k;
                    return (
                      <button
                        key={sq}
                        disabled={!!me.placed}
                        onClick={() => setPlan((pl) => pl.map((v, j) => (j === i ? k : v)))}
                        className={`h-9 w-20 rounded-xl text-sm font-bold transition ${chosen ? "bg-gold-300 text-ink-950 shadow" : "bg-black/25 text-gold-100 hover:bg-black/40"} disabled:cursor-default`}
                      >
                        Move {sq}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            <div className="flex justify-center pt-1">
              {me.placed ? (
                <FeltButton tone="ghost" className="h-9 px-4 text-sm" onClick={() => act({ type: "unplace" })}>
                  Change my coins
                </FeltButton>
              ) : (
                <FeltButton className="h-9 px-4 text-sm" onClick={() => act({ type: "place", squares: plan.map((k) => view.squares[k]) })}>
                  Place coins
                </FeltButton>
              )}
            </div>
          </div>
        )}

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={mustBack || mustPlace} deadline={view.finished ? null : view.deadline} total={view.time} />

        {last && (
          <div className="mt-4 grid grid-cols-3 gap-2">
            {view.squares.map((sq) => {
              const counts = last.counts[String(sq)] ?? {};
              const mv = last.moves.find((x) => x.square === sq);
              return (
                <div key={sq} className="rounded-xl bg-black/20 p-2 text-center">
                  <div className="text-[11px] uppercase tracking-[0.2em] text-gold-200/70">move {sq}</div>
                  <div className="mt-1 flex flex-wrap justify-center gap-1">
                    {Object.entries(counts).map(([m, c]) => (
                      <span key={m} className={`inline-flex items-center gap-0.5 rounded-full px-1.5 text-xs ${mv?.monster === m ? "bg-gold-300 font-bold text-ink-950" : "text-gold-100/80"}`}>
                        {MONSTER[m]?.icon}×{c}
                      </span>
                    ))}
                  </div>
                  <div className="mt-1 text-[11px] text-gold-200/60">{mv ? (mv.monster ? `${mv.monster} moves` : "tied: nobody") : "race over"}</div>
                </div>
              );
            })}
          </div>
        )}
      </Felt>

      <div className="flex flex-col gap-4 lg:w-80">
        <SideList title={view.finished ? "Backers" : "Runners"}>
          <ul className="space-y-1.5">
            {view.seats
              .map((s, p) => ({ s, p }))
              .sort((a, b) => (view.points ? view.points[b.p] - view.points[a.p] : 0))
              .map(({ s, p }) => (
                <li key={p} className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ${p === seat ? "bg-gold-100/60" : "bg-paper-100"}`}>
                  <Avatar name={s.name} bot={s.bot} size={22} />
                  <span className="flex-1 truncate text-sm font-semibold text-ink-800">{name(p)}</span>
                  {view.backs ? (
                    <>
                      {view.backs[p].map((m) => (
                        <Coin key={m} monster={m} size={20} />
                      ))}
                      <b className="w-5 text-right text-oxblood-800">{view.points?.[p]}</b>
                    </>
                  ) : (
                    <span className="text-xs text-ink-400">{view.ready.includes(p) ? "ready" : "…"}</span>
                  )}
                </li>
              ))}
          </ul>
        </SideList>
      </div>
    </div>
  );
}
