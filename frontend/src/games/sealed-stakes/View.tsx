"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import { Tile, tileColour, type TileColour } from "../monochrome/Tile";
import type { ViewProps } from "../types";

type Round = { round: number; colours: TileColour[]; bets: number[]; how: "even" | "call" | "fold"; tiles: number[] | null; winner: number | null; pot: number; folder?: number };
type V = {
  phase: "plan" | "decide" | "reveal";
  round: number;
  rounds: number;
  chips: number;
  bank: number[];
  left: number[];
  sealed: boolean[];
  current: { round: number; colours: TileColour[]; bets: number[]; lower: number; diff: number } | null;
  history: Round[];
  me: { order: number[] | null; stakes: number[] | null; room: number; tile: number | null } | null;
  reveal: number[][] | null;
  plan: number;
  time: number;
};

function quickPlan(): { order: number[]; stakes: number[] } {
  const order = Array.from({ length: 10 }, (_, i) => i).sort(() => Math.random() - 0.5);
  const w = order.map((t) => 0.6 + t * 0.55 + Math.random() * 1.5);
  const total = w.reduce((a, b) => a + b, 0);
  const raw = w.map((x) => (x / total) * 20);
  const stakes = raw.map((x) => 1 + Math.floor(x));
  const rem = 30 - stakes.reduce((a, b) => a + b, 0);
  [...raw.keys()].sort((a, b) => (raw[b] % 1) - (raw[a] % 1)).slice(0, rem).forEach((i) => stakes[i]++);
  return { order, stakes };
}

function Stake({ n, tone = "gold", strike }: { n: number | string; tone?: "gold" | "garnet" | "dim"; strike?: boolean }) {
  const cls = tone === "gold" ? "bg-gold-300 text-ink-950" : tone === "garnet" ? "bg-garnet-500 text-paper-50" : "bg-black/25 text-gold-100/60";
  return <span className={`inline-flex h-5 min-w-6 items-center justify-center rounded-full px-1 text-[11px] font-bold ${cls} ${strike ? "line-through opacity-60" : ""}`}>{n}</span>;
}

export default function SealedStakesView({ view, seat, act }: ViewProps<V>) {
  const me = view.me;
  const them = seat === null ? 1 : 1 - seat;
  const mine = seat ?? 0;
  const [order, setOrder] = useState<(number | null)[]>(Array(10).fill(null));
  const [stakes, setStakes] = useState<number[]>(Array(10).fill(3));
  const [slot, setSlot] = useState<number | null>(null);
  const planning = !!me && view.phase === "plan" && !me.order && !view.finished;
  const deciding = !!me && view.current?.lower === seat && !view.finished;
  useSoundOn(view.round, "flip", view.phase === "reveal");
  useSoundOn(deciding ? view.round : null, "turn", deciding);
  useEffect(() => {
    if (me?.order && me.stakes) {
      setOrder(me.order);
      setStakes(me.stakes);
    }
  }, [me?.order?.join(), me?.stakes?.join()]);

  const placed = new Set(order.filter((t): t is number => t !== null));
  const sum = stakes.reduce((a, b) => a + b, 0);
  const ready = placed.size === 10 && sum === view.chips;
  const place = (t: number) => {
    const i = slot !== null && order[slot] === null ? slot : order.indexOf(null);
    if (i < 0) return;
    setOrder((o) => o.map((x, k) => (k === i ? t : x)));
    setSlot(null);
  };
  const bump = (i: number, d: number) => setStakes((s) => s.map((x, k) => (k === i ? Math.max(1, x + d) : x)));
  const name = (p: number) => (p === seat ? "You" : view.seats[p]?.name);

  const status = (() => {
    if (view.finished) {
      const [a, b] = [view.bank[mine], view.bank[them]];
      return seat === null ? `${view.bank[0]}–${view.bank[1]}.` : a === b ? `A draw, ${a} chips each.` : a > b ? `You win, ${a} to ${b}.` : `You lose, ${a} to ${b}.`;
    }
    if (view.phase === "plan") return planning ? "Order your tiles and place all 30 chips." : view.sealed[them] ? "Both plans are in." : "Plan sealed. Waiting for your opponent…";
    if (view.phase === "reveal") return `Round ${view.round} is settled.`;
    if (deciding) return `Their stake is ${view.current!.diff} higher. Call or fold?`;
    return `${view.seats[view.current!.lower].name} is deciding whether to call.`;
  })();

  // one column per round, for a player
  const cell = (p: number, i: number) => {
    const h = view.history[i];
    const cur = view.current && view.current.round === i + 1 ? view.current : null;
    const myRow = p === seat;
    const revealed = view.reveal?.[p]?.[i];
    if (h) {
      const tile = h.tiles ? h.tiles[p] : revealed ?? null;
      const won = h.winner === p;
      return (
        <div className="flex flex-col items-center gap-1">
          <Tile colour={h.colours[p]} value={myRow ? (me?.order?.[i] ?? tile) : tile} size="sm" dim={h.how === "fold" && h.folder === p} />
          <Stake n={h.bets[p]} tone={won ? "gold" : "dim"} />
        </div>
      );
    }
    if (cur) {
      return (
        <div className="flex flex-col items-center gap-1">
          <Tile colour={cur.colours[p]} value={myRow ? (me?.order?.[i] ?? null) : null} size="sm" selected />
          <Stake n={cur.bets[p]} tone="garnet" />
        </div>
      );
    }
    if (myRow && me?.order) {
      return (
        <div className="flex flex-col items-center gap-1 opacity-70">
          <Tile colour={tileColour(me.order[i])} value={me.order[i]} size="sm" />
          <Stake n={me.stakes?.[i] ?? "?"} tone="dim" />
        </div>
      );
    }
    if (revealed !== undefined && revealed !== null) {
      return (
        <div className="flex flex-col items-center gap-1">
          <Tile colour={tileColour(revealed)} value={revealed} size="sm" />
          <Stake n="·" tone="dim" />
        </div>
      );
    }
    return (
      <div className="flex flex-col items-center gap-1">
        <span className="h-11 w-8 rounded-md border border-dashed border-gold-200/25" />
        <Stake n="?" tone="dim" />
      </div>
    );
  };

  const row = (p: number) => (
    <div className="flex items-center gap-2">
      <div className="flex w-20 shrink-0 flex-col items-start gap-0.5">
        <span className="flex items-center gap-1.5 text-sm font-semibold text-gold-100">
          <Avatar name={view.seats[p].name} bot={view.seats[p].bot} size={18} />
          <span className="truncate">{name(p)}</span>
        </span>
        <span className="text-[10px] text-gold-200/60">won {view.bank[p]} · {view.left[p]} to stake</span>
      </div>
      <div className="grid flex-1 grid-cols-10 gap-1">
        {Array.from({ length: view.rounds }, (_, i) => (
          <div key={i} className={`flex justify-center rounded-lg py-1 ${view.current?.round === i + 1 ? "bg-gold-300/10" : ""}`}>
            {cell(p, i)}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          {view.phase === "plan" ? "sealing the plans" : `round ${view.round} of ${view.rounds}`}
        </div>

        {planning ? (
          <div className="mt-3">
            <div className="grid grid-cols-10 gap-1">
              {order.map((t, i) => (
                <div key={i} className="flex flex-col items-center gap-1">
                  <span className="text-[10px] text-gold-200/60">R{i + 1}</span>
                  {t === null ? (
                    <button
                      onClick={() => setSlot(i)}
                      className={`h-11 w-8 rounded-md border border-dashed ${slot === i ? "border-gold-300 bg-gold-300/10" : "border-gold-200/30"}`}
                      aria-label={`Round ${i + 1}: empty`}
                    />
                  ) : (
                    <Tile colour={tileColour(t)} value={t} size="sm" onClick={() => setOrder((o) => o.map((x, k) => (k === i ? null : x)))} label={`Take ${t} back`} />
                  )}
                  <button onClick={() => bump(i, 1)} className="h-5 w-7 rounded bg-black/25 text-xs text-gold-100 hover:bg-black/40" aria-label="More">
                    ▲
                  </button>
                  <Stake n={stakes[i]} />
                  <button onClick={() => bump(i, -1)} disabled={stakes[i] <= 1} className="h-5 w-7 rounded bg-black/25 text-xs text-gold-100 hover:bg-black/40 disabled:opacity-30" aria-label="Less">
                    ▼
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {Array.from({ length: 10 }, (_, t) => (
                <Tile key={t} colour={tileColour(t)} value={t} size="sm" dim={placed.has(t)} onClick={placed.has(t) ? undefined : () => place(t)} />
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <span className={`text-sm font-semibold ${sum === view.chips ? "text-jade-400" : "text-garnet-300"}`}>
                {sum}/{view.chips} chips placed
              </span>
              <FeltButton
                tone="ghost"
                className="h-9 px-3 text-sm"
                onClick={() => {
                  const q = quickPlan();
                  setOrder(q.order);
                  setStakes(q.stakes);
                }}
              >
                Quick plan
              </FeltButton>
              <FeltButton className="h-9 px-4 text-sm" disabled={!ready} onClick={() => act({ type: "plan", order, stakes })}>
                Seal my plan
              </FeltButton>
            </div>
          </div>
        ) : (
          <div className="mt-3 space-y-3 overflow-x-auto">
            {row(them)}
            <div className="h-px bg-gold-300/20" />
            {row(mine)}
          </div>
        )}

        {me && view.phase === "plan" && me.order && !view.sealed[them] && (
          <div className="mt-3 flex justify-center">
            <FeltButton tone="ghost" className="h-9 px-3 text-sm" onClick={() => act({ type: "unplan" })}>
              Unseal and change
            </FeltButton>
          </div>
        )}

        {deciding && view.current && (
          <div className="mt-4 flex flex-col items-center gap-2">
            <p className="text-sm text-gold-100/80">
              Your {view.current.colours[mine]} {me?.tile} against their {view.current.colours[them]} tile, staked {view.current.bets[them]} to your {view.current.bets[mine]}.
            </p>
            <div className="flex gap-3">
              <FeltButton disabled={(me?.room ?? 0) < view.current.diff} onClick={() => act({ type: "call" })}>
                Call (+{view.current.diff})
              </FeltButton>
              <FeltButton tone="ghost" onClick={() => act({ type: "fold" })}>
                Fold (lose {view.current.bets[mine]})
              </FeltButton>
            </div>
            {(me?.room ?? 0) < view.current.diff && <p className="text-xs text-garnet-300">You can't cover the difference.</p>}
          </div>
        )}

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={planning || deciding} deadline={view.finished || view.phase === "reveal" ? null : view.deadline} total={view.phase === "plan" ? view.plan : view.time} />
      </Felt>

      <div className="flex flex-col gap-4 lg:w-72">
        <SideList title="Chips won">
          <ul className="space-y-1.5">
            {[mine, them].map((p) => (
              <li key={p} className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ${p === seat ? "bg-gold-100/60" : "bg-paper-100"}`}>
                <Avatar name={view.seats[p].name} bot={view.seats[p].bot} size={22} />
                <span className="flex-1 truncate text-sm font-semibold text-ink-800">{name(p)}</span>
                <span className="text-xs text-ink-500">{view.left[p]} to stake</span>
                <b className="w-7 text-right font-display text-lg text-oxblood-800">{view.bank[p]}</b>
              </li>
            ))}
          </ul>
        </SideList>
        {view.history.length > 0 && (
          <SideList title="Rounds">
            <ul className="space-y-1 text-xs text-ink-700">
              {[...view.history].reverse().map((h) => (
                <li key={h.round} className="flex items-center justify-between rounded-lg bg-paper-100 px-2 py-1">
                  <span className="font-semibold">R{h.round}</span>
                  <span className="text-ink-500">{h.how === "even" ? "even stakes" : h.how === "call" ? "called" : `${name(h.folder!)} folded`}</span>
                  <span className="font-semibold">{h.winner === null ? "tie" : `${name(h.winner)} +${h.pot}`}</span>
                </li>
              ))}
            </ul>
          </SideList>
        )}
      </div>
    </div>
  );
}
