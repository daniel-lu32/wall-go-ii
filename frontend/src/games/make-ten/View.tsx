"use client";

import { useEffect, useMemo, useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { KING, MINE, Token } from "./Token";

type Piece = { id: number; owner: number; cell: [number, number]; value: number | null; revealed: boolean };
type Battle = { attacker: number; defender: number; result: "win" | "lose" | "both" };
type V = {
  phase: "place" | "play" | "revive" | "over";
  cols: number;
  rows: number;
  turn: number | null;
  ready: [boolean, boolean];
  board: Piece[];
  moves: Record<string, [number, number][]>;
  lost: Record<string, number[]>;
  escaped: [number, number];
  fallen: { id: number; value: number }[];
  reviveCells: [number, number][];
  last: { by: number; from: [number, number]; to: [number, number]; battle: Battle | null } | null;
  plies: number;
  maxPlies: number;
  pieces: number[];
  homeCells: [number, number][];
  suggest: number[] | null;
  winner: number | null;
  reason: string;
  time: number;
};

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const key = (c: number, r: number) => `${c},${r}`;
const label = (v: number) => (v === KING ? "the king" : v === MINE ? "a mine" : String(v));

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function MakeTenView({ view, seat, act }: ViewProps<V>) {
  const me = seat === 0 || seat === 1 ? seat : null;
  const them = me === null ? 1 : 1 - me;
  const name = (p: number) => (p === me ? "You" : (view.seats[p]?.name ?? `Player ${p + 1}`));
  const flip = me === 1;
  const placing = me !== null && view.phase === "place" && !view.ready[me];
  const myTurn = me !== null && view.turn === me && (view.phase === "play" || view.phase === "revive");
  const [layout, setLayout] = useState<number[] | null>(null);
  const [pick, setPick] = useState<number | null>(null); // a layout slot while placing, a piece id while playing
  const [revivePiece, setRevivePiece] = useState<number | null>(null);

  useEffect(() => {
    if (placing && layout === null && view.suggest) setLayout(view.suggest);
  }, [placing, layout, view.suggest]);
  useEffect(() => {
    setPick(null);
    setRevivePiece(null);
  }, [view.plies, view.phase]);
  useSoundOn(view.plies, view.last?.battle ? (view.last.battle.result === "win" && view.last.by === me ? "win" : "chip") : "click", view.plies > 0);
  useSoundOn(myTurn ? `${view.plies}-${view.phase}` : null, "turn", myTurn);

  const pieceAt = useMemo(() => {
    const m = new Map<string, Piece>();
    for (const p of view.board) m.set(key(p.cell[0], p.cell[1]), p);
    return m;
  }, [view.board]);
  const slotOf = useMemo(() => {
    const m = new Map<string, number>();
    view.homeCells.forEach(([c, r], i) => m.set(key(c, r), i));
    return m;
  }, [view.homeCells]);
  const targets = useMemo(() => {
    const s = new Set<string>();
    if (myTurn && view.phase === "play" && pick !== null) for (const [c, r] of view.moves[String(pick)] ?? []) s.add(key(c, r));
    if (myTurn && view.phase === "revive" && revivePiece !== null) for (const [c, r] of view.reviveCells) s.add(key(c, r));
    return s;
  }, [myTurn, view.phase, view.moves, view.reviveCells, pick, revivePiece]);

  const rowsShown = flip ? range(view.rows) : range(view.rows).reverse();
  const colsShown = flip ? range(view.cols).reverse() : range(view.cols);
  const homeRows = (p: number) => (p === 0 ? [0, 1] : [view.rows - 1, view.rows - 2]);
  const lastCells = new Set(view.last ? [key(...view.last.from), key(...view.last.to)] : []);

  const click = (c: number, r: number) => {
    const k = key(c, r);
    if (placing && layout) {
      const slot = slotOf.get(k);
      if (slot === undefined) return;
      if (pick === null) setPick(slot);
      else {
        const next = [...layout];
        [next[pick], next[slot]] = [next[slot], next[pick]];
        setLayout(next);
        setPick(null);
      }
      return;
    }
    if (!myTurn) return;
    if (view.phase === "revive") {
      if (revivePiece !== null && targets.has(k)) act({ type: "revive", piece: revivePiece, cell: [c, r] });
      return;
    }
    const here = pieceAt.get(k);
    if (pick !== null && targets.has(k)) {
      const from = view.board.find((p) => p.id === pick)!.cell;
      act({ type: "move", from, to: [c, r] });
      setPick(null);
      return;
    }
    if (here && here.owner === me && (view.moves[String(here.id)]?.length ?? 0) > 0) setPick(here.id === pick ? null : here.id);
    else setPick(null);
  };

  const status = (() => {
    if (view.phase === "over") {
      if (view.winner === null) return "The fighting stops: a draw.";
      return `${view.winner === me ? "You win" : `${name(view.winner)} wins`}: ${view.reason}.`;
    }
    if (view.phase === "place") {
      if (me === null) return "Both players are arranging their pieces…";
      if (placing) return "Arrange your pieces: tap two of them to swap. Your opponent can't see your numbers.";
      return "Ready. Waiting for your opponent to finish arranging…";
    }
    if (view.phase === "revive") {
      if (!myTurn) return `${name(view.turn!)} broke through and is bringing a piece back…`;
      return revivePiece === null ? "You broke through! Choose a fallen piece to bring back." : "Now choose an empty square on your back row.";
    }
    if (!myTurn) return `${name(view.turn!)} is thinking…`;
    return pick === null ? "Your move: choose one of your pieces." : "Choose where it goes. Moving onto an enemy piece starts a battle.";
  })();

  const lastBattle = view.last?.battle;

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>{view.phase === "place" ? "setting up" : `move ${view.plies} of ${view.maxPlies}`}</span>
          <span>{name(them)} at the top</span>
        </div>

        <div className="mx-auto mt-3 w-full max-w-[26rem]">
          <div className="grid gap-1 rounded-2xl bg-black/30 p-1.5 ring-1 ring-gold-400/30" style={{ gridTemplateColumns: `repeat(${view.cols}, minmax(0, 1fr))` }}>
            {rowsShown.map((r) =>
              colsShown.map((c) => {
                const k = key(c, r);
                const slot = slotOf.get(k);
                const local = placing && layout && slot !== undefined;
                const piece = local ? null : pieceAt.get(k);
                const homeOfMe = me !== null && homeRows(me).includes(r);
                const homeOfThem = homeRows(them).includes(r);
                const isTarget = targets.has(k);
                const attack = isTarget && piece && piece.owner !== me;
                const chosen = (local && pick === slot) || (piece && pick === piece.id && !placing);
                const tile = homeOfMe ? "bg-gold-300/15" : homeOfThem ? "bg-garnet-500/20" : (r + c) % 2 ? "bg-white/[0.06]" : "bg-white/[0.03]";
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => click(c, r)}
                    className={`relative grid aspect-square place-items-center rounded-lg transition ${tile} ${lastCells.has(k) && view.phase !== "place" ? "ring-1 ring-gold-300/60" : ""} ${isTarget ? "cursor-pointer hover:bg-gold-300/25" : ""}`}
                    aria-label={`square ${c + 1}, ${r + 1}`}
                  >
                    {local && <Token value={layout![slot!]} own size={34} selected={pick === slot} />}
                    {piece && <Token value={piece.value} own={piece.owner === me || (me === null && piece.owner === 0)} revealed={piece.revealed} size={34} selected={!!chosen} />}
                    {piece && piece.owner !== me && piece.revealed && <span className="absolute right-0.5 top-0.5 size-1.5 rounded-full bg-gold-300" title="revealed" />}
                    {piece && piece.owner === me && piece.revealed && <span className="absolute right-0.5 top-0.5 size-1.5 rounded-full bg-garnet-400" title="your opponent knows this piece" />}
                    {isTarget && !piece && <span className="size-3 rounded-full bg-gold-300/80" />}
                    {attack && <span className="pointer-events-none absolute inset-0.5 rounded-lg ring-2 ring-garnet-400" />}
                  </button>
                );
              }),
            )}
          </div>
        </div>

        {placing && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <FeltButton tone="ghost" onClick={() => layout && setLayout(shuffle(layout))}>
              Shuffle
            </FeltButton>
            <FeltButton tone="ghost" onClick={() => view.suggest && setLayout(view.suggest)}>
              Suggested layout
            </FeltButton>
            <FeltButton disabled={!layout} onClick={() => layout && act({ type: "place", layout })}>
              Ready
            </FeltButton>
          </div>
        )}

        {myTurn && view.phase === "revive" && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {view.fallen.map((f) => (
              <button key={f.id} type="button" onClick={() => setRevivePiece(f.id)} className="rounded-full" aria-label={`bring back ${f.value}`}>
                <Token value={f.value} own size={40} selected={revivePiece === f.id} />
              </button>
            ))}
          </div>
        )}

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={placing || myTurn} deadline={view.finished ? null : view.deadline} total={view.time} />
        {lastBattle && view.phase !== "place" && (
          <p className="mt-3 text-center text-xs text-gold-100/75">
            Last battle: {label(lastBattle.attacker)} attacked {label(lastBattle.defender)}
            {lastBattle.defender !== KING && lastBattle.defender !== MINE && ` (sum ${lastBattle.attacker + lastBattle.defender})`} —{" "}
            {lastBattle.result === "both" ? "both destroyed" : lastBattle.result === "win" ? "the attacker won" : "the defender held"}.
          </p>
        )}
      </Felt>

      <div className="flex flex-col gap-4 lg:w-72">
        <SideList title="Armies">
          <div className="space-y-3">
            {[them, me ?? 0].map((p, idx) => (
              <div key={`${p}-${idx}`} className={`rounded-xl p-2 ${view.turn === p && !view.finished ? "bg-gold-100/50" : "bg-paper-100"}`}>
                <div className="flex items-center gap-2">
                  <Avatar name={view.seats[p]?.name ?? "?"} bot={view.seats[p]?.bot} size={22} />
                  <span className="flex-1 truncate text-sm font-semibold text-ink-800">{name(p)}</span>
                  {view.phase === "place" && <span className="text-[11px] text-ink-500">{view.ready[p] ? "ready" : "arranging"}</span>}
                  {view.escaped[p] > 0 && <span className="text-[11px] text-ink-500">{view.escaped[p]} broke through</span>}
                </div>
                <div className="mt-1.5 flex min-h-6 flex-wrap gap-1">
                  {(view.lost[String(p)] ?? []).length === 0 ? (
                    <span className="text-[11px] text-ink-400">no losses</span>
                  ) : (
                    (view.lost[String(p)] ?? []).map((v, i) => <Token key={i} value={v} own={p === me || (me === null && p === 0)} size={22} dim />)
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 space-y-1 text-[11px] leading-snug text-ink-600">
            <p>
              <b>Make ten</b> (or equal): both fall. <b>Over ten</b>: higher wins. <b>Under ten</b>: lower wins.
            </p>
            <p>✸ mines never move and beat any attacker. ♛ the king can&apos;t attack. A gold dot marks a revealed piece.</p>
          </div>
        </SideList>
      </div>
    </div>
  );
}
