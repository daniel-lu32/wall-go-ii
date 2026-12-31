"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { Gavel, ROLE } from "./Court";

type Trial = { trial: number; foreman: number | null; jury: number[]; votes: boolean[]; seated: boolean; notGuilty?: number; forced?: boolean };
type V = {
  phase: "propose" | "approve" | "deliberate" | "accuse";
  trial: number;
  size: number;
  foreman: number;
  jury: number[];
  voted: number[];
  balloted: number[];
  guilty: number;
  acquitted: number;
  winAt: number;
  disbands: number;
  maxDisbands: number;
  sizes: number[];
  history: Trial[];
  accusers: number;
  accusing: boolean;
  accusedSoFar: number;
  me: { role: string; known: number[]; vote: boolean | null; ballot: boolean | null } | null;
  roles: string[] | null;
  winner: string | null;
  how: string;
  time: number;
};

export default function VerdictView({ view, seat, act }: ViewProps<V>) {
  const me = view.me;
  const [pick, setPick] = useState<number[]>([]);
  const [named, setNamed] = useState<number | null>(null);
  useEffect(() => setPick([]), [view.phase, view.foreman, view.trial]);
  const name = (s: number) => (s === seat ? "You" : view.seats[s]?.name);
  const role = me ? ROLE[me.role] : null;
  const isForeman = seat === view.foreman && view.phase === "propose" && !view.finished;
  const onJury = seat !== null && view.jury.includes(seat);
  const mustVote = !!me && view.phase === "approve" && me.vote === null && !view.finished;
  const mustBallot = !!me && view.phase === "deliberate" && onJury && me.ballot === null && !view.finished;
  const mustAccuse = view.accusing && !view.finished;
  const criminalSide = role?.side === "criminals";
  useSoundOn(view.phase + view.trial + view.foreman, "turn", isForeman || mustVote || mustBallot || mustAccuse);
  useSoundOn(view.guilty + view.acquitted, "flip");

  const toggle = (p: number) => setPick((s) => (s.includes(p) ? s.filter((x) => x !== p) : s.length < view.size ? [...s, p] : s));

  const status = (() => {
    if (view.finished) return view.how;
    switch (view.phase) {
      case "propose":
        return isForeman ? `You're the foreman: pick ${view.size} jurors.` : `${view.seats[view.foreman].name} is picking a jury of ${view.size}.`;
      case "approve":
        return mustVote ? "Seat this jury, or disband it?" : `Votes in: ${view.voted.length}/${view.seats.length}.`;
      case "deliberate":
        return mustBallot ? "You're on the jury. Your verdict?" : `The jury is out (${view.balloted.length}/${view.jury.length}).`;
      case "accuse":
        return mustAccuse ? (criminalSide ? "Name the citizens' Leader." : "Name the criminals' Boss.") : `The losing side is choosing whom to name (${view.accusedSoFar}/${view.accusers}).`;
    }
  })();
  const total = view.phase === "propose" || view.phase === "accuse" ? view.time * 2 : view.time;

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        {role && (
          <div className="flex items-start gap-3 rounded-2xl bg-oxblood-950/40 p-3">
            <span className="text-3xl">{role.icon}</span>
            <div className="min-w-0 flex-1">
              <div className="font-display text-lg font-bold text-gold-100">{role.label}</div>
              <p className="text-xs leading-relaxed text-gold-100/75">{role.blurb}</p>
              {me!.known.length > 0 && (
                <p className="mt-1 text-xs font-semibold text-garnet-300">
                  {me!.role === "leader" ? "Criminals you know: " : "Your fellow criminals: "}
                  {me!.known.map(name).join(", ")}
                </p>
              )}
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-center gap-6">
          <div className="flex items-center gap-1.5">
            {Array.from({ length: view.winAt }, (_, i) => (
              <Gavel key={i} kind="guilty" filled={i < view.guilty} />
            ))}
            <span className="ml-1 text-[10px] uppercase tracking-widest text-gold-200/70">guilty</span>
          </div>
          <div className="flex items-center gap-1.5">
            {Array.from({ length: view.winAt }, (_, i) => (
              <Gavel key={i} kind="acquit" filled={i < view.acquitted} />
            ))}
            <span className="ml-1 text-[10px] uppercase tracking-widest text-gold-200/70">not guilty</span>
          </div>
        </div>
        <div className="mt-2 flex items-center justify-center gap-1 text-[11px] text-gold-200/60">
          trial {Math.min(view.trial, 5)} · jury of {view.size} · disbanded
          {Array.from({ length: view.maxDisbands }, (_, i) => (
            <span key={i} className={`size-2 rounded-full ${i < view.disbands ? "bg-garnet-400" : "bg-black/30"}`} />
          ))}
        </div>

        {view.phase !== "propose" && view.jury.length > 0 && !view.finished && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {view.jury.map((p) => (
              <span key={p} className="flex items-center gap-1.5 rounded-full bg-paper-50 px-2.5 py-1 text-sm font-semibold text-ink-900 shadow">
                <Avatar name={view.seats[p].name} bot={view.seats[p].bot} size={20} />
                {name(p)}
                {view.phase === "deliberate" && view.balloted.includes(p) && <span className="text-xs text-ink-400">✓</span>}
              </span>
            ))}
          </div>
        )}

        {isForeman && (
          <div className="mt-4">
            <div className="flex flex-wrap justify-center gap-2">
              {view.seats.map((s, p) => (
                <button
                  key={p}
                  onClick={() => toggle(p)}
                  className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm ${pick.includes(p) ? "bg-gold-300 font-bold text-ink-950" : "bg-black/25 text-gold-100 hover:bg-black/40"}`}
                >
                  <Avatar name={s.name} bot={s.bot} size={20} />
                  {name(p)}
                </button>
              ))}
            </div>
            <div className="mt-3 flex justify-center">
              <FeltButton disabled={pick.length !== view.size} onClick={() => act({ type: "jury", seats: pick })}>
                Seat these {view.size}
              </FeltButton>
            </div>
          </div>
        )}

        {mustVote && (
          <div className="mt-4 flex justify-center gap-3">
            <FeltButton onClick={() => act({ type: "vote", approve: true })}>Seat the jury</FeltButton>
            <FeltButton tone="ghost" onClick={() => act({ type: "vote", approve: false })}>
              Disband
            </FeltButton>
          </div>
        )}
        {me && view.phase === "approve" && me.vote !== null && !view.finished && (
          <p className="mt-3 text-center text-sm text-gold-100/80">You voted to {me.vote ? "seat" : "disband"} it.</p>
        )}

        {mustBallot && (
          <div className="mt-4 flex justify-center gap-3">
            <FeltButton tone="garnet" onClick={() => act({ type: "ballot", guilty: true })}>
              Guilty
            </FeltButton>
            <FeltButton tone="ghost" disabled={!criminalSide} onClick={() => act({ type: "ballot", guilty: false })}>
              Not guilty
            </FeltButton>
          </div>
        )}

        {mustAccuse && (
          <div className="mt-4">
            <div className="flex flex-wrap justify-center gap-2">
              {view.seats.map((s, p) =>
                p === seat ? null : (
                  <button
                    key={p}
                    onClick={() => setNamed(p)}
                    className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm ${named === p ? "bg-garnet-500 font-bold text-paper-50" : "bg-black/25 text-gold-100 hover:bg-black/40"}`}
                  >
                    <Avatar name={s.name} bot={s.bot} size={20} />
                    {s.name}
                  </button>
                ),
              )}
            </div>
            <div className="mt-3 flex justify-center">
              <FeltButton tone="garnet" disabled={named === null} onClick={() => act({ type: "accuse", target: named })}>
                Name them
              </FeltButton>
            </div>
          </div>
        )}

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status ?? ""} mine={isForeman || mustVote || mustBallot || mustAccuse} deadline={view.finished ? null : view.deadline} total={total} />
      </Felt>

      <div className="flex flex-col gap-4 lg:w-80">
        <SideList title="The court">
          <ul className="space-y-1.5">
            {view.seats.map((s, p) => {
              const r = view.roles?.[p];
              const known = me?.known.includes(p);
              return (
                <li key={p} className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ${p === seat ? "bg-gold-100/60" : "bg-paper-100"}`}>
                  <Avatar name={s.name} bot={s.bot} size={22} />
                  <span className="flex-1 truncate text-sm font-semibold text-ink-800">{name(p)}</span>
                  {p === view.foreman && !view.finished && <span className="rounded bg-ink-800 px-1.5 text-[10px] font-bold uppercase text-gold-100">foreman</span>}
                  {known && !r && <span className="text-xs" title="criminal">🎭</span>}
                  {view.phase === "approve" && view.voted.includes(p) && !view.finished && <span className="text-xs text-ink-400">voted</span>}
                  {r && (
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${ROLE[r].side === "criminals" ? "bg-garnet-500/15 text-garnet-700" : "bg-jade-500/15 text-jade-600"}`}>
                      {ROLE[r].icon} {ROLE[r].label}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </SideList>
        {view.history.length > 0 && (
          <SideList title="Trials">
            <ul className="space-y-2 text-xs">
              {[...view.history].reverse().slice(0, 8).map((h, k) => (
                <li key={k} className="rounded-xl bg-paper-100 px-2 py-1.5 text-ink-700">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">
                      Trial {h.trial}
                      {h.foreman !== null ? ` · ${name(h.foreman)}'s jury` : ""}
                    </span>
                    {h.forced ? (
                      <span className="font-bold text-jade-600">walks (disbanded)</span>
                    ) : !h.seated ? (
                      <span className="text-ink-400">disbanded</span>
                    ) : h.notGuilty ? (
                      <span className="font-bold text-jade-600">not guilty ({h.notGuilty})</span>
                    ) : (
                      <span className="font-bold text-oxblood-700">guilty</span>
                    )}
                  </div>
                  {h.jury.length > 0 && <div className="mt-0.5 text-ink-500">jury: {h.jury.map(name).join(", ")}</div>}
                  {h.votes.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {h.votes.map((v, p) => (
                        <span key={p} className={`rounded px-1 ${v ? "bg-jade-500/15 text-jade-600" : "bg-garnet-500/15 text-garnet-700"}`}>
                          {view.seats[p].name.slice(0, 6)} {v ? "✓" : "✗"}
                        </span>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </SideList>
        )}
      </div>
    </div>
  );
}
