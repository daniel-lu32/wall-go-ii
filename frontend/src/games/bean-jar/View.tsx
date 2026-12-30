"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, Pips, SideList, Status, Stepper, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { Bean, Jar, TEAM_COLOURS, TEAM_NAMES } from "./Bean";

type V = {
  round: number;
  team: number[];
  points: number[];
  target: number;
  history: { round: number; winner: number | null; told: number }[];
  dropped: number[];
  myBeans: number | null;
  myDrop: number | null;
  mySpent: number[] | null;
  beans: number[] | null;
  spent: number[][] | null;
  myTeam: number | null;
};

export default function BeanJarView({ view, seat, room, act }: ViewProps<V>) {
  const [k, setK] = useState(0);
  const waiting = seat !== null && !view.finished && !view.dropped.includes(seat);
  const turnSecs = Number(room.opts.turn ?? 0);
  useEffect(() => setK(0), [view.round]);
  useSoundOn(view.history.length, "chip");
  useSoundOn(waiting ? view.round : null, "turn", waiting);

  const startBeans = Number(room.opts.beans ?? 10);
  const status = view.finished
    ? view.points[0] === view.points[1]
      ? "Neither team pulled ahead."
      : `${TEAM_NAMES[view.points[0] > view.points[1] ? 0 : 1]} wins the jar.`
    : waiting
      ? "Drop beans in your team's jar, or hold on to them."
      : `Waiting for ${view.team.length - view.dropped.length} more…`;

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>Round {view.round}</span>
          <span>First to {view.target}</span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {[0, 1].map((t) => (
            <div key={t} className={`rounded-2xl border p-3 ${view.myTeam === t ? "border-gold-300/70 bg-gold-300/5" : "border-gold-500/20 bg-oxblood-950/30"}`}>
              <div className="flex items-center gap-3">
                <Jar team={t} fill={view.points[t] / view.target} size={64} />
                <div>
                  <div className="font-display text-lg font-bold" style={{ color: t === 0 ? "#f1a097" : "#8fd6b5" }}>
                    {TEAM_NAMES[t]} {view.myTeam === t && <span className="text-xs text-gold-200">(yours)</span>}
                  </div>
                  <Pips n={view.points[t]} max={view.target} />
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {view.team.map((tm, i) =>
                  tm !== t ? null : (
                    <span key={i} className={`flex items-center gap-1.5 rounded-full px-2 py-1 text-xs ${view.dropped.includes(i) ? "bg-jade-500/20 text-gold-50" : "bg-black/20 text-gold-200/80"}`}>
                      <Avatar name={view.seats[i].name} bot={view.seats[i].bot} size={18} />
                      {i === seat ? "You" : view.seats[i].name}
                      {view.beans && <b className="ml-0.5">{view.beans[i]}</b>}
                    </span>
                  ),
                )}
              </div>
            </div>
          ))}
        </div>

        {seat !== null && view.myTeam !== null && (
          <div className="mt-4 flex flex-col items-center gap-1 text-sm text-gold-100">
            <div className="flex flex-wrap justify-center gap-0.5">
              {Array.from({ length: startBeans }, (_, i) => (
                <span key={i} className={i < (view.myBeans ?? 0) ? "" : "opacity-20"}>
                  <Bean team={view.myTeam!} size={20} />
                </span>
              ))}
            </div>
            <span>
              You have <b>{view.myBeans}</b> bean{view.myBeans === 1 ? "" : "s"}
              {view.myDrop !== null && view.myDrop !== undefined && !view.finished ? ` (dropping ${view.myDrop} this round)` : ""}
            </span>
          </div>
        )}

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={waiting} deadline={view.deadline} total={turnSecs} />

        {waiting && (
          <div className="mt-4 flex items-center justify-center gap-3">
            <Stepper value={k} min={0} max={view.myBeans ?? 0} onChange={setK} />
            <FeltButton onClick={() => act({ type: "drop", beans: k })}>{k === 0 ? "Drop nothing" : `Drop ${k}`}</FeltButton>
          </div>
        )}
      </Felt>

      <SideList title="The jars" className="lg:w-72">
        <ol className="space-y-1.5">
          {view.history.map((h, r) => (
            <li key={h.round} className="flex items-center gap-2 rounded-xl bg-paper-100 px-2 py-1.5 text-sm">
              <span className="w-6 text-ink-500">#{h.round}</span>
              {h.winner === null ? (
                <span className="text-ink-600">tie at {h.told}</span>
              ) : (
                <span>
                  <b style={{ color: TEAM_COLOURS[h.winner] }}>{TEAM_NAMES[h.winner]}</b> wins · loser used {h.told}
                </span>
              )}
              {view.mySpent?.[r] !== undefined && <span className="ml-auto text-xs text-ink-500">you −{view.mySpent[r]}</span>}
            </li>
          ))}
          {!view.history.length && <li className="text-sm text-ink-500">No rounds yet.</li>}
        </ol>
      </SideList>
    </div>
  );
}
