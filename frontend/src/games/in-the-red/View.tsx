"use client";

import { Avatar } from "@/components/ui";
import { Felt, FeltButton, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";

type V = {
  current: number | null;
  pot: number;
  turn: number | null;
  left: number;
  lots: number[][];
  lotScores: number[];
  chips: (number | null)[];
  taken: number[];
  hidden: number | null;
  scores: number[] | null;
  passes: number;
};

function runsOf(lots: number[]): number[][] {
  const out: number[][] = [];
  for (const v of [...lots].sort((a, b) => b - a)) {
    const last = out[out.length - 1];
    if (last && last[last.length - 1] === v + 1) last.push(v);
    else out.push([v]);
  }
  return out;
}

export function Lot({ value, size = "sm", dim = false }: { value: number; size?: "sm" | "lg"; dim?: boolean }) {
  const big = size === "lg";
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-lg bg-[linear-gradient(145deg,#fffdf8,#e7dac3)] font-display font-black text-garnet-700 ring-1 ring-garnet-700/30 shadow-[0_6px_12px_-6px_rgb(0_0_0/.7)] ${
        big ? "size-28 rounded-2xl text-5xl" : "h-8 min-w-8 px-1 text-sm"
      } ${dim ? "opacity-40" : ""}`}
    >
      {value < 0 ? `−${-value}` : value}
    </span>
  );
}

function Runs({ lots }: { lots: number[] }) {
  if (!lots.length) return <span className="text-[11px] italic text-gold-200/50">no lots</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {runsOf(lots).map((run) => (
        <span key={run[0]} className="inline-flex items-center gap-0.5 rounded-lg bg-oxblood-950/40 p-0.5" title={run.length > 1 ? `counts as ${run[0]}` : undefined}>
          {run.map((v, i) => (
            <Lot key={v} value={v} dim={i > 0} />
          ))}
        </span>
      ))}
    </div>
  );
}

export default function InTheRedView({ view, seat, room, act }: ViewProps<V>) {
  const myTurn = seat !== null && view.turn === seat && !view.finished;
  const turnSecs = Number(room.opts.turn ?? 0);
  const myChips = seat !== null ? view.chips[seat] : null;
  useSoundOn(myTurn ? `${view.current}:${view.pot}` : null, "turn", myTurn);
  useSoundOn(view.taken.length, "chip");

  const n = view.seats.length;
  const order = seat === null ? [...Array(n).keys()] : [...Array(n).keys()].map((i) => (seat + 1 + i) % n);

  const status = view.finished
    ? "The auction is closed."
    : myTurn
      ? myChips === 0
        ? "You are out of chips: you must take it."
        : "Take it, or pay a chip to pass it on."
      : `${view.seats[view.turn ?? 0]?.name} is deciding…`;

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>{view.left} lots still to come</span>
          <span>{view.taken.length + (view.current !== null ? 1 : 0)} of 32</span>
        </div>

        <div className="my-5 flex flex-col items-center gap-4 sm:flex-row sm:justify-center sm:gap-10">
          {view.current !== null ? (
            <div key={view.current} className="animate-pop">
              <Lot value={view.current} size="lg" />
            </div>
          ) : (
            <div className="flex size-28 items-center justify-center rounded-2xl border-2 border-dashed border-gold-400/40 text-gold-200/70">sold out</div>
          )}
          <div className="flex flex-col items-center">
            <div className="relative h-16 w-16">
              {Array.from({ length: Math.min(view.pot, 14) }, (_, i) => (
                <span
                  key={i}
                  className="absolute left-1 h-3 w-14 rounded-[50%] border border-gold-700/60 bg-[linear-gradient(180deg,#f2d58f,#a57e35)]"
                  style={{ bottom: i * 3.4 }}
                />
              ))}
            </div>
            <div className="mt-1 font-display text-2xl font-bold text-gold-100 tabular-nums">{view.pot}</div>
            <div className="text-[10px] uppercase tracking-[0.25em] text-gold-200/70">in the pot</div>
          </div>
        </div>

        <Status text={status} mine={myTurn} deadline={view.deadline} total={turnSecs} />

        {myTurn && (
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <FeltButton onClick={() => act({ type: "take" })}>
              Take it{view.pot ? ` (+${view.pot} chip${view.pot === 1 ? "" : "s"})` : ""}
            </FeltButton>
            <FeltButton tone="ghost" disabled={!myChips} onClick={() => act({ type: "pass" })}>
              Pay 1 chip
            </FeltButton>
          </div>
        )}

        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          {order.map((i) => {
            const s = view.seats[i];
            const chips = view.chips[i];
            return (
              <div
                key={i}
                className={`rounded-2xl border p-2.5 ${view.turn === i && !view.finished ? "border-gold-300 bg-gold-300/10" : "border-gold-500/15 bg-oxblood-950/35"}`}
              >
                <div className="mb-2 flex items-center gap-2">
                  <Avatar name={s.name} bot={s.bot} size={26} />
                  <span className="truncate text-sm font-semibold text-gold-50">{i === seat ? "You" : s.name}</span>
                  <span className="ml-auto text-xs text-gold-200/80">
                    {chips === null ? "? chips" : `${chips} chip${chips === 1 ? "" : "s"}`} · lots {view.lotScores[i]}
                    {view.scores && <b className="ml-1 text-gold-100">= {view.scores[i]}</b>}
                  </span>
                </div>
                <Runs lots={view.lots[i]} />
              </div>
            );
          })}
        </div>
      </Felt>

      <SideList title="The lots" className="lg:w-72">
        <p className="text-xs text-ink-500">Faded numbers are gone. One of the rest was set aside and never comes up.</p>
        <div className="mt-3 grid grid-cols-6 gap-1">
          {Array.from({ length: 33 }, (_, k) => -(k + 3)).map((v) => {
            const gone = view.taken.includes(v);
            const now = view.current === v;
            const hidden = view.hidden === v;
            return (
              <span
                key={v}
                className={`flex h-7 items-center justify-center rounded-md text-xs font-bold tabular-nums ${
                  now ? "bg-garnet-600 text-gold-50" : hidden ? "bg-ink-800 text-gold-200" : gone ? "bg-paper-200 text-ink-300 line-through" : "bg-paper-100 text-garnet-700 ring-1 ring-garnet-700/20"
                }`}
                title={hidden ? "set aside" : undefined}
              >
                {-v}
              </span>
            );
          })}
        </div>
        {view.hidden !== null && <p className="mt-2 text-xs text-ink-600">The set-aside lot was {view.hidden}.</p>}
      </SideList>
    </div>
  );
}
