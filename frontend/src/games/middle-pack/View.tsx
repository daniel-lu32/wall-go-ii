"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { ROLE_ICON } from "./roles";

type Step = { seat: number; card: number; from: number; to: number; power: string | null; notes: string[] };
type V = {
  track: number;
  turn: number;
  pos: number[];
  roles: string[];
  about: Record<string, [string, string]>;
  used: boolean[];
  frozen: boolean[];
  hands: number[][];
  order: number[];
  picked: number[];
  next: number;
  log: { turn: number; steps: Step[] }[];
  me: { pick: { card: number; power?: boolean; target?: number } | null } | null;
  time: number;
};

const th = (k: number) => (k % 100 >= 11 && k % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][k % 10] ?? "th");

export default function MiddlePackView({ view, seat, act }: ViewProps<V>) {
  const [card, setCard] = useState<number | null>(null);
  const [power, setPower] = useState(false);
  const [target, setTarget] = useState<number | null>(null);
  useEffect(() => {
    setCard(null);
    setPower(false);
    setTarget(null);
  }, [view.turn]);
  const n = view.seats.length;
  const name = (s: number) => (s === seat ? "You" : view.seats[s]?.name);
  const done = (p: number) => view.order.includes(p);
  const running = seat !== null && !done(seat) && !view.finished;
  const picked = view.me?.pick ?? null;
  const role = seat !== null ? view.roles[seat] : null;
  const active = role ? view.about[role][0] === "active" && !view.used[seat!] : false;
  const targeted = role === "swapper" || role === "jailer" || role === "thief";
  const ready = card !== null && (!power || !targeted || target !== null);
  const last = view.log[view.log.length - 1];
  const middle = (n + 1) / 2;
  useSoundOn(view.turn, "flip");
  useSoundOn(running && !picked ? view.turn : null, "turn", running && !picked);

  const status = view.finished
    ? `Finish order: ${view.order.map(name).join(", ")}.`
    : !running
      ? "You've finished. Watch the rest come home."
      : picked
        ? `Locked in ${picked.card}${picked.power ? " + power" : ""}. Waiting for ${n - view.order.length - view.picked.length}…`
        : "Pick a card for this turn.";

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>turn {view.turn}</span>
          <span>
            the middle: {Number.isInteger(middle) ? `${middle}${th(middle)}` : `${Math.floor(middle)}${th(Math.floor(middle))}–${Math.ceil(middle)}${th(Math.ceil(middle))}`} place
          </span>
        </div>
        <div className="mt-3 space-y-1.5 rounded-2xl bg-[#1f2a22] p-3 shadow-inner ring-1 ring-black/40">
          {view.seats.map((s, p) => {
            const at = Math.min(view.pos[p], view.track);
            const fin = view.order.indexOf(p);
            const moved = last?.steps.find((x) => x.seat === p);
            return (
              <div key={p} className="flex items-center gap-2">
                <span className="w-24 truncate text-xs text-gold-100/85" title={view.roles[p]}>
                  {ROLE_ICON[view.roles[p]]} {name(p)}
                </span>
                <div className="relative h-7 flex-1 rounded-full bg-[#2e3d31]">
                  {Array.from({ length: view.track / 5 - 1 }, (_, i) => (
                    <span key={i} className="absolute top-1/2 h-3 w-px -translate-y-1/2 bg-white/15" style={{ left: `${((i + 1) * 5 * 100) / view.track}%` }} />
                  ))}
                  <span className="absolute right-1 top-1/2 -translate-y-1/2 text-sm">🏁</span>
                  <span className="absolute top-0.5 transition-[left] duration-700 ease-out" style={{ left: `calc(${(at / view.track) * 100}% - ${(at / view.track) * 24}px)` }}>
                    <Avatar name={s.name} bot={s.bot} size={24} />
                  </span>
                </div>
                <span className="w-14 text-right text-xs text-gold-200/80">
                  {fin >= 0 ? (
                    <b className={Math.abs(fin + 1 - middle) < 1 ? "text-jade-400" : "text-gold-200"}>
                      {fin + 1}
                      {th(fin + 1)}
                    </b>
                  ) : (
                    <>
                      {at}
                      {moved && <b className="text-gold-300"> {moved.to - moved.from >= 0 ? "+" : ""}{moved.to - moved.from}</b>}
                    </>
                  )}
                </span>
              </div>
            );
          })}
        </div>

        {running && seat !== null && (
          <div className="mt-4 flex flex-col items-center gap-3">
            <div className="flex gap-2">
              {[1, 2, 3, 4].map((c) => {
                const have = view.hands[seat].filter((x) => x === c).length;
                const chosen = picked ? picked.card === c : card === c;
                return (
                  <button
                    key={c}
                    disabled={!have || !!picked}
                    onClick={() => setCard(c)}
                    className={`relative flex h-16 w-12 items-center justify-center rounded-xl font-display text-3xl font-bold shadow transition ${chosen ? "-translate-y-2 bg-gold-300 text-ink-950 ring-2 ring-gold-100" : "bg-paper-50 text-oxblood-800 hover:-translate-y-1"} disabled:translate-y-0 disabled:opacity-30`}
                  >
                    {c}
                    {have > 1 && <span className="absolute -right-1 -top-1 rounded-full bg-oxblood-700 px-1 text-[10px] text-paper-50">×{have}</span>}
                  </button>
                );
              })}
            </div>
            {active && !picked && (
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button onClick={() => setPower((x) => !x)} className={`rounded-full px-3 py-1 text-sm font-semibold ${power ? "bg-garnet-500 text-paper-50" : "bg-black/25 text-gold-100 hover:bg-black/40"}`}>
                  {ROLE_ICON[role!]} {power ? "Power on" : "Use my power"}
                </button>
                {power &&
                  targeted &&
                  view.seats.map((s, p) =>
                    p === seat || done(p) ? null : (
                      <button key={p} onClick={() => setTarget(p)} className={`rounded-full px-2.5 py-1 text-xs ${target === p ? "bg-gold-300 font-bold text-ink-950" : "bg-black/25 text-gold-100"}`}>
                        {s.name}
                      </button>
                    ),
                  )}
              </div>
            )}
            {picked ? (
              <FeltButton tone="ghost" className="h-9 px-4 text-sm" onClick={() => act({ type: "unpick" })}>
                Change
              </FeltButton>
            ) : (
              <FeltButton className="h-9 px-4 text-sm" disabled={!ready} onClick={() => act({ type: "pick", card, ...(power ? { power: true, ...(targeted ? { target } : {}) } : {}) })}>
                Lock in
              </FeltButton>
            )}
          </div>
        )}

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={running && !picked} deadline={view.finished ? null : view.deadline} total={view.time} />
      </Felt>

      <div className="flex flex-col gap-4 lg:w-80">
        <SideList title="Roles">
          <ul className="space-y-1.5">
            {view.seats.map((s, p) => {
              const r = view.roles[p];
              const [kind, text] = view.about[r];
              return (
                <li key={p} className={`rounded-xl px-2 py-1.5 ${p === seat ? "bg-gold-100/60" : "bg-paper-100"}`}>
                  <div className="flex items-center gap-1.5 text-sm">
                    <span>{ROLE_ICON[r]}</span>
                    <b className="capitalize text-ink-800">{r}</b>
                    <span className="truncate text-ink-500">· {name(p)}</span>
                    <span className="ml-auto text-xs text-ink-400">{view.hands[p].join(" ")}</span>
                  </div>
                  <p className={`text-[11px] leading-snug ${kind === "active" && view.used[p] ? "text-ink-300 line-through" : "text-ink-600"}`}>{text}</p>
                </li>
              );
            })}
          </ul>
        </SideList>
        {last && (
          <SideList title={`Turn ${last.turn}`}>
            <ul className="space-y-1 text-xs text-ink-700">
              {last.steps.map((st) => (
                <li key={st.seat} className="rounded-lg bg-paper-100 px-2 py-1">
                  <b>{name(st.seat)}</b> played {st.card}
                  {st.power && ` + ${st.power}`}: {st.from}→{st.to}
                  {st.notes.length > 0 && <span className="text-ink-500"> ({st.notes.join(", ")})</span>}
                </li>
              ))}
            </ul>
          </SideList>
        )}
      </div>
    </div>
  );
}
