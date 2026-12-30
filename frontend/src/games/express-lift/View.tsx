"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { CREW_TINT, OWNER_TINT, Tower } from "./Tower";

type Tip = { floor: number; owner: number; value: number };
type V = {
  phase: "place" | "ride";
  top: number;
  shafts: number[][];
  crews: number[][];
  crewNames: string[];
  cars: number[];
  tips: Tip[];
  left: Record<string, number> | null;
  ready: number[];
  round: number;
  rounds: number;
  pressed: number[];
  myPress: number | null;
  points: number[];
  history: { round: number; moves: number[]; rides: (number[] | null)[]; cars: number[]; paid: Tip[] }[];
  topped: number[];
  bonus: number;
  times: { place: number; turn: number };
};

export default function ExpressLiftView({ view, seat, act }: ViewProps<V>) {
  const [value, setValue] = useState(1);
  const name = (i: number) => (i === seat ? "You" : view.seats[i]?.name);
  const myCrew = seat !== null ? view.crews.findIndex((c) => c.includes(seat)) : -1;
  const left = view.left ?? { "1": 0, "2": 0 };
  const placing = view.phase === "place" && seat !== null && !view.ready.includes(seat);
  const mustPress = view.phase === "ride" && seat !== null && view.myPress === null && !view.finished;
  const last = view.history[view.history.length - 1];
  useSoundOn(view.round, "turn", mustPress);
  useSoundOn(last?.paid.length ? view.round : null, "chip");
  const myTips = view.tips.filter((t) => t.owner === seat);
  const pick = left[String(value)] ? value : left["1"] ? 1 : 2;

  const status = (() => {
    if (view.finished) {
      const best = Math.max(...view.points);
      const winners = view.points.map((p, i) => (p === best ? i : -1)).filter((i) => i >= 0);
      return `${winners.map(name).join(" & ")} ${winners.length === 1 && winners[0] !== seat ? "wins" : "win"} with ${best} points.`;
    }
    if (view.phase === "place") return placing ? `Leave your tips: tap floors (${left["1"]}×1 and ${left["2"]}×2 left).` : "Tips locked. Waiting for the others…";
    if (mustPress) return `Round ${view.round}: push Go or Hold.`;
    return `You pushed ${view.myPress ? "Go" : "Hold"}. Waiting for ${view.seats.length - view.pressed.length} more…`;
  })();

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>{view.phase === "place" ? "tips go down first" : `round ${view.round} / ${view.rounds}`}</span>
          {myCrew >= 0 && (
            <span className="flex items-center gap-1.5">
              <span className="inline-block size-3 rounded-sm" style={{ background: CREW_TINT[myCrew] }} />
              {view.crewNames[myCrew]} crew
            </span>
          )}
        </div>
        <div className="mt-3">
          <Tower
            top={view.top}
            shafts={view.shafts}
            cars={view.cars}
            tips={view.tips}
            me={seat}
            onFloor={placing && (left["1"] || left["2"]) ? (f) => act({ type: "place", floor: f, value: pick }) : undefined}
            pulse={last ? last.paid.map((t) => t.floor) : []}
          />
        </div>

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={placing || mustPress} deadline={view.deadline} total={view.phase === "place" ? view.times.place : view.times.turn} />

        {placing && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            {[1, 2].map((v) => (
              <button
                key={v}
                disabled={!left[String(v)]}
                onClick={() => setValue(v)}
                className={`rounded-full px-3 py-1.5 text-xs font-bold uppercase tracking-wider disabled:opacity-35 ${pick === v ? "bg-gold-300 text-ink-950" : "bg-black/25 text-gold-100"}`}
              >
                {v}-point tip · {left[String(v)]} left
              </button>
            ))}
            <FeltButton tone="ghost" className="h-9 px-3 text-sm" disabled={!left["1"] && !left["2"]} onClick={() => act({ type: "scatter" })}>
              Scatter the rest
            </FeltButton>
            <FeltButton className="h-9 px-3 text-sm" disabled={!!(left["1"] || left["2"])} onClick={() => act({ type: "ready" })}>
              Lock in
            </FeltButton>
          </div>
        )}
        {placing && myTips.length > 0 && (
          <div className="mt-3 flex flex-wrap justify-center gap-1.5">
            {Array.from(new Set(myTips.map((t) => t.floor)))
              .sort((a, b) => a - b)
              .map((f) => (
                <button key={f} onClick={() => act({ type: "remove", floor: f })} className="rounded-full bg-black/25 px-2 py-0.5 text-xs text-gold-100 hover:bg-garnet-700" title="Take back a tip">
                  floor {f}: {myTips.filter((t) => t.floor === f).map((t) => t.value).join("+")} ×
                </button>
              ))}
          </div>
        )}
        {view.phase === "place" && seat !== null && view.ready.includes(seat) && (
          <div className="mt-3 text-center">
            <button className="text-xs font-bold uppercase tracking-wider text-gold-200/70 hover:text-gold-200" onClick={() => act({ type: "ready", value: false })}>
              Unlock to change your tips
            </button>
          </div>
        )}

        {mustPress && (
          <div className="mt-4 flex justify-center gap-3">
            <FeltButton tone="ghost" className="h-14 w-36 text-lg" onClick={() => act({ type: "press", value: 0 })}>
              Hold · 0
            </FeltButton>
            <FeltButton className="h-14 w-36 text-lg" onClick={() => act({ type: "press", value: 1 })}>
              Go · +1
            </FeltButton>
          </div>
        )}
      </Felt>

      <div className="flex flex-col gap-4 lg:w-80">
        <SideList title="Crews">
          <div className="space-y-3">
            {view.crews.map((crew, c) => (
              <div key={c}>
                <div className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-ink-500">
                  <span className="inline-block size-3 rounded-sm" style={{ background: CREW_TINT[c] }} />
                  {view.crewNames[c]} · floor {view.cars[c]}
                  {view.topped.includes(c) && <span className="text-gold-600">· top! +{view.bonus}</span>}
                </div>
                <ul className="space-y-1">
                  {crew.map((p) => (
                    <li key={p} className="flex items-center gap-2 rounded-lg bg-paper-100 px-2 py-1 text-sm text-ink-800">
                      <span className="inline-block size-2.5 rounded-full" style={{ background: OWNER_TINT[p % OWNER_TINT.length] }} />
                      <Avatar name={view.seats[p].name} bot={view.seats[p].bot} size={20} />
                      <span className="flex-1 truncate">{name(p)}</span>
                      {view.phase === "ride" && !view.finished && <span className="text-[10px] text-ink-400">{view.pressed.includes(p) ? "pushed" : "…"}</span>}
                      {view.phase === "place" && <span className="text-[10px] text-ink-400">{view.ready.includes(p) ? "ready" : "placing"}</span>}
                      <b className="w-6 text-right">{view.points[p]}</b>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </SideList>
        {view.history.length > 0 && (
          <SideList title="The ride so far">
            <ul className="space-y-1.5 text-sm text-ink-700">
              {[...view.history].reverse().slice(0, 6).map((h) => (
                <li key={h.round} className="rounded-lg bg-paper-100 px-2 py-1">
                  <span className="mr-1 text-xs text-ink-400">R{h.round}</span>
                  {h.moves.map((m, c) => (
                    <span key={c} className="mr-2">
                      <span className="mr-0.5 inline-block size-2 rounded-sm" style={{ background: CREW_TINT[c] }} />+{m}
                      {h.rides[c] ? (h.rides[c]![1] > h.rides[c]![0] ? " ⇧" : " ⇩") : ""} → {h.cars[c]}
                    </span>
                  ))}
                  {h.paid.length > 0 && <div className="text-xs text-ink-500">paid: {h.paid.map((t) => `${name(t.owner)} +${t.value}`).join(", ")}</div>}
                </li>
              ))}
            </ul>
          </SideList>
        )}
      </div>
    </div>
  );
}
