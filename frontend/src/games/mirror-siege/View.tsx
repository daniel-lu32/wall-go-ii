"use client";

import { useMemo, useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { type Piece, PieceGlyph, SIDE } from "./Pieces";

type Beam = { owner: number; segs: number[][] };
type V = {
  size: number;
  pieces: Piece[];
  turn: number;
  beams: Beam[];
  destroyed: Piece[];
  last: { seat: number; type: "move" | "rotate" | "pass"; from: number[] | null; to: number[] | null; way: string | null } | null;
  plies: number;
  limit: number;
  losses: number[];
  kingsHit: number[];
  winner: number | null;
  time: number;
};

const NAMES: Record<Piece["kind"], string> = { laser: "laser", king: "king", tri: "triangle knight", sq: "square knight", split: "splitter" };

export default function MirrorSiegeView({ view, seat, act }: ViewProps<V>) {
  const N = view.size;
  const [sel, setSel] = useState<string | null>(null);
  const myTurn = seat !== null && seat === view.turn && !view.finished;
  const flip = seat === 1;
  const at = useMemo(() => new Map(view.pieces.map((p) => [`${p.x},${p.y}`, p])), [view.pieces]);
  const selected = sel && myTurn ? at.get(sel) : undefined;
  useSoundOn(view.plies, view.destroyed.length ? "error" : "flip");
  useSoundOn(myTurn ? view.plies : null, "turn", myTurn);

  const targets = useMemo(() => {
    if (!selected || selected.kind === "laser") return new Set<string>();
    const out = new Set<string>();
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        const x = selected.x + dx;
        const y = selected.y + dy;
        if ((dx || dy) && x >= 0 && y >= 0 && x < N && y < N && !at.has(`${x},${y}`)) out.add(`${x},${y}`);
      }
    return out;
  }, [selected, at, N]);

  const clickCell = (x: number, y: number) => {
    if (!myTurn) return;
    const key = `${x},${y}`;
    const p = at.get(key);
    if (p && p.owner === seat) {
      setSel(sel === key ? null : key);
      return;
    }
    if (selected && targets.has(key)) {
      act({ type: "move", fx: selected.x, fy: selected.y, tx: x, ty: y });
      setSel(null);
    }
  };
  const rotate = (way: "cw" | "ccw") => {
    if (!selected) return;
    act({ type: "rotate", x: selected.x, y: selected.y, way });
    setSel(null);
  };

  const status = (() => {
    if (view.finished) {
      if (view.winner === null) return view.kingsHit.length === 2 ? "Both kings struck: a draw." : "Move limit reached: a draw.";
      return view.winner === seat ? "Their king is struck. You win!" : seat === null ? `${view.seats[view.winner].name} wins.` : "Your king is struck.";
    }
    if (!myTurn) return seat === null ? `${view.seats[view.turn].name} to move.` : `${view.seats[view.turn].name} is thinking…`;
    if (!selected) return "Your move: pick one of your pieces.";
    if (selected.kind === "laser") return "The laser can only turn.";
    if (selected.kind === "king") return "Move the king one square.";
    return `Move the ${NAMES[selected.kind]} one square, or turn it.`;
  })();

  const lastFrom = view.last?.from ? `${view.last.from[0]},${view.last.from[1]}` : null;
  const lastTo = view.last?.to ? `${view.last.to[0]},${view.last.to[1]}` : null;

  return (
    <div className="flex flex-col gap-4">
      <Felt>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {[flip ? 0 : 1, flip ? 1 : 0].map((s, k) => (
            <div key={s} className={`flex items-center gap-2 ${k === 1 ? "order-last" : ""}`}>
              <span className="size-3 rounded-full ring-1 ring-black/40" style={{ background: SIDE[s].fill }} />
              <Avatar name={view.seats[s].name} bot={view.seats[s].bot} size={24} />
              <span className={`text-sm ${view.turn === s && !view.finished ? "font-bold text-gold-100" : "text-gold-200/80"}`}>{s === seat ? "You" : view.seats[s].name}</span>
              <span className="text-xs text-gold-200/60">lost {view.losses[s]}</span>
            </div>
          ))}
          <span className="text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
            move {view.plies} / {view.limit}
          </span>
        </div>

        <div className="mx-auto mt-3 w-full max-w-[560px]">
          <svg viewBox={`-0.15 -0.15 ${N + 0.3} ${N + 0.3}`} className="block w-full select-none rounded-xl bg-[#1f0f0d] shadow-[inset_0_0_30px_rgb(0_0_0/.8)]">
            <defs>
              <filter id="ms-glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation=".09" />
              </filter>
            </defs>
            <g transform={flip ? `rotate(180 ${N / 2} ${N / 2})` : undefined}>
              {Array.from({ length: N * N }, (_, i) => {
                const x = i % N;
                const y = Math.floor(i / N);
                const key = `${x},${y}`;
                const isSel = sel === key && myTurn;
                const isTarget = targets.has(key);
                const isLast = key === lastFrom || key === lastTo;
                return (
                  <g key={key} onClick={() => clickCell(x, y)} className={myTurn ? "cursor-pointer" : ""}>
                    <rect
                      x={x + 0.03}
                      y={y + 0.03}
                      width=".94"
                      height=".94"
                      rx=".08"
                      fill={(x + y) % 2 ? "#3b1d19" : "#4b2620"}
                      stroke={isSel ? "#f6d77f" : isLast ? "#c9a24a" : "none"}
                      strokeWidth={isSel ? 0.07 : 0.04}
                    />
                    {isTarget && <circle cx={x + 0.5} cy={y + 0.5} r=".12" fill="#f6d77f" opacity=".8" />}
                  </g>
                );
              })}
              {view.beams.map((b) => (
                <g key={`${b.owner}-${view.plies}`} className="pointer-events-none animate-[ms-fade_2.4s_ease-out_forwards]">
                  {b.segs.map((s, i) => (
                    <line key={i} x1={s[0]} y1={s[1]} x2={s[2]} y2={s[3]} stroke={SIDE[b.owner].beam} strokeWidth=".16" strokeLinecap="round" filter="url(#ms-glow)" />
                  ))}
                  {b.segs.map((s, i) => (
                    <line key={`c${i}`} x1={s[0]} y1={s[1]} x2={s[2]} y2={s[3]} stroke="#fffaf0" strokeWidth=".04" strokeLinecap="round" />
                  ))}
                </g>
              ))}
              {view.pieces.map((p) => (
                <g key={`${p.x},${p.y}`} transform={`translate(${p.x} ${p.y})`} className="pointer-events-none">
                  <PieceGlyph p={p} />
                </g>
              ))}
              {view.destroyed.map((p) => (
                <g key={`d${p.x},${p.y},${view.plies}`} transform={`translate(${p.x} ${p.y})`} className="pointer-events-none animate-[ms-vanish_1.8s_ease-out_forwards]">
                  <g opacity=".7">
                    <PieceGlyph p={p} />
                  </g>
                  <path d="M.2 .2 L.8 .8 M.8 .2 L.2 .8" stroke="#ff5a6e" strokeWidth=".1" strokeLinecap="round" />
                </g>
              ))}
            </g>
          </svg>
        </div>

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={myTurn} deadline={view.deadline} total={view.time} />
        {selected && selected.kind !== "king" && (
          <div className="mt-3 flex justify-center gap-3">
            {selected.kind === "split" ? (
              <FeltButton onClick={() => rotate("cw")}>Turn 90°</FeltButton>
            ) : (
              <>
                <FeltButton tone="ghost" onClick={() => rotate("ccw")}>
                  ↺ Turn left
                </FeltButton>
                <FeltButton tone="ghost" onClick={() => rotate("cw")}>
                  Turn right ↻
                </FeltButton>
              </>
            )}
          </div>
        )}
      </Felt>
    </div>
  );
}
