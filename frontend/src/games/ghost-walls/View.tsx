"use client";

import { useEffect } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { Flag, RUNNER, Runner, wallLine } from "./Maze";

type V = {
  size: number;
  pos: number[][];
  starts: number[][];
  goals: number[][];
  turn: number;
  left: number;
  doubled: boolean[];
  trail: number[][];
  lastTrail: { by: number; cells: number[][]; hit: boolean } | null;
  lastHit: { id: number; wall: number[]; by: number } | null;
  known: number[][];
  sirens: number[];
  winner: number | null;
  reason: string;
  turns: number;
  maxTurns: number;
  time: number;
  memory: "vanish" | "stay";
  maze: number[][] | null;
};

const KEYS: Record<string, string> = { ArrowUp: "U", ArrowDown: "D", ArrowLeft: "L", ArrowRight: "R", w: "U", s: "D", a: "L", d: "R" };
const DELTA: Record<string, number[]> = { U: [-1, 0], D: [1, 0], L: [0, -1], R: [0, 1] };

const pts = (cells: number[][]) => cells.map(([r, c]) => `${c + 0.5},${r + 0.5}`).join(" ");

export default function GhostWallsView({ view, seat, act }: ViewProps<V>) {
  const N = view.size;
  const me = seat === 0 || seat === 1 ? seat : null;
  const myTurn = me !== null && me === view.turn && !view.finished;
  const fresh = view.trail.length === 1;
  useSoundOn(view.lastHit?.id ?? null, "error");
  useSoundOn(view.trail.length + view.turns * 10, "chip");
  useSoundOn(myTurn ? view.turns : null, "turn", myTurn);

  const step = (d: string) => {
    if (!myTurn) return;
    const [r, c] = view.pos[view.turn];
    const [dr, dc] = DELTA[d];
    if (r + dr < 0 || c + dc < 0 || r + dr >= N || c + dc >= N) return;
    act({ type: "step", dir: d });
  };

  useEffect(() => {
    if (!myTurn) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      const d = KEYS[e.key];
      if (!d) return;
      e.preventDefault();
      step(d);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const clickCell = (r: number, c: number) => {
    if (!myTurn) return;
    const [pr, pc] = view.pos[view.turn];
    const d = Object.keys(DELTA).find((k) => pr + DELTA[k][0] === r && pc + DELTA[k][1] === c);
    if (d) step(d);
  };

  const name = (s: number) => (s === me ? "You" : view.seats[s].name);
  const status = (() => {
    if (view.finished) return view.reason;
    if (myTurn) return fresh ? `Your turn: up to ${view.left} steps.` : `${view.left} step${view.left === 1 ? "" : "s"} left.`;
    return me === null ? `${view.seats[view.turn].name} is walking.` : `${view.seats[view.turn].name} is walking…`;
  })();

  const shownTrail = fresh && view.lastTrail ? null : view.trail;
  const ghostTrail = fresh ? view.lastTrail : null;
  const [mr, mc] = view.pos[view.turn];

  return (
    <div className="flex flex-col gap-4">
      <Felt>
        <div className="mx-auto flex w-full max-w-[520px] flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {[0, 1].map((s) => (
              <div key={s} className={`flex items-center gap-2 rounded-full px-2 py-1 ${view.turn === s && !view.finished ? "bg-black/25" : ""}`}>
                <span className="size-3.5 rounded-full ring-1 ring-black/40" style={{ background: RUNNER[s].fill }} />
                <Avatar name={view.seats[s].name} bot={view.seats[s].bot} size={22} />
                <span className={`text-sm ${view.turn === s && !view.finished ? "font-bold text-gold-100" : "text-gold-200/80"}`}>{name(s)}</span>
                <span className="text-xs text-gold-200/60" title="Sirens">
                  🔔 {view.sirens[s]}
                </span>
                {!view.doubled[s] && <span className="rounded bg-gold-300/20 px-1 text-[10px] font-bold uppercase tracking-wider text-gold-200">×2 ready</span>}
              </div>
            ))}
          </div>

          <div className="relative">
            <svg viewBox={`-0.15 -0.15 ${N + 0.3} ${N + 0.3}`} className="block w-full select-none rounded-2xl bg-[#e9d7ae] shadow-[inset_0_0_26px_rgb(0_0_0/.25)]">
              {Array.from({ length: N * N }, (_, i) => {
                const r = Math.floor(i / N);
                const c = i % N;
                const start = view.starts.findIndex(([sr, sc]) => sr === r && sc === c);
                const goal = view.goals.findIndex(([gr, gc]) => gr === r && gc === c);
                const near = myTurn && Math.abs(r - mr) + Math.abs(c - mc) === 1;
                return (
                  <g key={i} onClick={() => clickCell(r, c)} className={near ? "cursor-pointer" : ""}>
                    <rect
                      x={c + 0.04}
                      y={r + 0.04}
                      width=".92"
                      height=".92"
                      rx=".1"
                      fill={start >= 0 ? `color-mix(in srgb, ${RUNNER[start].fill} 30%, #f4e8cc)` : goal >= 0 ? `color-mix(in srgb, ${RUNNER[goal].fill} 18%, #f4e8cc)` : "#f4e8cc"}
                      stroke={near ? "#9b1c31" : "#d8c194"}
                      strokeWidth={near ? 0.05 : 0.02}
                      strokeDasharray={near ? ".1 .07" : undefined}
                    />
                  </g>
                );
              })}
              {view.goals.map(([r, c], s) => (
                <Flag key={s} x={c} y={r} colour={RUNNER[s].fill} />
              ))}
              {ghostTrail && ghostTrail.cells.length > 1 && (
                <polyline points={pts(ghostTrail.cells)} fill="none" stroke={RUNNER[ghostTrail.by].fill} strokeWidth=".08" strokeDasharray=".16 .12" strokeLinecap="round" opacity=".45" className="pointer-events-none" />
              )}
              {shownTrail && shownTrail.length > 1 && (
                <polyline points={pts(shownTrail)} fill="none" stroke={RUNNER[view.turn].fill} strokeWidth=".11" strokeDasharray=".2 .12" strokeLinecap="round" className="pointer-events-none" />
              )}
              {view.known.map((w, k) => {
                const l = wallLine(w);
                return <line key={`k${k}`} {...l} stroke="#7a1526" strokeWidth=".12" strokeLinecap="round" className="pointer-events-none" />;
              })}
              {view.maze?.map((w, k) => {
                const l = wallLine(w);
                return <line key={`m${k}`} {...l} stroke="#3b2418" strokeWidth=".1" strokeLinecap="round" opacity=".8" className="pointer-events-none" />;
              })}
              {view.lastHit && !view.maze && view.memory === "vanish" && (
                <line key={`hit${view.lastHit.id}`} {...wallLine(view.lastHit.wall)} stroke="#e0233f" strokeWidth=".18" strokeLinecap="round" className="pointer-events-none animate-[gw-wall_4s_ease-out_forwards]" />
              )}
              {[0, 1].map((s) => (
                <Runner key={s} x={view.pos[s][1] + (view.pos[0][0] === view.pos[1][0] && view.pos[0][1] === view.pos[1][1] ? (s ? 0.12 : -0.12) : 0)} y={view.pos[s][0]} seat={s} active={view.turn === s && !view.finished} />
              ))}
            </svg>
            {view.lastHit && (
              <div key={`siren${view.lastHit.id}`} className="pointer-events-none absolute inset-0 rounded-2xl bg-garnet-600 opacity-0 animate-[gw-siren_1.4s_ease-out_forwards]" />
            )}
          </div>

          {myTurn && (
            <div className="flex flex-wrap items-center justify-center gap-4">
              <div className="grid grid-cols-3 gap-1.5">
                <span />
                <FeltButton className="size-11 p-0 text-lg" onClick={() => step("U")} aria-label="Up">
                  ↑
                </FeltButton>
                <span />
                <FeltButton className="size-11 p-0 text-lg" onClick={() => step("L")} aria-label="Left">
                  ←
                </FeltButton>
                <span className="flex items-center justify-center font-display text-xl font-black text-gold-100">{view.left}</span>
                <FeltButton className="size-11 p-0 text-lg" onClick={() => step("R")} aria-label="Right">
                  →
                </FeltButton>
                <span />
                <FeltButton className="size-11 p-0 text-lg" onClick={() => step("D")} aria-label="Down">
                  ↓
                </FeltButton>
                <span />
              </div>
              <div className="flex flex-col gap-2">
                {fresh && !view.doubled[view.turn] && (
                  <FeltButton tone="garnet" className="h-9 px-3 text-sm" onClick={() => act({ type: "double" })}>
                    Double turn (6 steps)
                  </FeltButton>
                )}
                <FeltButton tone="ghost" className="h-9 px-3 text-sm" onClick={() => act({ type: "end" })}>
                  End turn
                </FeltButton>
              </div>
            </div>
          )}
        </div>

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={myTurn} deadline={view.finished ? null : view.deadline} total={view.time} />
        <p className="mt-2 text-center text-[11px] uppercase tracking-[0.25em] text-gold-200/50">
          turn {view.turns + (view.finished ? 0 : 1)} of {view.maxTurns} · {view.memory === "stay" ? "found walls stay" : "found walls vanish"}
        </p>
      </Felt>
    </div>
  );
}
