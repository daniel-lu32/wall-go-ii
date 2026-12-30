"use client";

import { useEffect, useState } from "react";
import { play } from "@/lib/sound";
import { Felt, FeltButton, LastEvent, SeatRow, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { Glyph } from "./Glyph";

type Found = { tiles: number[]; by: number };
type V = {
  round: number;
  rounds: number;
  board: number[][];
  found: Found[];
  scores: number[];
  turn: number | null;
  idle: number;
  idleLimit: number;
  total: number | null;
};

export default function TriadView({ view, seat, room, act }: ViewProps<V>) {
  const [sel, setSel] = useState<number[]>([]);
  const myTurn = seat !== null && view.turn === seat && !view.finished;
  const turnSecs = Number(room.opts.turn ?? 0);
  const boardKey = view.board.map((t) => t.join("")).join("|");

  useEffect(() => setSel([]), [boardKey]);
  useSoundOn(myTurn ? `${view.round}:${view.found.length}:${view.idle}` : null, "turn", myTurn);
  const lastEv = view.events[view.events.length - 1];
  useEffect(() => {
    if (!lastEv) return;
    if (lastEv.kind === "triad" || lastEv.kind === "clear") play("win");
    else if (lastEv.kind === "miss" || lastEv.kind === "clearmiss") play("error");
  }, [lastEv?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (i: number) => {
    setSel((s) => (s.includes(i) ? s.filter((x) => x !== i) : s.length >= 3 ? [...s.slice(1), i] : [...s, i]));
  };
  const flash = lastEv && Array.isArray(lastEv.tiles) ? (lastEv.tiles as number[]) : [];
  const flashOk = lastEv?.ok === true;

  const status = view.finished
    ? "Game over."
    : myTurn
      ? sel.length === 3
        ? "Call it, or keep looking."
        : "Your turn: pick three tiles, declare the board empty, or pass."
      : `${view.seats[view.turn ?? 0]?.name}'s turn`;

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>
            Round {view.round} of {view.rounds}
          </span>
          <span>{view.found.length} found</span>
        </div>

        <SeatRow
          className="mt-3"
          seats={view.seats}
          me={seat}
          active={view.turn !== null && !view.finished ? [view.turn] : []}
          extra={(i) => (
            <>
              <b className="text-gold-100">{view.scores[i]}</b> pts
            </>
          )}
        />

        <div className="mx-auto mt-5 grid w-fit grid-cols-3 gap-2.5 sm:gap-3.5">
          {view.board.map((t, i) => {
            const on = sel.includes(i);
            const flashed = flash.includes(i);
            return (
              <button
                key={`${boardKey}-${i}`}
                onClick={() => toggle(i)}
                disabled={view.finished}
                className={`relative rounded-[18px] p-1 transition animate-pop ${
                  on ? "-translate-y-1 bg-gold-300 shadow-[0_0_0_3px_rgb(229_198_126/.5)]" : flashed ? (flashOk ? "bg-jade-500" : "bg-garnet-500") : "bg-oxblood-950/30 hover:-translate-y-0.5"
                }`}
                style={{ animationDelay: `${i * 40}ms` }}
                aria-pressed={on}
                aria-label={`tile ${i + 1}`}
              >
                <span className="absolute left-2.5 top-2 z-10 rounded-full bg-black/35 px-1.5 text-[11px] font-bold text-white">{i + 1}</span>
                <span className="hidden sm:block">
                  <Glyph tile={t} size={104} />
                </span>
                <span className="sm:hidden">
                  <Glyph tile={t} size={84} />
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={myTurn} deadline={view.deadline} total={turnSecs} />

        {myTurn && (
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <FeltButton
              disabled={sel.length !== 3}
              onClick={() => {
                act({ type: "call", tiles: sel });
                setSel([]);
              }}
            >
              Triad {sel.length === 3 ? sel.map((x) => x + 1).join("-") : ""}
            </FeltButton>
            <FeltButton tone="garnet" onClick={() => act({ type: "none" })}>
              None left!
            </FeltButton>
            <FeltButton tone="ghost" onClick={() => act({ type: "pass" })}>
              Pass
            </FeltButton>
          </div>
        )}
        {!view.finished && view.idle > 0 && (
          <p className="mt-3 text-center text-xs text-gold-200/70">
            {view.idle} pass{view.idle === 1 ? "" : "es"} in a row; the round ends at {view.idleLimit}.
          </p>
        )}
      </Felt>

      <SideList title="Found this round" className="lg:w-72">
        {view.found.length === 0 && <p className="text-sm text-ink-500">Nothing yet.</p>}
        <ul className="space-y-2">
          {view.found.map((f) => (
            <li key={f.tiles.join(",")} className="flex items-center gap-2 rounded-xl bg-paper-100 p-1.5">
              <div className="flex gap-1">
                {f.tiles.map((i) => (
                  <Glyph key={i} tile={view.board[i]} size={30} />
                ))}
              </div>
              <span className="font-display text-sm font-bold text-ink-800">{f.tiles.map((x) => x + 1).join("-")}</span>
              <span className="ml-auto truncate text-xs text-ink-500">{f.by === seat ? "you" : view.seats[f.by]?.name}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs leading-relaxed text-ink-500">
          A triad: for shape, colour and background alike, the three tiles are all the same or all different.
        </p>
      </SideList>
    </div>
  );
}
