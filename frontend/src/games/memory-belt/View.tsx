"use client";

import { useEffect } from "react";
import { Avatar } from "@/components/ui";
import { play } from "@/lib/sound";
import { Felt, LastEvent, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { Pictogram } from "./Symbol";

type Last = { cell: number | null; symbol: number | null; by: number; ok: boolean; n: number };
type V = {
  board: number[] | null;
  ahead: number[][];
  behind: number[];
  belt: number;
  turn: number | null;
  last: Last | null;
  peeking: boolean;
  winner: number | null;
  flipped: number[];
};

const LETTERS = "ABCDEFGHIJKLMNOP";

function Belt({ ahead, behind, total, name, bot, active, you }: { ahead: number[]; behind: number; total: number; name: string; bot: boolean; active: boolean; you: boolean }) {
  // Back of the belt on the left, the front (the goal) on the right.
  const slots: ({ kind: "gap" } | { kind: "me" } | { kind: "tile"; s: number; next: boolean })[] = [];
  for (let i = 0; i < Math.max(0, behind); i++) slots.push({ kind: "gap" });
  slots.push({ kind: "me" });
  ahead.forEach((s, i) => slots.push({ kind: "tile", s, next: i === 0 }));
  return (
    <div className={`rounded-2xl p-3 ${active ? "bg-gold-300/10 ring-1 ring-gold-300/60" : "bg-oxblood-950/35"}`}>
      <div className="mb-2 flex items-center gap-2 text-sm">
        <Avatar name={name} bot={bot} size={24} />
        <span className="font-semibold text-gold-50">{you ? "You" : name}</span>
        <span className="ml-auto text-xs text-gold-200/80">
          {ahead.length} to go · {behind} from the edge
        </span>
      </div>
      <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-thin">
        <span className="mr-1 text-[10px] uppercase tracking-widest text-garnet-300">edge</span>
        {slots.slice(0, total).map((x, i) =>
          x.kind === "gap" ? (
            <span key={i} className="h-9 w-7 shrink-0 rounded-md border border-dashed border-gold-500/25" />
          ) : x.kind === "me" ? (
            <span key={i} className="flex h-9 w-7 shrink-0 items-center justify-center">
              <span className={`size-6 rounded-full ring-2 ${you ? "bg-gold-300 ring-gold-100" : "bg-garnet-500 ring-garnet-300"} ${active ? "animate-bob" : ""}`} />
            </span>
          ) : (
            <span key={i} className={`flex h-9 w-7 shrink-0 items-center justify-center rounded-md bg-[#fbf6ec] ${x.next ? "ring-2 ring-gold-300" : "opacity-80"}`}>
              <Pictogram s={x.s} size={22} />
            </span>
          ),
        )}
        <span className="ml-1 text-[10px] uppercase tracking-widest text-jade-400">goal</span>
      </div>
    </div>
  );
}

export default function MemoryBeltView({ view, seat, room, act }: ViewProps<V>) {
  const me = seat ?? 0;
  const myTurn = seat !== null && view.turn === seat && !view.finished && !view.peeking;
  const turnSecs = Number(room.opts.turn ?? 0);
  const want = view.turn !== null ? view.ahead[view.turn]?.[0] : null;
  useSoundOn(myTurn ? `t${view.last?.n ?? 0}` : null, "turn", myTurn);
  useEffect(() => {
    if (view.last) play(view.last.ok ? "flip" : "error");
  }, [view.last?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  const order = seat === null ? [0, 1] : [1 - me, me];
  const status = view.finished
    ? view.winner === seat
      ? "You win!"
      : seat === null
        ? `${view.seats[view.winner ?? 0]?.name} wins`
        : "You lose."
    : view.peeking
      ? "Memorise the board…"
      : myTurn
        ? "Flip the cell with the picture ahead of your token."
        : `${view.seats[view.turn ?? 0]?.name} is flipping…`;

  return (
    <div className="flex flex-col gap-4 xl:flex-row">
      <Felt className="flex-1">
        <div className="grid gap-3">
          {order.map((i) => (
            <Belt key={i} ahead={view.ahead[i]} behind={view.behind[i]} total={view.belt} name={view.seats[i].name} bot={view.seats[i].bot} active={view.turn === i && !view.finished} you={i === seat} />
          ))}
        </div>

        <div className="mt-5 flex flex-col items-center gap-5 md:flex-row md:items-start md:justify-center">
          <div className="grid grid-cols-4 gap-2">
            {Array.from({ length: 16 }, (_, c) => {
              const shownAll = view.board !== null;
              const isLast = view.last?.cell === c;
              const face = shownAll ? view.board![c] : isLast ? view.last!.symbol : null;
              const ring = isLast && !shownAll ? (view.last!.ok ? "ring-4 ring-jade-500" : "ring-4 ring-garnet-500") : "";
              return (
                <button
                  key={c}
                  disabled={!myTurn}
                  onClick={() => act({ type: "flip", cell: c })}
                  className={`relative flex size-16 items-center justify-center rounded-xl transition sm:size-[72px] ${
                    face !== null ? "bg-[#fbf6ec] animate-flip" : "bg-[linear-gradient(160deg,#5a1a17,#3d130f)] ring-1 ring-gold-400/40"
                  } ${myTurn && face === null ? "hover:-translate-y-0.5 hover:ring-gold-300" : ""} ${ring}`}
                  aria-label={`cell ${LETTERS[c]}`}
                >
                  {face !== null ? (
                    <Pictogram key={`${c}-${view.last?.n}`} s={face} size={46} />
                  ) : (
                    <span className="font-display text-xl font-bold text-gold-300/90">{LETTERS[c]}</span>
                  )}
                  {view.flipped.includes(c) && face === null && <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-gold-300/60" title="flipped before" />}
                </button>
              );
            })}
          </div>
          {want !== null && want !== undefined && !view.finished && (
            <div className="flex flex-col items-center gap-2 rounded-2xl bg-oxblood-950/45 p-4">
              <span className="text-[11px] uppercase tracking-[0.25em] text-gold-200/80">{view.turn === seat ? "You need" : `${view.seats[view.turn ?? 0]?.name} needs`}</span>
              <div key={`${view.turn}-${want}-${view.ahead[view.turn ?? 0]?.length}`} className="rounded-xl bg-[#fbf6ec] p-2 ring-2 ring-gold-300 animate-pop">
                <Pictogram s={want} size={64} />
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={myTurn} deadline={view.deadline} total={view.peeking ? Number(room.opts.peek ?? 0) : turnSecs} />
      </Felt>
    </div>
  );
}
