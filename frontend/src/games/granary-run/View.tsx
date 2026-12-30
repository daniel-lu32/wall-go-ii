"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, Stepper, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { Loaf, Ticket } from "./Loaf";

type V = {
  round: number;
  rounds: number;
  lands: { id: string; loaves: number }[];
  history: { round: number; tickets: number[]; share: number[] }[];
  sent: number[];
  myTickets: number | null;
  myBread: number | null;
  myBought: number | null;
  myOrders: number[][] | null;
  myOrder: number[] | null;
  extra: boolean;
  scores: number[] | null;
  allOrders: number[][][] | null;
};

const LAND_NAMES = ["The Valley", "The Ridge"];

export default function GranaryRunView({ view, seat, room, act }: ViewProps<V>) {
  const [order, setOrder] = useState([0, 0]);
  const waiting = seat !== null && !view.finished && !view.sent.includes(seat);
  const turnSecs = Number(room.opts.turn ?? 0);
  const have = view.myTickets ?? 0;
  const maxPer = view.extra ? have + 6 : have;
  const total = order[0] + order[1];
  const extra = Math.max(0, total - have);
  useEffect(() => setOrder([0, 0]), [view.round]);
  useSoundOn(view.history.length, "chip");
  useSoundOn(waiting ? view.round : null, "turn", waiting);

  const status = view.finished
    ? "The harvest is over."
    : waiting
      ? "Send your tickets for this round. Nobody will know where they went."
      : `Waiting for ${view.seats.length - view.sent.length} more player${view.seats.length - view.sent.length === 1 ? "" : "s"}…`;

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>
            Round {view.round} of {view.rounds}
          </span>
          {seat !== null && (
            <span className="flex items-center gap-2 normal-case tracking-normal text-gold-100">
              <Ticket /> {have} left · <Loaf size={18} /> {view.myBread}
              {view.myBought ? ` (−${view.myBought} for extras)` : ""}
            </span>
          )}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {view.lands.map((land, k) => (
            <div key={land.id} className={`rounded-2xl p-4 ${k === 0 ? "bg-[linear-gradient(160deg,rgb(110_122_47/.45),rgb(61_19_15/.4))]" : "bg-[linear-gradient(160deg,rgb(122_90_72/.45),rgb(61_19_15/.4))]"}`}>
              <div className="flex items-baseline justify-between">
                <h3 className="font-display text-xl font-bold text-gold-100">{LAND_NAMES[k]}</h3>
                <span className="text-xs text-gold-200/80">{land.loaves} loaves a round</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {Array.from({ length: land.loaves }, (_, i) => (
                  <Loaf key={i} size={34} />
                ))}
              </div>
              {waiting && (
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-xs uppercase tracking-widest text-gold-200/80">your tickets</span>
                  <Stepper value={order[k]} min={0} max={Math.max(0, maxPer - order[1 - k])} onChange={(v) => setOrder((o) => o.map((x, j) => (j === k ? v : x)))} />
                </div>
              )}
              {!waiting && view.myOrder && <p className="mt-3 text-sm text-gold-100/90">You sent {view.myOrder[k]} here.</p>}
            </div>
          ))}
        </div>

        <div className="mt-4 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={waiting} deadline={view.deadline} total={turnSecs} />

        {waiting && (
          <div className="mt-4 flex flex-col items-center gap-1">
            <FeltButton onClick={() => act({ type: "send", valley: order[0], ridge: order[1] })}>
              {total === 0 ? "Stay home this round" : `Send ${total} ticket${total === 1 ? "" : "s"}`}
            </FeltButton>
            {extra > 0 && <span className="text-xs text-garnet-300">{extra} extra ticket{extra === 1 ? "" : "s"}: −{extra} loaf at the end</span>}
          </div>
        )}

        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {view.seats.map((s, i) => (
            <div key={i} className={`flex items-center gap-1.5 rounded-full px-2 py-1 text-xs ${view.sent.includes(i) ? "bg-jade-500/20 text-gold-50" : "bg-oxblood-950/40 text-gold-200/70"}`}>
              <Avatar name={s.name} bot={s.bot} size={20} />
              {i === seat ? "You" : s.name}
              {view.scores ? <b className="ml-1">{view.scores[i]}</b> : view.sent.includes(i) ? " ✓" : ""}
            </div>
          ))}
        </div>
      </Felt>

      <SideList title="Harvests" className="lg:w-72">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wider text-ink-500">
              <th className="py-1">#</th>
              <th>Valley</th>
              <th>Ridge</th>
              <th className="text-right">You</th>
            </tr>
          </thead>
          <tbody>
            {view.history.map((h, r) => {
              const mine = view.myOrders?.[r];
              const got = mine ? mine[0] * h.share[0] + mine[1] * h.share[1] : null;
              return (
                <tr key={h.round} className="border-t border-paper-300">
                  <td className="py-1.5 text-ink-500">{h.round}</td>
                  <td>
                    {h.tickets[0]} <span className="text-xs text-ink-500">×{h.share[0]}</span>
                  </td>
                  <td>
                    {h.tickets[1]} <span className="text-xs text-ink-500">×{h.share[1]}</span>
                  </td>
                  <td className="text-right font-semibold">{got !== null ? `+${got}` : ""}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!view.history.length && <p className="mt-2 text-sm text-ink-500">Tickets per land, and loaves per ticket, appear here.</p>}
      </SideList>
    </div>
  );
}
