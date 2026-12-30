"use client";

import { useMemo, useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, LastEvent, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { type Kind, NAMES, SIDE, Tile } from "./Pieces";

type Cell = { r: number; c: number; owner: number; kind: Kind };
type Legal = { type: "move"; from: number[]; to: number[] } | { type: "drop"; piece: Kind; to: number[] };
type V = {
  cells: Cell[];
  hands: Kind[][];
  turn: number;
  legal: Legal[];
  last: { type: "move" | "drop"; from: number[] | null; to: number[]; kind: Kind | null; by: number } | null;
  pendingTry: number | null;
  winner: number | null;
  reason: string;
  plies: number;
  maxPlies: number;
  time: number;
};
type Sel = { type: "piece"; r: number; c: number } | { type: "hand"; kind: Kind } | null;

const ROWS = 4;
const COLS = 3;

function HandTray({ kinds, owner, up, active, chosen, onPick }: { kinds: Kind[]; owner: number; up: boolean; active: boolean; chosen: Kind | null; onPick: (k: Kind) => void }) {
  const counts = new Map<Kind, number>();
  for (const k of kinds) counts.set(k, (counts.get(k) ?? 0) + 1);
  return (
    <div className="flex min-h-12 flex-wrap items-center justify-center gap-1.5">
      {!kinds.length && <span className="text-xs italic text-gold-200/40">no prisoners</span>}
      {[...counts].map(([k, n]) => (
        <button
          key={k}
          disabled={!active}
          onClick={() => onPick(k)}
          title={`Drop a ${NAMES[k]}`}
          className={`relative rounded-xl p-0.5 transition ${chosen === k ? "bg-gold-300/40 ring-2 ring-gold-200" : active ? "hover:bg-black/25" : ""}`}
        >
          <svg viewBox="0 0 1 1" className="size-11">
            <Tile kind={k} owner={owner} up={up} />
          </svg>
          {n > 1 && <span className="absolute -right-1 -top-1 rounded-full bg-ink-900 px-1.5 text-[10px] font-bold text-gold-100">×{n}</span>}
        </button>
      ))}
    </div>
  );
}

export default function PocketCourtView({ view, seat, act }: ViewProps<V>) {
  const [sel, setSel] = useState<Sel>(null);
  const [resigning, setResigning] = useState(false);
  const me = seat === 0 || seat === 1 ? seat : null;
  const myTurn = me !== null && me === view.turn && !view.finished;
  const flip = me === 1;
  const bottom = flip ? 1 : 0;
  const top = 1 - bottom;
  const at = useMemo(() => new Map(view.cells.map((p) => [`${p.r},${p.c}`, p])), [view.cells]);
  useSoundOn(view.plies, "flip");
  useSoundOn(myTurn ? view.plies : null, "turn", myTurn);

  const active = myTurn ? sel : null;
  const targets = useMemo(() => {
    const out = new Map<string, Legal>();
    if (!active) return out;
    for (const l of view.legal) {
      if (active.type === "piece" && l.type === "move" && l.from[0] === active.r && l.from[1] === active.c) out.set(`${l.to[0]},${l.to[1]}`, l);
      if (active.type === "hand" && l.type === "drop" && l.piece === active.kind) out.set(`${l.to[0]},${l.to[1]}`, l);
    }
    return out;
  }, [active, view.legal]);

  const clickCell = (r: number, c: number) => {
    if (!myTurn) return;
    const key = `${r},${c}`;
    const p = at.get(key);
    const l = targets.get(key);
    if (l) {
      act(l.type === "move" ? { type: "move", fr: l.from[0], fc: l.from[1], tr: r, tc: c } : { type: "drop", piece: l.piece, tr: r, tc: c });
      setSel(null);
    } else if (p && p.owner === me) {
      setSel(active?.type === "piece" && active.r === r && active.c === c ? null : { type: "piece", r, c });
    } else {
      setSel(null);
    }
  };

  const name = (s: number) => (s === me ? "You" : view.seats[s].name);
  const status = (() => {
    if (view.finished) {
      if (view.winner === null) return view.reason;
      return view.winner === me ? `You win. ${view.reason}` : view.reason;
    }
    if (view.pendingTry !== null && view.pendingTry === me) return myTurn ? "Your King is across. Move anything: it wins." : "Your King is across. Can they take it?";
    if (view.pendingTry !== null && myTurn) return "Their King is on your home row. Take it now, or lose.";
    if (!myTurn) return me === null ? `${view.seats[view.turn].name} to move.` : `${view.seats[view.turn].name} is thinking…`;
    if (active?.type === "piece") {
      const p = at.get(`${active.r},${active.c}`);
      return p ? `Move the ${NAMES[p.kind]}: pick a highlighted square.` : "Your move.";
    }
    if (active?.type === "hand") return `Drop the ${NAMES[active.kind]} on an empty square.`;
    return "Your move: pick a piece, or a prisoner to drop.";
  })();

  const lastFrom = view.last?.from ? `${view.last.from[0]},${view.last.from[1]}` : null;
  const lastTo = view.last ? `${view.last.to[0]},${view.last.to[1]}` : null;

  const player = (s: number) => (
    <div className="flex items-center gap-2">
      <span className="size-3.5 rounded ring-1 ring-black/40" style={{ background: SIDE[s].tile }} />
      <Avatar name={view.seats[s].name} bot={view.seats[s].bot} size={24} />
      <span className={`text-sm ${view.turn === s && !view.finished ? "font-bold text-gold-100" : "text-gold-200/80"}`}>{name(s)}</span>
      {view.turn === s && !view.finished && <span className="size-2 animate-pulse rounded-full bg-gold-300" />}
      {view.winner === s && <span className="text-xs font-bold uppercase tracking-widest text-gold-300">winner</span>}
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      <Felt>
        <div className="mx-auto flex w-full max-w-[420px] flex-col gap-2">
          <div className="flex items-center justify-between">
            {player(top)}
            <span className="text-[11px] uppercase tracking-[0.25em] text-gold-200/60">
              move {view.plies}/{view.maxPlies}
            </span>
          </div>
          <HandTray kinds={view.hands[top]} owner={top} up={false} active={false} chosen={null} onPick={() => {}} />

          <div className="relative">
            <svg viewBox="-0.12 -0.12 3.24 4.24" className="block w-full select-none rounded-2xl bg-[#c9a76a] shadow-[inset_0_0_24px_rgb(0_0_0/.35)]">
              <g transform={flip ? `rotate(180 ${COLS / 2} ${ROWS / 2})` : undefined}>
                {Array.from({ length: ROWS * COLS }, (_, i) => {
                  const r = Math.floor(i / COLS);
                  const c = i % COLS;
                  const key = `${r},${c}`;
                  const isSel = active?.type === "piece" && active.r === r && active.c === c;
                  const isLast = key === lastFrom || key === lastTo;
                  const home = r === 0 ? 1 : r === ROWS - 1 ? 0 : null;
                  return (
                    <g key={key} onClick={() => clickCell(r, c)} className={myTurn ? "cursor-pointer" : ""}>
                      <rect
                        x={c + 0.03}
                        y={r + 0.03}
                        width=".94"
                        height=".94"
                        rx=".07"
                        fill={home === null ? "#f0e2c0" : home === 0 ? "#e6d3a6" : "#e8c9b5"}
                        stroke={isSel ? "#9b1c31" : isLast ? "#b07b1c" : "#b9985a"}
                        strokeWidth={isSel ? 0.06 : isLast ? 0.05 : 0.02}
                      />
                    </g>
                  );
                })}
                {view.cells.map((p) => (
                  <g key={`${p.r},${p.c}`} transform={`translate(${p.c} ${p.r})`} className="pointer-events-none">
                    <Tile kind={p.kind} owner={p.owner} up={p.owner === 0} lift={active?.type === "piece" && active.r === p.r && active.c === p.c} />
                  </g>
                ))}
                {[...targets.keys()].map((key) => {
                  const [r, c] = key.split(",").map(Number);
                  const capture = at.has(key);
                  return capture ? (
                    <rect key={key} x={c + 0.08} y={r + 0.08} width=".84" height=".84" rx=".14" fill="none" stroke="#9b1c31" strokeWidth=".06" strokeDasharray=".12 .07" className="pointer-events-none" />
                  ) : (
                    <circle key={key} cx={c + 0.5} cy={r + 0.5} r=".11" fill="#9b1c31" opacity=".75" className="pointer-events-none" />
                  );
                })}
              </g>
            </svg>
            {view.pendingTry !== null && !view.finished && (
              <div className="pointer-events-none absolute inset-x-0 top-1/2 mx-auto w-fit -translate-y-1/2 rounded-full bg-oxblood-900/90 px-4 py-1.5 text-sm font-bold text-gold-100 shadow-lg ring-1 ring-gold-300/60">
                {name(view.pendingTry)}
                {view.pendingTry === me ? "r King is across!" : "'s King is across!"}
              </div>
            )}
          </div>

          <HandTray
            kinds={view.hands[bottom]}
            owner={bottom}
            up
            active={myTurn && bottom === me}
            chosen={active?.type === "hand" ? active.kind : null}
            onPick={(k) => setSel(active?.type === "hand" && active.kind === k ? null : { type: "hand", kind: k })}
          />
          <div className="flex items-center justify-between">
            {player(bottom)}
            {me !== null && !view.finished && (
              <button
                className={`text-xs ${resigning ? "font-bold text-garnet-300" : "text-gold-200/50 hover:text-gold-200"}`}
                onClick={() => (resigning ? act({ type: "resign" }) : setResigning(true))}
                onBlur={() => setResigning(false)}
              >
                {resigning ? "Click again to resign" : "Resign"}
              </button>
            )}
          </div>
        </div>

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={myTurn} deadline={view.finished ? null : view.deadline} total={view.time} />
      </Felt>
    </div>
  );
}
