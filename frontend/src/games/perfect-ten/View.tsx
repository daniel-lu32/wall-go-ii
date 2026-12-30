"use client";

import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { Cube, ExprTile } from "./Tile";

type Sale = { lot: number; winner: number | null; bids: { seat: number; cube: number }[]; void: boolean };
type V = {
  lots: string[][];
  lot: number | null;
  bids: { seat: number; cube: number }[];
  high: number;
  leader: number | null;
  exprs: string[][];
  values: string[];
  cubes: number[];
  myCubes: number[] | null;
  canBid: boolean;
  fits: boolean;
  sales: Sale[];
  winner: number | null;
  window: number;
};

export default function PerfectTenView({ view, seat, act }: ViewProps<V>) {
  const lot = view.lot !== null ? view.lots[view.lot] : null;
  useSoundOn(view.bids.length, "chip");
  useSoundOn(view.lot, "flip");
  const name = (i: number) => (i === seat ? "You" : view.seats[i]?.name);

  const status = (() => {
    if (view.finished) return view.winner !== null ? `${name(view.winner)} made exactly ten!` : "Nobody hit ten. Closest wins.";
    if (seat === null) return view.leader !== null ? `${name(view.leader)} leads with ${view.high}` : "Waiting for an opening bid";
    if (!view.fits) return "This lot doesn't fit your equation: numbers and signs must alternate.";
    if (view.leader === seat) return `You lead with ${view.high}. Hold your nerve…`;
    if (view.canBid) return view.leader !== null ? `Beat ${view.high}, match it to void the lot, or pass.` : "Open the bidding, or pass.";
    return "You can't outbid this one.";
  })();

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex gap-1 overflow-x-auto pb-2 scrollbar-thin">
          {view.lots.map((l, i) => {
            const sale = view.sales.find((s) => s.lot === i);
            const now = i === view.lot;
            return (
              <div key={i} className={`flex shrink-0 flex-col items-center gap-0.5 rounded-lg px-1 py-1 ${now ? "bg-gold-300/25 ring-1 ring-gold-300" : sale || (view.lot !== null && i < view.lot) ? "opacity-40" : ""}`}>
                <div className="flex gap-0.5">
                  {l.map((t, k) => (
                    <ExprTile key={k} t={t} size="sm" />
                  ))}
                </div>
                <span className="text-[9px] text-gold-200/70">{sale ? (sale.void ? "void" : sale.winner !== null ? view.seats[sale.winner]?.name.split(" ")[0] : "unsold") : i + 1}</span>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-col items-center gap-3 sm:flex-row sm:justify-center sm:gap-8">
          {lot ? (
            <div key={view.lot} className="flex flex-col items-center gap-2 animate-pop">
              <span className="whitespace-nowrap text-[11px] uppercase tracking-[0.25em] text-gold-200/70">on the block · lot {(view.lot ?? 0) + 1}</span>
              <div className="flex gap-1.5">
                {lot.map((t, k) => (
                  <ExprTile key={k} t={t} size="lg" />
                ))}
              </div>
            </div>
          ) : null}
          {lot && (
            <div className="flex min-w-40 flex-col items-center gap-1 rounded-2xl bg-oxblood-950/45 p-3">
              <span className="text-[11px] uppercase tracking-[0.25em] text-gold-200/70">top bid</span>
              <span className="font-display text-4xl font-black text-gold-100">{view.high || "—"}</span>
              <span className="text-xs text-gold-200/80">{view.leader !== null ? name(view.leader) : "no bids yet"}</span>
              <div className="mt-1 flex flex-wrap justify-center gap-1">
                {view.bids.map((b, i) => (
                  <span key={i} className="rounded bg-black/25 px-1.5 text-[10px] text-gold-200/80">
                    {view.seats[b.seat]?.name.split(" ")[0]} {b.cube}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={view.canBid && !view.finished} deadline={view.deadline} total={view.bids.length ? view.window : view.window + 4} />

        {view.myCubes && !view.finished && (
          <div className="mt-4 flex flex-col items-center gap-2">
            <div className="flex flex-wrap justify-center gap-1.5">
              {Array.from({ length: 10 }, (_, k) => k + 1).map((n) => {
                const have = view.myCubes!.includes(n);
                return (
                  <Cube
                    key={n}
                    n={n}
                    spent={!have}
                    onClick={have ? () => act({ type: "bid", cube: n }) : undefined}
                    disabled={!view.canBid || n < view.high}
                  />
                );
              })}
            </div>
            {view.canBid && (
              <FeltButton tone="ghost" onClick={() => act({ type: "pass" })}>
                Pass
              </FeltButton>
            )}
          </div>
        )}
      </Felt>

      <SideList title="Equations" className="lg:w-80">
        <ul className="space-y-2">
          {view.exprs.map((e, i) => (
            <li key={i} className={`rounded-xl p-2 ${view.winner === i ? "bg-gold-300/40" : "bg-paper-100"}`}>
              <div className="mb-1 flex items-center gap-2 text-sm">
                <Avatar name={view.seats[i].name} bot={view.seats[i].bot} size={20} />
                <span className="font-semibold text-ink-800">{name(i)}</span>
                <span className="ml-auto text-xs text-ink-500">{view.cubes[i]} cubes</span>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {e.length ? e.map((t, k) => <ExprTile key={k} t={t} size="sm" />) : <span className="text-xs italic text-ink-400">nothing yet</span>}
                <span className="ml-1 font-display text-sm font-bold text-ink-700">= {view.values[i]}</span>
              </div>
            </li>
          ))}
        </ul>
      </SideList>
    </div>
  );
}
