"use client";

import { useEffect, useMemo, useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { BASE, DIRS, EndArrow, OPP, RailTile } from "./Rail";

type Tile = { r: number; c: number; sides: string[]; by: number };
type End = { r: number; c: number; d: string };
type V = {
  size: number;
  tiles: Tile[];
  ends: End[];
  supply: number;
  turn: number;
  last: number[][];
  winner: number | null;
  reason: string;
  declared: { by: number; need: number | null; supply: number } | null;
  time: number;
  need: number | null;
};
type Draft = { end: number; cells: [number, number][]; exit: string | null };

const key = (r: number, c: number) => `${r},${c}`;

export default function LoopLineView({ view, seat, act }: ViewProps<V>) {
  const N = view.size;
  const me = seat === 0 || seat === 1 ? seat : null;
  const myTurn = me !== null && me === view.turn && !view.finished;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [declaring, setDeclaring] = useState(false);
  useEffect(() => {
    setDraft(null);
    setDeclaring(false);
  }, [view.tiles.length, view.turn]);
  useSoundOn(view.tiles.length, "chip");
  useSoundOn(myTurn ? view.tiles.length : null, "turn", myTurn);

  const occupied = useMemo(() => new Set(view.tiles.map((t) => key(t.r, t.c))), [view.tiles]);
  const free = (r: number, c: number) => r >= 0 && c >= 0 && r < N && c < N && !occupied.has(key(r, c));

  // the direction the line travels into each drafted square
  const inDirs = useMemo(() => {
    if (!draft) return [];
    const e = view.ends[draft.end];
    const out: string[] = [];
    let prev: [number, number] = [e.r, e.c];
    for (const [r, c] of draft.cells) {
      out.push(Object.keys(DIRS).find((d) => prev[0] + DIRS[d][0] === r && prev[1] + DIRS[d][1] === c)!);
      prev = [r, c];
    }
    return out;
  }, [draft, view.ends]);

  const targets = useMemo(() => {
    const out = new Map<string, number>();
    if (!myTurn) return out;
    if (!draft) {
      view.ends.forEach((e, i) => {
        const r = e.r + DIRS[e.d][0];
        const c = e.c + DIRS[e.d][1];
        if (free(r, c)) out.set(key(r, c), i);
      });
      return out;
    }
    if (draft.cells.length >= Math.min(3, view.supply)) return out;
    const [lr, lc] = draft.cells[draft.cells.length - 1];
    const back = OPP[inDirs[inDirs.length - 1]];
    for (const d of Object.keys(DIRS)) {
      if (d === back) continue;
      const r = lr + DIRS[d][0];
      const c = lc + DIRS[d][1];
      if (!free(r, c) || draft.cells.some(([x, y]) => x === r && y === c)) continue;
      const cells = [...draft.cells, [r, c]];
      if (new Set(cells.map(([x]) => x)).size > 1 && new Set(cells.map(([, y]) => y)).size > 1) continue;
      out.set(key(r, c), draft.end);
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myTurn, draft, view.ends, view.supply, occupied, inDirs]);

  const clickCell = (r: number, c: number) => {
    const end = targets.get(key(r, c));
    if (end === undefined) return;
    setDraft(draft ? { ...draft, cells: [...draft.cells, [r, c]], exit: null } : { end, cells: [[r, c]], exit: null });
  };

  const lastIn = inDirs[inDirs.length - 1];
  const exit = draft ? (draft.exit ?? lastIn) : null;
  const exits = draft
    ? draft.cells.map((cell, i) => {
        if (i === draft.cells.length - 1) return exit!;
        const [r, c] = cell;
        const [nr, nc] = draft.cells[i + 1];
        return Object.keys(DIRS).find((d) => r + DIRS[d][0] === nr && c + DIRS[d][1] === nc)!;
      })
    : [];

  const submit = () => {
    if (!draft) return;
    act({ type: "lay", end: draft.end, exits });
    setDraft(null);
  };

  const name = (s: number) => (s === me ? "You" : view.seats[s].name);
  const status = (() => {
    if (view.finished) return view.reason;
    if (!myTurn) return me === null ? `${view.seats[view.turn].name} is laying track.` : `${view.seats[view.turn].name} is laying track…`;
    if (!draft) return "Your turn: start from an open end (the arrows).";
    return `${draft.cells.length} tile${draft.cells.length > 1 ? "s" : ""} drafted. Add more in line, or set the last tile's direction and lay.`;
  })();
  const lastSet = new Set(view.last.map(([r, c]) => key(r, c)));

  return (
    <div className="flex flex-col gap-4">
      <Felt>
        <div className="mx-auto flex w-full max-w-[560px] flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {[0, 1].map((s) => (
              <div key={s} className={`flex items-center gap-2 rounded-full px-2 py-1 ${view.turn === s && !view.finished ? "bg-black/25" : ""}`}>
                <span className="size-3.5 rounded ring-1 ring-black/40" style={{ background: BASE[s] }} />
                <Avatar name={view.seats[s].name} bot={view.seats[s].bot} size={22} />
                <span className={`text-sm ${view.turn === s && !view.finished ? "font-bold text-gold-100" : "text-gold-200/80"}`}>{name(s)}</span>
                {view.winner === s && <span className="text-xs font-bold uppercase tracking-widest text-gold-300">winner</span>}
              </div>
            ))}
            <div className="text-right">
              <div className="font-display text-2xl font-black leading-none text-gold-100">{view.supply}</div>
              <div className="text-[10px] uppercase tracking-widest text-gold-200/60">tiles left</div>
            </div>
          </div>

          <svg viewBox={`-0.1 -0.1 ${N + 0.2} ${N + 0.2}`} className="block w-full select-none rounded-2xl bg-[#d9c08c] shadow-[inset_0_0_26px_rgb(0_0_0/.3)]">
            {Array.from({ length: N * N }, (_, i) => {
              const r = Math.floor(i / N);
              const c = i % N;
              const t = targets.has(key(r, c));
              return (
                <g key={i} onClick={() => clickCell(r, c)} className={t ? "cursor-pointer" : ""}>
                  <rect x={c + 0.04} y={r + 0.04} width=".92" height=".92" rx=".1" fill={t ? "#f6e7c2" : "#ead6a8"} stroke={t ? "#9b1c31" : "#c9ad73"} strokeWidth={t ? 0.05 : 0.02} strokeDasharray={t ? ".1 .07" : undefined} />
                </g>
              );
            })}
            {view.tiles.map((t) => (
              <g key={key(t.r, t.c)} transform={`translate(${t.c} ${t.r})`} className="pointer-events-none">
                <RailTile sides={t.sides} by={t.by} hot={lastSet.has(key(t.r, t.c))} />
              </g>
            ))}
            {!view.finished &&
              view.ends.map((e, i) => {
                const r = e.r + DIRS[e.d][0];
                const c = e.c + DIRS[e.d][1];
                if (r < 0 || c < 0 || r >= N || c >= N || occupied.has(key(r, c)) || draft?.cells.some(([x, y]) => x === r && y === c)) return null;
                return (
                  <g key={i} transform={`translate(${c} ${r})`} className="pointer-events-none">
                    <EndArrow d={e.d} active={myTurn && !draft} />
                  </g>
                );
              })}
            {draft &&
              draft.cells.map(([r, c], i) => (
                <g key={`d${i}`} transform={`translate(${c} ${r})`} className="pointer-events-none">
                  <RailTile sides={[OPP[inDirs[i]], exits[i]]} by={me ?? 0} ghost />
                </g>
              ))}
            {draft &&
              (() => {
                const [r, c] = draft.cells[draft.cells.length - 1];
                return Object.keys(DIRS)
                  .filter((d) => d !== OPP[lastIn])
                  .map((d) => (
                    <g key={d} transform={`translate(${c + 0.5 + DIRS[d][1] * 0.36} ${r + 0.5 + DIRS[d][0] * 0.36})`} onClick={() => setDraft({ ...draft, exit: d })} className="cursor-pointer">
                      <circle r=".14" fill={exit === d ? "#9b1c31" : "#fff6e0"} stroke="#9b1c31" strokeWidth=".03" />
                      <circle r=".05" fill={exit === d ? "#fff6e0" : "#9b1c31"} />
                    </g>
                  ));
              })()}
          </svg>

          {myTurn && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <FeltButton className="h-9 px-4 text-sm" disabled={!draft} onClick={submit}>
                Lay {draft ? draft.cells.length : ""} tile{draft && draft.cells.length > 1 ? "s" : ""}
              </FeltButton>
              <FeltButton tone="ghost" className="h-9 px-3 text-sm" disabled={!draft} onClick={() => setDraft(draft && draft.cells.length > 1 ? { ...draft, cells: draft.cells.slice(0, -1), exit: null } : null)}>
                Undo
              </FeltButton>
              <FeltButton tone="garnet" className="h-9 px-3 text-sm" onClick={() => (declaring ? act({ type: "declare" }) : setDeclaring(true))}>
                {declaring ? "Sure? It can't be closed" : "Declare impossible"}
              </FeltButton>
            </div>
          )}
        </div>

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={myTurn} deadline={view.finished ? null : view.deadline} total={view.time} />
        {view.finished && view.declared && (
          <p className="mt-2 text-center text-xs text-gold-200/70">
            {view.declared.need === null ? "The ends could no longer meet." : `Closing needed at least ${view.declared.need} tiles; ${view.declared.supply} were left.`}
          </p>
        )}
      </Felt>
    </div>
  );
}
