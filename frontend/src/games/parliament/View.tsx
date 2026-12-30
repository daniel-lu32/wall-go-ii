"use client";

import { useState } from "react";
import { Avatar, Timer } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { CHIP, Chip, Seal } from "./Bits";

type Bill = { id: number; by: number; kind: string; colour: string | null; n: number; text: string };
type V = {
  colours: string[];
  templates: Record<string, { text: string; n: number[]; colour: boolean }>;
  laws: Bill[];
  maxLaws: number;
  floor: Bill | null;
  voted: number[];
  voteEnds: number | null;
  queue: Bill[];
  recent: { bill: Bill; tally: Record<string, number>; passed: boolean; how: string; repealed: Bill | null }[];
  seals: number[];
  endsAt: number;
  minutes: number;
  me: { chips: Record<string, number>; personal: string; personalMet: boolean; seals: number; left: number; vote: string | null; score: number } | null;
  final: { chips: Record<string, number>[]; personal: string[]; met: boolean[]; totals: number[] } | null;
  voteSeconds: number;
};

const KIND_LABEL: Record<string, string> = { value: "Value", most: "Most", fewest: "Fewest", pairs: "Pairs", none: "None", set: "Full set" };

function fill(text: string, colour: string | null, n: number | null) {
  const c = colour ?? "___";
  return text
    .replace("{Colour}", c.charAt(0).toUpperCase() + c.slice(1))
    .replace("{colour}", c)
    .replace("{n}", n === null ? "__" : String(n));
}

export default function ParliamentView({ view, seat, act }: ViewProps<V>) {
  const [kind, setKind] = useState("value");
  const [colour, setColour] = useState<string | null>(null);
  const [n, setN] = useState<number | null>(null);
  const me = view.me;
  const name = (i: number) => (i === seat ? "You" : view.seats[i]?.name);
  const t = view.templates[kind];
  const mustVote = !!view.floor && !!me && me.vote === null && !view.finished;
  const waiting = view.queue.find((b) => b.by === seat);
  const canTable = !!me && me.left > 0 && !waiting && (!t.colour || colour) && n !== null && !view.finished;
  useSoundOn(view.floor?.id ?? null, "turn", mustVote);
  useSoundOn(view.recent.length, "flip");

  const status = (() => {
    if (view.finished) {
      const tot = view.final?.totals ?? [];
      const top = Math.max(...tot);
      return `${tot.map((x, i) => (x === top ? name(i) : null)).filter(Boolean).join(" & ")} ${top} points.`;
    }
    if (mustVote) return "A bill is on the floor: vote.";
    if (view.floor) return `You voted. ${view.voted.length}/${view.seats.length} in…`;
    return "The floor is open. Table a bill.";
  })();

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        {me && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-oxblood-950/40 p-3">
            <div className="flex gap-1">
              {view.colours.flatMap((c) => Array.from({ length: me.chips[c] }, (_, k) => <Chip key={`${c}${k}`} c={c} size={28} />))}
            </div>
            <div className="min-w-0 flex-1 text-sm text-gold-100">
              <div className="text-[10px] uppercase tracking-[0.2em] text-gold-200/70">your personal bill · {me.personalMet ? "met" : "not met"}</div>
              <div className={me.personalMet ? "text-jade-400" : ""}>{me.personal}</div>
            </div>
            <div className="text-right">
              <div className="font-display text-2xl font-black text-gold-100">{me.score}</div>
              <div className="text-[10px] uppercase tracking-widest text-gold-200/60">if it ended now</div>
            </div>
            <div className="flex items-center gap-0.5" title="Seals">
              {Array.from({ length: Math.max(me.seals, 0) }, (_, k) => (
                <Seal key={k} size={24} />
              ))}
              {me.seals === 0 && <Seal size={24} used />}
            </div>
          </div>
        )}

        <div className="mt-4 rounded-2xl bg-paper-50 p-4 text-ink-900 shadow-inner ring-1 ring-black/10">
          {view.floor ? (
            <>
              <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.25em] text-ink-400">
                <span>on the floor · tabled by {name(view.floor.by)}</span>
                {view.voteEnds && <Timer deadline={view.voteEnds} total={view.voteSeconds} size={30} />}
              </div>
              <p className="mt-2 font-serif text-2xl font-semibold leading-snug">“{view.floor.text}”</p>
              <div className="mt-1 text-xs text-ink-500">
                {view.voted.length}/{view.seats.length} voted
              </div>
              {mustVote && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <FeltButton className="h-9 px-4 text-sm" onClick={() => act({ type: "vote", vote: "approve" })}>
                    Approve
                  </FeltButton>
                  <FeltButton tone="ghost" className="h-9 px-4 text-sm" onClick={() => act({ type: "vote", vote: "oppose" })}>
                    Oppose
                  </FeltButton>
                  <FeltButton tone="garnet" className="h-9 px-3 text-sm" disabled={!me || me.seals < 1} onClick={() => act({ type: "vote", vote: "sign" })}>
                    Sign (seal)
                  </FeltButton>
                  <FeltButton tone="garnet" className="h-9 px-3 text-sm" disabled={!me || me.seals < 1} onClick={() => act({ type: "vote", vote: "veto" })}>
                    Veto (seal)
                  </FeltButton>
                </div>
              )}
              {me?.vote && <div className="mt-2 text-sm font-semibold text-oxblood-700">You voted: {me.vote}.</div>}
            </>
          ) : (
            <p className="text-center text-sm italic text-ink-500">{view.finished ? "Parliament has risen." : "The floor is empty."}</p>
          )}
        </div>

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events.filter((e) => e.kind !== "propose")} />
        </div>
        <Status className="mt-2" text={status} mine={mustVote} deadline={view.finished ? null : view.endsAt} total={view.minutes * 60} />

        {me && !view.finished && (
          <div className="mt-4 rounded-2xl bg-black/20 p-3">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
              <span>draft a bill</span>
              <span>{me.left} card{me.left === 1 ? "" : "s"} left</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {Object.keys(view.templates).map((k) => (
                <button
                  key={k}
                  onClick={() => {
                    setKind(k);
                    setN(null);
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-bold ${kind === k ? "bg-gold-300 text-ink-950" : "bg-black/25 text-gold-100 hover:bg-black/40"}`}
                >
                  {KIND_LABEL[k] ?? k}
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {t.colour &&
                view.colours.map((c) => (
                  <button key={c} onClick={() => setColour(c)} className={`rounded-full p-0.5 ${colour === c ? "ring-2 ring-gold-200" : ""}`} title={c}>
                    <Chip c={c} size={24} />
                  </button>
                ))}
              <span className="mx-1 h-5 w-px bg-gold-200/20" />
              {t.n.map((x) => (
                <button
                  key={x}
                  onClick={() => setN(x)}
                  className={`min-w-8 rounded-lg px-2 py-1 text-sm font-bold ${n === x ? "bg-gold-300 text-ink-950" : "bg-black/25 text-gold-100 hover:bg-black/40"}`}
                >
                  {x}
                </button>
              ))}
            </div>
            <p className="mt-3 font-serif text-lg italic text-gold-50">“{fill(t.text, t.colour ? colour : null, n)}”</p>
            <div className="mt-2 flex items-center justify-end gap-2">
              {waiting && (
                <button className="text-xs text-gold-200/70 hover:text-gold-200" onClick={() => act({ type: "withdraw", bill: waiting.id })}>
                  withdraw your waiting bill
                </button>
              )}
              <FeltButton className="h-9 px-4 text-sm" disabled={!canTable} onClick={() => act({ type: "propose", kind, colour: t.colour ? colour : null, n })}>
                Table this bill
              </FeltButton>
            </div>
          </div>
        )}

        {view.final && (
          <div className="mt-4 space-y-1.5">
            {view.final.totals
              .map((tot, p) => ({ tot, p }))
              .sort((a, b) => b.tot - a.tot)
              .map(({ tot, p }, k) => (
                <div key={p} className={`flex flex-wrap items-center gap-2 rounded-xl px-3 py-2 ${k === 0 ? "bg-gold-300/25 ring-1 ring-gold-300" : "bg-black/20"}`}>
                  <span className="w-24 truncate text-sm font-semibold text-gold-50">{name(p)}</span>
                  <span className="flex gap-0.5">
                    {view.colours.flatMap((c) => Array.from({ length: view.final!.chips[p][c] }, (_, j) => <Chip key={`${c}${j}`} c={c} size={16} />))}
                  </span>
                  <span className={`flex-1 truncate text-xs ${view.final!.met[p] ? "text-jade-400" : "text-gold-200/50"}`}>{view.final!.personal[p]}</span>
                  <b className="text-gold-100">{tot}</b>
                </div>
              ))}
          </div>
        )}
      </Felt>

      <div className="flex flex-col gap-4 lg:w-80">
        <SideList title={`The law (${view.laws.length}/${view.maxLaws})`}>
          {!view.laws.length && <p className="text-sm text-ink-500">No laws yet. Every chip is worth 1.</p>}
          <ol className="space-y-1.5">
            {view.laws.map((l, k) => (
              <li key={l.id} className="flex gap-2 rounded-xl bg-paper-100 px-2 py-1.5 text-sm text-ink-800">
                <span className="font-display font-bold text-ink-400">{k + 1}</span>
                {l.colour && <span className="mt-1 inline-block size-3 shrink-0 rounded-full" style={{ background: CHIP[l.colour] }} />}
                <span className="flex-1">
                  {l.text}
                  <span className="block text-[11px] text-ink-400">by {name(l.by)}</span>
                </span>
              </li>
            ))}
          </ol>
        </SideList>
        {view.queue.length > 0 && (
          <SideList title="Waiting for the floor">
            <ul className="space-y-1 text-sm text-ink-700">
              {view.queue.map((b) => (
                <li key={b.id} className="flex items-center gap-1.5">
                  <Avatar name={view.seats[b.by].name} bot={view.seats[b.by].bot} size={18} />
                  {b.text}
                </li>
              ))}
            </ul>
          </SideList>
        )}
        {view.recent.length > 0 && (
          <SideList title="Recent votes">
            <ul className="space-y-1.5 text-sm">
              {[...view.recent].reverse().map((r, k) => (
                <li key={k} className={`rounded-xl px-2 py-1.5 ${r.passed ? "bg-jade-400/15 text-ink-800" : "bg-paper-100 text-ink-500"}`}>
                  {r.bill.text}
                  <span className="block text-[11px]">
                    {r.how} · {r.tally.approve}–{r.tally.oppose}
                    {r.tally.sign || r.tally.veto ? ` · ${r.tally.sign} sign, ${r.tally.veto} veto` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </SideList>
        )}
      </div>
    </div>
  );
}
