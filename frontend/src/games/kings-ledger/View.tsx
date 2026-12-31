"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { Ledger } from "./Ledger";

type Entry = { digit: number; entrant: number; round: number; rise: number };
type V = {
  phase: "place" | "court" | "jail";
  round: number;
  slots: number;
  limit: number;
  ledgers: Entry[][];
  totals: number[];
  entrantsThisRound: number;
  inRoom: number | null;
  jailed: number[];
  claims: Record<string, number>[];
  voted: number[];
  king: number | null;
  kings: { round: number; king: number; votes: Record<string, number>; final: boolean; jailed?: number[] }[];
  final: boolean;
  rebelCount: number;
  me: { rebel: boolean; rebels: number[]; entrant: number | null; hand: number[] | null; options: number[][] | null; vote: number | null } | null;
  roles: string[] | null;
  order: number[][] | null;
  winner: string | null;
  how: string;
  turnTime: number;
  talkTime: number;
};

export default function KingsLedgerView({ view, seat, act }: ViewProps<V>) {
  const me = view.me;
  const [digit, setDigit] = useState<number | null>(null);
  const [jail, setJail] = useState<number[]>([]);
  useEffect(() => setDigit(null), [view.inRoom, view.round]);
  useEffect(() => setJail([]), [view.king, view.round]);
  const name = (s: number) => (s === seat ? "You" : view.seats[s]?.name);
  const inJail = seat !== null && view.jailed.includes(seat);
  const placing = !!me?.hand && !view.finished;
  const voting = !!me && view.phase === "court" && !inJail && !view.voted.includes(seat!) && !view.finished;
  const jailing = view.phase === "jail" && view.king === seat && !view.finished;
  const claims = view.claims[view.claims.length - 1] ?? {};
  const myClaim = seat !== null ? claims[String(seat)] : undefined;
  const canClaim = !!me && me.entrant !== null && (view.phase === "court" || view.phase === "jail") && !view.finished;
  const opts = me?.options ?? [];
  const fits = (i: number, k: number) => opts.some(([a, b]) => a === i && b === k);
  useSoundOn(placing ? `${view.round}-${view.inRoom}` : null, "turn", placing);
  useSoundOn(view.ledgers[0].length + view.ledgers[1].length, "chip");
  useSoundOn(view.kings.length, "flip");

  const status = (() => {
    if (view.finished) return view.how;
    if (view.phase === "place") {
      if (placing) return opts.length ? "Pick a digit, then a ledger." : "Nothing fits. Pass.";
      return `Entrant #${view.inRoom} of ${view.entrantsThisRound} is in the counting room.`;
    }
    if (view.phase === "court") return voting ? `Vote for ${view.final ? "the final King" : "a King"}.` : `Waiting for votes (${view.voted.length}).`;
    return jailing ? "You're King: jail two players." : `${view.seats[view.king!].name} is choosing who to jail…`;
  })();
  const deadline = view.finished ? null : view.deadline;
  const total = view.phase === "place" ? view.turnTime : view.talkTime;
  const thisRound = [0, 1].flatMap((k) => view.ledgers[k].filter((e) => e.round === view.round).map((e) => ({ ...e, ledger: "AB"[k] }))).sort((a, b) => a.entrant - b.entrant);

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        {me && (
          <div className="flex items-center gap-3 rounded-2xl bg-oxblood-950/40 p-3">
            <span className="text-3xl">{me.rebel ? "🗡️" : "👑"}</span>
            <div className="min-w-0 flex-1 text-sm">
              <div className="font-display text-lg font-bold text-gold-100">{me.rebel ? "Rebel" : "Loyalist"}</div>
              <p className="text-xs text-gold-100/75">
                {me.rebel
                  ? `Break a ledger past ${view.limit}. Fellow rebels: ${me.rebels.filter((p) => p !== seat).map(name).join(", ") || "none"}.`
                  : `Fill both ledgers without either going past ${view.limit}. ${view.rebelCount} rebels hide among you.`}
              </p>
            </div>
            <div className="text-right text-xs text-gold-200/80">
              round {view.round}
              <br />
              {inJail ? <b className="text-garnet-300">in jail</b> : me.entrant ? <>you&apos;re entrant <b className="text-gold-100">#{me.entrant}</b></> : null}
            </div>
          </div>
        )}

        <div className="mt-3 grid gap-3">
          {[0, 1].map((k) => (
            <Ledger key={k} name={"AB"[k]} entries={view.ledgers[k]} slots={view.slots} total={view.totals[k]} limit={view.limit} hot={digit !== null && fits(digit, k)} />
          ))}
        </div>

        {placing && me?.hand && (
          <div className="mt-4 flex flex-col items-center gap-3">
            <div className="flex gap-2">
              {me.hand.map((d, i) => {
                const ok = fits(i, 0) || fits(i, 1);
                return (
                  <button
                    key={i}
                    disabled={!ok}
                    onClick={() => setDigit(i)}
                    className={`flex h-16 w-12 items-center justify-center rounded-xl font-serif text-3xl font-bold shadow transition ${digit === i ? "-translate-y-2 bg-gold-300 text-ink-950 ring-2 ring-gold-100" : "bg-paper-50 text-ink-900 hover:-translate-y-1"} disabled:translate-y-0 disabled:opacity-30`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2">
              {opts.length === 0 ? (
                <FeltButton onClick={() => act({ type: "pass" })}>Pass</FeltButton>
              ) : (
                [0, 1].map((k) => (
                  <FeltButton key={k} disabled={digit === null || !fits(digit, k)} onClick={() => act({ type: "place", index: digit, ledger: k })}>
                    Write on {"AB"[k]}
                  </FeltButton>
                ))
              )}
            </div>
          </div>
        )}

        {canClaim && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
            <span className="text-xs text-gold-200/80">Claim (you may lie): I was entrant</span>
            {Array.from({ length: view.entrantsThisRound }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                onClick={() => act({ type: "claim", entrant: n })}
                className={`size-8 rounded-full text-sm font-bold ${myClaim === n ? "bg-gold-300 text-ink-950" : "bg-black/25 text-gold-100 hover:bg-black/40"}`}
              >
                {n}
              </button>
            ))}
          </div>
        )}

        {voting && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {view.seats.map((s, p) =>
              p === seat || view.jailed.includes(p) ? null : (
                <button key={p} onClick={() => act({ type: "vote", target: p })} className="flex items-center gap-1.5 rounded-full bg-black/25 px-2.5 py-1 text-sm text-gold-100 hover:bg-gold-300 hover:text-ink-950">
                  <Avatar name={s.name} bot={s.bot} size={20} />
                  {s.name}
                </button>
              ),
            )}
          </div>
        )}

        {jailing && (
          <div className="mt-4 flex flex-col items-center gap-3">
            <div className="flex flex-wrap justify-center gap-2">
              {view.seats.map((s, p) =>
                p === seat ? null : (
                  <button
                    key={p}
                    onClick={() => setJail((j) => (j.includes(p) ? j.filter((x) => x !== p) : j.length < 2 ? [...j, p] : [j[1], p]))}
                    className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm ${jail.includes(p) ? "bg-garnet-500 font-bold text-paper-50" : "bg-black/25 text-gold-100 hover:bg-black/40"}`}
                  >
                    <Avatar name={s.name} bot={s.bot} size={20} />
                    {s.name}
                  </button>
                ),
              )}
            </div>
            <FeltButton tone="garnet" disabled={jail.length !== 2} onClick={() => act({ type: "jail", seats: jail })}>
              {view.final ? "Jail them (final)" : "Jail them"}
            </FeltButton>
          </div>
        )}

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={placing || voting || jailing} deadline={deadline} total={total} />
      </Felt>

      <div className="flex flex-col gap-4 lg:w-80">
        <SideList title="The court">
          <ul className="space-y-1.5">
            {view.seats.map((s, p) => {
              const c = claims[String(p)];
              const clash = c !== undefined && Object.values(claims).filter((x) => x === c).length > 1;
              const role = view.roles?.[p];
              return (
                <li key={p} className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ${p === seat ? "bg-gold-100/60" : "bg-paper-100"}`}>
                  <Avatar name={s.name} bot={s.bot} size={22} />
                  <span className="flex-1 truncate text-sm font-semibold text-ink-800">{name(p)}</span>
                  {view.jailed.includes(p) && !view.finished && <span title="in jail">🔒</span>}
                  {view.king === p && <span title="King">👑</span>}
                  {me?.rebel && me.rebels.includes(p) && p !== seat && !role && <span title="fellow rebel">🗡️</span>}
                  {c !== undefined && <span className={`rounded px-1.5 text-xs font-bold ${clash ? "bg-garnet-500/20 text-garnet-700" : "bg-ink-100 text-ink-600"}`}>#{c}</span>}
                  {view.phase === "court" && view.voted.includes(p) && !view.finished && <span className="text-[10px] text-ink-400">voted</span>}
                  {role && <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${role === "rebel" ? "bg-garnet-500/15 text-garnet-700" : "bg-jade-500/15 text-jade-600"}`}>{role === "rebel" ? "🗡️ Rebel" : "👑 Loyalist"}</span>}
                </li>
              );
            })}
          </ul>
        </SideList>
        {thisRound.length > 0 && (
          <SideList title={`Round ${view.round} entries`}>
            <ul className="space-y-1 text-xs text-ink-700">
              {thisRound.map((e) => {
                const who = Object.entries(claims).filter(([, n]) => n === e.entrant).map(([p]) => name(Number(p)));
                return (
                  <li key={`${e.ledger}${e.entrant}`} className="flex items-center justify-between rounded-lg bg-paper-100 px-2 py-1">
                    <span>
                      #{e.entrant} wrote <b className={e.rise >= 4 ? "text-garnet-600" : ""}>{e.digit}</b> on {e.ledger}
                    </span>
                    <span className="text-ink-500">{who.length ? who.join(" & ") : "unclaimed"}</span>
                  </li>
                );
              })}
            </ul>
          </SideList>
        )}
        {view.kings.length > 0 && (
          <SideList title="Kings">
            <ul className="space-y-1 text-xs text-ink-700">
              {[...view.kings].reverse().map((k, i) => (
                <li key={i} className="rounded-lg bg-paper-100 px-2 py-1">
                  {k.final ? "Final" : `Round ${k.round}`}: 👑 <b>{name(k.king)}</b>
                  {k.jailed && <> jailed {k.jailed.map(name).join(" & ")}</>}
                </li>
              ))}
            </ul>
          </SideList>
        )}
      </div>
    </div>
  );
}
