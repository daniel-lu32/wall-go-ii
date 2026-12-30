"use client";

import { useEffect, useState } from "react";
import { Avatar, Button, Timer } from "@/components/ui";
import { play } from "@/lib/sound";
import type { ViewProps } from "../types";
import { Tile, tileColour, type TileColour } from "./Tile";

type Round = { round: number; leader: number; colours: TileColour[]; tiles: (number | null)[]; winner: number | null };

type V = {
  round: number;
  rounds: number;
  leader: number;
  toMove: number | null;
  scores: number[];
  left: { black: number; white: number }[];
  table: (TileColour | null)[];
  history: Round[];
  replay: number;
  hand: number[] | null;
  mine: number | null;
};

export default function MonochromeView({ view, seat, room, act }: ViewProps<V>) {
  const me = seat ?? 0;
  const opp = 1 - me;
  const [picked, setPicked] = useState<number | null>(null);
  const myTurn = seat !== null && view.toMove === seat && !view.finished;
  const turnSecs = Number(room.opts.turn ?? 0);
  const last = view.history[view.history.length - 1];

  useEffect(() => {
    if (myTurn) play("turn");
  }, [myTurn, view.round]);
  useEffect(() => {
    setPicked(null);
    if (view.history.length) play("flip");
  }, [view.history.length]);

  const submit = (tile: number) => {
    act({ type: "play", tile });
    setPicked(null);
  };

  const status = (() => {
    if (view.finished) {
      const [a, b] = [view.scores[me], view.scores[opp]];
      if (seat === null) return `${view.seats[0].name} ${view.scores[0]} – ${view.scores[1]} ${view.seats[1].name}`;
      return a > b ? `You win ${a}–${b}` : a < b ? `You lose ${a}–${b}` : `Drawn ${a}–${b}`;
    }
    if (seat === null) return `${view.seats[view.toMove ?? 0]?.name} to move`;
    if (myTurn) {
      const led = view.table[opp];
      return led ? `They led a ${led} tile. Answer it.` : "You lead. Play a tile face down.";
    }
    return view.table[me] !== null ? "Waiting for their answer…" : "They are choosing a tile to lead…";
  })();

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <div className="relative flex-1 overflow-hidden rounded-3xl bg-felt p-4 frame-gold sm:p-6">
        {view.replay > 0 && (
          <div className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full border border-gold-400/50 bg-oxblood-950/70 px-3 py-1 font-display text-[11px] tracking-widest text-gold-200">
            REPLAY {view.replay}
          </div>
        )}
        <Side seat={opp} view={view} you={false} />

        {/* the table */}
        <div className="my-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:my-8">
          <div className="flex justify-end">
            <Slot colour={view.table[opp]} label={view.seats[opp]?.name} leader={view.leader === opp} />
          </div>
          <div className="flex flex-col items-center gap-2 px-2 text-center">
            <span className="font-display text-[11px] uppercase tracking-[0.3em] text-gold-300/80">Round</span>
            <span className="font-display text-3xl font-bold text-gold">
              {view.round}
              <span className="text-lg text-gold-300/60">/{view.rounds}</span>
            </span>
            {!view.finished && <Timer deadline={view.deadline} total={turnSecs} />}
          </div>
          <div className="flex justify-start">
            <Slot colour={view.table[me]} value={view.mine} label={seat === null ? view.seats[me]?.name : "You"} leader={view.leader === me} />
          </div>
        </div>

        <div key={view.history.length} className="mb-4 min-h-6 text-center animate-rise">
          {last && !view.finished && (
            <span className="font-serif text-lg italic text-gold-100/90">
              Round {last.round}:{" "}
              {last.winner === null ? "a draw" : last.winner === me && seat !== null ? "you won" : `${view.seats[last.winner]?.name} won`}
              {" · "}
              <span className="not-italic">
                {last.colours[0]} vs {last.colours[1]}
              </span>
            </span>
          )}
        </div>

        <div className={`mx-auto mb-4 w-fit rounded-full px-4 py-1.5 text-center font-display text-sm tracking-wide ${myTurn ? "bg-gold-300 text-ink-950 animate-pulse-ring" : "bg-oxblood-950/50 text-gold-100"}`}>
          {status}
        </div>

        <Side seat={me} view={view} you={seat !== null} />

        {view.hand && (
          <div className="mt-5">
            <div className="flex flex-wrap items-end justify-center gap-2 sm:gap-3">
              {Array.from({ length: 9 }, (_, n) => {
                const has = view.hand!.includes(n);
                return (
                  <Tile
                    key={n}
                    colour={tileColour(n)}
                    value={n}
                    size="md"
                    dim={!has}
                    selected={picked === n}
                    onClick={has && myTurn ? () => (picked === n ? submit(n) : setPicked(n)) : undefined}
                  />
                );
              })}
            </div>
            <div className="mt-4 flex justify-center">
              <Button variant="gold" disabled={!myTurn || picked === null} onClick={() => picked !== null && submit(picked)}>
                {picked === null ? "Pick a tile" : `Play the ${picked}`}
              </Button>
            </div>
          </div>
        )}
      </div>

      <History view={view} me={me} seat={seat} />
    </div>
  );
}

function Slot({ colour, value = null, label, leader }: { colour: TileColour | null; value?: number | null; label?: string; leader: boolean }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex h-[6.5rem] w-[4.75rem] items-center justify-center rounded-2xl border-2 border-dashed border-gold-400/30 bg-oxblood-950/30">
        {colour ? <Tile key={colour + String(value)} colour={colour} value={value} size="lg" className="animate-pop" /> : null}
      </div>
      <span className="max-w-24 truncate text-xs text-gold-100/80">
        {label}
        {leader && <span className="ml-1 text-gold-300">★</span>}
      </span>
    </div>
  );
}

function Side({ seat, view, you }: { seat: number; view: V & { seats: { name: string; bot: boolean }[] }; you: boolean }) {
  const s = view.seats[seat];
  const left = view.left[seat];
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-oxblood-950/35 px-3 py-2">
      <div className="flex min-w-0 items-center gap-2">
        <Avatar name={s?.name ?? "?"} bot={s?.bot} size={34} />
        <div className="min-w-0">
          <div className="truncate font-display text-sm font-semibold text-gold-100">{you ? "You" : s?.name}</div>
          <div className="flex gap-1">
            {Array.from({ length: left.black }, (_, i) => (
              <Tile key={`b${i}`} colour="black" size="xs" />
            ))}
            {Array.from({ length: left.white }, (_, i) => (
              <Tile key={`w${i}`} colour="white" size="xs" />
            ))}
          </div>
        </div>
      </div>
      <div className="text-right">
        <div className="font-display text-3xl font-bold leading-none text-gold">{view.scores[seat]}</div>
        <div className="text-[10px] uppercase tracking-widest text-gold-100/60">points</div>
      </div>
    </div>
  );
}

function History({ view, me, seat }: { view: V & { seats: { name: string }[]; finished: boolean }; me: number; seat: number | null }) {
  const opp = 1 - me;
  const rows = [me, opp];
  return (
    <aside className="h-fit rounded-3xl border border-paper-300 bg-ivory p-4 shadow-card lg:w-72">
      <h3 className="mb-3 text-sm font-bold uppercase tracking-[0.2em] text-ink-700">Rounds</h3>
      <div className="grid grid-cols-[auto_repeat(9,minmax(0,1fr))] items-center gap-x-1 gap-y-2 text-center">
        <span />
        {Array.from({ length: 9 }, (_, i) => (
          <span key={i} className="text-[10px] font-semibold text-ink-500">
            {i + 1}
          </span>
        ))}
        {rows.map((p) => (
          <Row key={p} label={seat !== null && p === me ? "You" : view.seats[p]?.name} p={p} view={view} />
        ))}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-ink-600">
        {view.finished
          ? "All tiles revealed."
          : "Numbers stay hidden until the end; you only ever see colours and who won."}
      </p>
    </aside>
  );
}

function Row({ label, p, view }: { label?: string; p: number; view: V }) {
  return (
    <>
      <span className="max-w-16 truncate pr-1 text-left text-xs font-semibold text-ink-700">{label}</span>
      {Array.from({ length: 9 }, (_, i) => {
        const r = view.history[i];
        if (!r) return <span key={i} className="mx-auto h-7 w-5 rounded border border-dashed border-paper-400" />;
        const won = r.winner === p;
        return (
          <span key={i} className="relative mx-auto">
            <Tile colour={r.colours[p]} value={r.tiles[p]} size="xs" />
            {won && <span className="absolute -right-1 -top-1 size-2.5 rounded-full bg-gold-400 ring-1 ring-ink-900/40" title="won" />}
          </span>
        );
      })}
    </>
  );
}
