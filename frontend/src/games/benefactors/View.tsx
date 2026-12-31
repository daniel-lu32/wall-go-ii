"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { Crown, MiserMark } from "./Marks";

type V = {
  round: number;
  rounds: number;
  crowns: number[];
  misers: number[];
  pledged: number[];
  history: { round: number; top: number | null; misers: number[]; mine: number[] | null; bids: number[][] | null }[];
  purse: number | null;
  mine: number[] | null;
  purses: number[] | null;
  start: number;
  time: number;
};

function Stepper({ label, value, set, max }: { label: string; value: number; set: (v: number) => void; max: number }) {
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-2xl bg-paper-50 p-3 text-ink-900 shadow-inner">
      <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-ink-500">{label}</span>
      <div className="flex items-center gap-2">
        <button className="size-8 rounded-full bg-paper-200 text-lg font-bold hover:bg-paper-300 disabled:opacity-40" disabled={value <= 0} onClick={() => set(value - 1)}>
          −
        </button>
        <span className="w-12 text-center font-display text-3xl font-black">{value}</span>
        <button className="size-8 rounded-full bg-paper-200 text-lg font-bold hover:bg-paper-300 disabled:opacity-40" disabled={value >= max} onClick={() => set(value + 1)}>
          +
        </button>
      </div>
      <input type="range" min={0} max={Math.max(max, value)} value={value} onChange={(e) => set(Number(e.target.value))} className="w-36 accent-oxblood-700" aria-label={label} />
    </div>
  );
}

export default function BenefactorsView({ view, seat, act }: ViewProps<V>) {
  const playing = view.purse !== null;
  const purse = view.purse ?? 0;
  const [inv, setInv] = useState(0);
  const [don, setDon] = useState(0);
  useEffect(() => {
    setInv((v) => Math.min(v, purse));
    setDon((v) => Math.min(v, purse));
  }, [purse]);
  const pledged = view.mine !== null;
  const myTurn = playing && !pledged && !view.finished;
  useSoundOn(view.round, "turn", myTurn);
  useSoundOn(view.history.length, "chip");
  const name = (s: number) => (s === seat ? "You" : view.seats[s]?.name);
  const last = view.history[view.history.length - 1];
  const over = inv + don > purse;

  const status = (() => {
    if (view.finished) return "The gala is over.";
    if (!playing) return `Round ${view.round}: pledges are being made.`;
    if (pledged) return `Pledged ${view.mine![0]} invested, ${view.mine![1]} donated. Waiting for ${view.seats.length - view.pledged.length}…`;
    return "Split your pledge between investing and donating.";
  })();

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>
            round {view.round} / {view.rounds}
          </span>
          {playing && (
            <span className="font-display text-lg normal-case tracking-normal text-gold-100">
              purse {purse}
              <span className="text-sm text-gold-200/60"> / {view.start}</span>
            </span>
          )}
        </div>

        {myTurn && (
          <div className="mt-4 flex flex-col items-center gap-3">
            <div className="flex flex-wrap justify-center gap-3">
              <Stepper label="Invest" value={inv} set={setInv} max={purse - don} />
              <Stepper label="Donate" value={don} set={setDon} max={purse - inv} />
            </div>
            <FeltButton disabled={over} onClick={() => act({ type: "pledge", invest: inv, donate: don })}>
              Pledge {inv + don} ({purse - inv - don} left after)
            </FeltButton>
          </div>
        )}

        {last && (
          <div key={view.history.length} className="mt-5 flex flex-wrap items-center justify-center gap-3 rounded-2xl bg-black/20 p-3 animate-rise">
            <span className="text-[11px] uppercase tracking-[0.25em] text-gold-200/70">round {last.round}</span>
            <span className="inline-flex items-center gap-1.5 text-gold-100">
              <Crown size={22} /> {last.top === null ? "no crown (all matched)" : name(last.top)}
            </span>
            <span className="inline-flex items-center gap-1.5 text-gold-100/80">
              <MiserMark size={20} /> {last.misers.length ? last.misers.map(name).join(", ") : "nobody"}
            </span>
            {last.mine && (
              <span className="text-xs text-gold-200/60">
                you: {last.mine[0]} in, {last.mine[1]} given
              </span>
            )}
          </div>
        )}

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={myTurn} deadline={view.finished ? null : view.deadline} total={view.time} />
      </Felt>

      <div className="flex flex-col gap-4 lg:w-80">
        <SideList title="Reputations">
          <ul className="space-y-1.5">
            {view.seats
              .map((s, p) => ({ s, p }))
              .sort((a, b) => view.crowns[b.p] - view.crowns[a.p] || view.misers[a.p] - view.misers[b.p])
              .map(({ s, p }) => (
                <li key={p} className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ${p === seat ? "bg-gold-100/60" : "bg-paper-100"}`}>
                  <Avatar name={s.name} bot={s.bot} size={22} />
                  <span className="flex-1 truncate text-sm font-semibold text-ink-800">{name(p)}</span>
                  {!view.finished && <span className="text-xs text-ink-400">{view.pledged.includes(p) ? "pledged" : "…"}</span>}
                  <span className="inline-flex items-center gap-0.5 text-sm font-bold text-ink-800">
                    <Crown size={16} dim={!view.crowns[p]} />
                    {view.crowns[p]}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-sm font-bold text-ink-600">
                    <MiserMark size={16} dim={!view.misers[p]} />
                    {view.misers[p]}
                  </span>
                  {view.purses && <span className="w-8 text-right text-xs text-ink-500">{view.purses[p]}</span>}
                </li>
              ))}
          </ul>
        </SideList>
        {view.finished && view.history.length > 0 && view.history[0].bids && (
          <SideList title="Every pledge">
            <div className="overflow-x-auto text-xs">
              <table className="w-full text-ink-700">
                <thead>
                  <tr>
                    <th className="text-left font-semibold">round</th>
                    {view.seats.map((s, p) => (
                      <th key={p} className="px-1 font-semibold">
                        {name(p)?.slice(0, 5)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {view.history.map((h) => (
                    <tr key={h.round}>
                      <td>{h.round}</td>
                      {h.bids!.map(([i, d], p) => (
                        <td key={p} className={`px-1 text-center ${h.top === p ? "font-bold text-oxblood-800" : ""}`}>
                          {i}/{d}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-1 text-ink-400">invested / donated</p>
            </div>
          </SideList>
        )}
      </div>
    </div>
  );
}
