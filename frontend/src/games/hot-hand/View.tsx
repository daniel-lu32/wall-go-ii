"use client";

import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { ThrowIcon } from "./Hands";

type Match = { duelist: number; opponent: number; key: number; open: boolean };
type Log = { hand: number; duelist: number; opponent: number; throws: string[]; result: "W" | "L" | "D" };
type V = {
  phase: "back" | "throw" | "done";
  hand: number;
  hands: number;
  solo: boolean;
  seq: number[][];
  results: string[][];
  best: number[];
  matches: Match[];
  owed: number[];
  thrown: number[];
  replay: number;
  log: Log[];
  backing: Record<string, number>;
};

function currentRun(r: string[]): number {
  let n = 0;
  for (let i = r.length - 1; i >= 0 && r[i] === "W"; i--) n++;
  return n;
}

export default function HotHandView({ view, seat, room, act }: ViewProps<V>) {
  const turnSecs = Number(room.opts.turn ?? 0);
  const waitingBack = view.phase === "back" && seat !== null && seat >= 2 && view.backing[String(seat)] === undefined;
  const mine = waitingBack || view.owed.length > 0;
  useSoundOn(mine ? `${view.hand}.${view.replay}` : null, "turn", mine);
  useSoundOn(view.log.length, "flip");
  const name = (i: number) => (i === seat ? "You" : view.seats[i]?.name);

  const status = (() => {
    if (view.finished) {
      const [a, b] = view.best;
      if (a === b && view.results[0].filter((x) => x === "W").length === view.results[1].filter((x) => x === "W").length) return "Dead level: a draw.";
      return "The streaks are in.";
    }
    if (view.phase === "back") return waitingBack ? "Pick the duelist you'll back." : "Opponents are choosing sides…";
    if (view.owed.length) {
      const m = view.matches.find((x) => x.key === view.owed[0]);
      const other = m ? (m.duelist === seat ? m.opponent : m.duelist) : null;
      return `Throw against ${other !== null ? name(other) : "your opponent"}${view.replay ? " (replay)" : ""}.`;
    }
    return "Waiting for throws…";
  })();

  return (
    <div className="flex flex-col gap-4">
      <Felt>
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>
            Hand {Math.max(1, view.hand)} of {view.hands}
          </span>
          {seat !== null && seat >= 2 && view.backing[String(seat)] !== undefined && <span>you back {view.seats[view.backing[String(seat)]]?.name}</span>}
        </div>

        <div className="mt-3 grid gap-3">
          {[0, 1].map((d) => (
            <div key={d} className="rounded-2xl bg-oxblood-950/35 p-3">
              <div className="mb-2 flex items-center gap-2">
                <Avatar name={view.seats[d].name} bot={view.seats[d].bot} size={28} />
                <span className="font-semibold text-gold-50">{name(d)}</span>
                <span className="text-[11px] uppercase tracking-widest text-gold-200/70">duelist</span>
                <span className="ml-auto text-sm text-gold-100">
                  run <b>{currentRun(view.results[d])}</b> · best <b className="text-gold-300">{view.best[d]}</b>
                </span>
              </div>
              <div className="flex gap-1 overflow-x-auto pb-1 scrollbar-thin">
                {view.seq[d].map((o, i) => {
                  const r = view.results[d][i];
                  const now = i === view.hand - 1 && !view.finished;
                  return (
                    <div key={i} className={`flex w-14 shrink-0 flex-col items-center gap-0.5 rounded-lg p-1 ${now ? "bg-gold-300/20 ring-1 ring-gold-300" : ""}`}>
                      <span
                        className={`flex size-7 items-center justify-center rounded-md text-xs font-bold ${
                          r === "W" ? "bg-gold-300 text-ink-950" : r === "L" ? "bg-garnet-700 text-gold-100" : r === "D" ? "bg-ink-500 text-white" : "bg-black/25 text-gold-200/60"
                        }`}
                      >
                        {r ?? i + 1}
                      </span>
                      <span className="w-full truncate text-center text-[10px] text-gold-200/80">{view.solo ? "" : o === seat ? "you" : view.seats[o]?.name.split(" ")[0]}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={mine} deadline={view.deadline} total={view.phase === "back" ? Math.max(30, turnSecs) : turnSecs} />

        {waitingBack && (
          <div className="mt-4 flex justify-center gap-3">
            {[0, 1].map((d) => (
              <FeltButton key={d} onClick={() => act({ type: "back", duelist: d })}>
                Back {view.seats[d].name}
              </FeltButton>
            ))}
          </div>
        )}
        {view.owed.map((key) => {
          const m = view.matches.find((x) => x.key === key);
          const other = m ? (m.duelist === seat ? m.opponent : m.duelist) : null;
          return (
            <div key={key} className="mt-4 flex flex-col items-center gap-2">
              {view.owed.length > 1 && other !== null && <span className="text-xs uppercase tracking-widest text-gold-200/80">vs {name(other)}</span>}
              <div className="flex gap-3">
                {["rock", "paper", "scissors"].map((t) => (
                  <button
                    key={t}
                    onClick={() => act({ type: "throw", throw: t, key })}
                    className="flex flex-col items-center gap-1 rounded-2xl bg-[#fbf6ec] p-3 shadow-lg transition hover:-translate-y-1 hover:ring-2 hover:ring-gold-300"
                  >
                    <ThrowIcon t={t} size={54} />
                    <span className="text-[11px] font-bold uppercase tracking-widest text-ink-700">{t}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </Felt>

      {view.log.length > 0 && (
        <div className="rounded-3xl border border-paper-300 bg-ivory p-4 shadow-card">
          <h3 className="mb-2 text-sm font-bold uppercase tracking-[0.2em] text-ink-700">Throws</h3>
          <div className="flex flex-wrap gap-2">
            {[...view.log].reverse().map((l, i) => (
              <span key={i} className="flex items-center gap-1 rounded-xl bg-paper-100 px-2 py-1 text-xs text-ink-700">
                #{l.hand} {name(l.duelist)}
                <ThrowIcon t={l.throws[0]} size={18} />
                <span className="text-ink-400">vs</span>
                <ThrowIcon t={l.throws[1]} size={18} />
                <b className={l.result === "W" ? "text-jade-600" : l.result === "L" ? "text-garnet-600" : "text-ink-500"}>{l.result}</b>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
