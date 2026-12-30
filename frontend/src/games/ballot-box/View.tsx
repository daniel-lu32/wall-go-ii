"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { COLOURS, Chip } from "./Chip";

type Poll = { counts: Record<string, number>; undecided: number };
type V = {
  phase: "nominate" | "campaign" | "vote" | "done";
  candidates: number[];
  withdrawn: number[];
  decided: number[];
  polls: Poll[];
  pollTimes: number[];
  wallet: number[] | null;
  intent: number | null;
  myRun: boolean | null;
  voted: number[];
  myVote: number | null;
  ledger: { poll: number; text: string }[];
  tally: Record<string, number> | null;
  winner: number | null;
  holdings: number[] | null;
  timers: { nominate: number; vote: number; campaign: number };
};

export default function BallotBoxView({ view, seat, act }: ViewProps<V>) {
  const [colour, setColour] = useState<number | null>(null);
  const [count, setCount] = useState(1);
  const [to, setTo] = useState<number | null>(null);
  const name = (i: number) => (i === seat ? "You" : view.seats[i]?.name);
  const active = view.candidates.filter((c) => !view.withdrawn.includes(c));
  const wallet = view.wallet ?? [];
  const held = wallet.map((n, c) => ({ c, n })).filter((x) => x.n > 0);
  const pick = colour !== null && wallet[colour] > 0 ? colour : held[0]?.c ?? null;
  const latest = view.polls[view.polls.length - 1];
  const mustNominate = view.phase === "nominate" && seat !== null && !view.decided.includes(seat);
  const mustVote = view.phase === "vote" && seat !== null && view.myVote === null;
  useSoundOn(view.phase, "turn", mustNominate || mustVote);
  useSoundOn(view.polls.length, "flip");
  useSoundOn(view.ledger.length, "chip");

  const status = (() => {
    if (view.finished) return view.winner !== null ? `${name(view.winner)} ${view.winner === seat ? "are" : "is"} elected.` : "The election is over.";
    if (view.phase === "nominate") return mustNominate ? "Will you stand for election?" : "Waiting for everyone to decide…";
    if (view.phase === "vote") return mustVote ? "Cast your secret ballot." : "Ballots are coming in…";
    return `Campaigning: poll ${view.polls.length + 1} of 3 coming up.`;
  })();
  const deadlineTotal = view.phase === "nominate" ? view.timers.nominate : view.phase === "vote" ? view.timers.vote : view.timers.campaign;

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>{view.phase === "campaign" ? `Campaign · ${view.polls.length}/3 polls out` : view.phase === "nominate" ? "Nominations" : view.phase === "vote" ? "Polling day" : "Result"}</span>
          {view.myRun && <span>you're a candidate</span>}
        </div>

        {view.phase === "nominate" ? (
          mustNominate && (
            <div className="mt-6 flex justify-center gap-3">
              <FeltButton onClick={() => act({ type: "run", run: true })}>Stand for election</FeltButton>
              <FeltButton tone="ghost" onClick={() => act({ type: "run", run: false })}>
                Sit this one out
              </FeltButton>
            </div>
          )
        ) : (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {view.candidates.map((c) => {
              const out = view.withdrawn.includes(c);
              const polled = latest?.counts[String(c)];
              const votes = view.tally?.[String(c)];
              const won = view.winner === c && view.finished;
              const max = Math.max(1, view.seats.length);
              return (
                <div key={c} className={`rounded-2xl p-3 ${won ? "bg-gold-300/30 ring-2 ring-gold-300" : "bg-oxblood-950/40"} ${out ? "opacity-45" : ""}`}>
                  <div className="flex items-center gap-2">
                    <Chip colour={c} size={30} />
                    <Avatar name={view.seats[c].name} bot={view.seats[c].bot} size={24} />
                    <span className={`font-semibold text-gold-50 ${out ? "line-through" : ""}`}>{name(c)}</span>
                    {won && <span className="ml-auto rounded-full bg-gold-300 px-2 py-0.5 text-[10px] font-black uppercase text-ink-950">elected</span>}
                    {out && <span className="ml-auto text-[10px] uppercase text-gold-200/70">dropped out</span>}
                  </div>
                  {votes !== undefined ? (
                    <div className="mt-2 text-sm text-gold-100">
                      <b className="font-display text-xl">{votes}</b> vote{votes === 1 ? "" : "s"}
                    </div>
                  ) : (
                    !out && (
                      <div className="mt-2">
                        <div className="h-2 overflow-hidden rounded-full bg-black/30">
                          <div className="h-full rounded-full transition-all duration-700" style={{ width: `${((polled ?? 0) / max) * 100}%`, background: COLOURS[c % COLOURS.length] }} />
                        </div>
                        <div className="mt-0.5 text-[11px] text-gold-200/70">{polled !== undefined ? `${polled} in the latest poll` : "no poll yet"}</div>
                      </div>
                    )
                  )}
                  {view.phase === "campaign" && seat !== null && !out && (
                    <button
                      onClick={() => act({ type: "intend", candidate: c })}
                      className={`mt-2 w-full rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider ${view.intent === c ? "bg-gold-300 text-ink-950" : "bg-black/25 text-gold-100 hover:bg-black/40"}`}
                    >
                      {view.intent === c ? "Your poll answer" : "Tell pollsters: this one"}
                    </button>
                  )}
                  {mustVote && !out && (
                    <FeltButton className="mt-2 w-full" onClick={() => act({ type: "vote", candidate: c })}>
                      Vote {name(c)}
                    </FeltButton>
                  )}
                  {view.phase === "vote" && view.myVote === c && <div className="mt-2 text-center text-xs font-bold uppercase tracking-widest text-gold-200">your ballot</div>}
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-4 min-h-7">
          <LastEvent events={view.events.filter((e) => e.kind !== "gift")} />
        </div>
        <Status className="mt-2" text={status} mine={mustNominate || mustVote} deadline={view.deadline} total={deadlineTotal} />

        {view.wallet && view.phase !== "nominate" && (
          <div className="mt-4 rounded-2xl bg-black/20 p-3">
            <div className="text-[11px] uppercase tracking-[0.25em] text-gold-200/70">your chips</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {held.length ? (
                held.map(({ c, n }) => (
                  <button
                    key={c}
                    onClick={() => setColour(c)}
                    className={`flex items-center gap-1.5 rounded-full py-0.5 pl-0.5 pr-2.5 text-sm text-gold-50 ${pick === c ? "bg-gold-300/25 ring-1 ring-gold-300" : "bg-black/20"}`}
                  >
                    <Chip colour={c} size={24} />×{n}
                    <span className="text-[10px] text-gold-200/70">{view.seats[c].name.split(" ")[0]}</span>
                  </button>
                ))
              ) : (
                <span className="text-sm text-gold-200/60">No chips.</span>
              )}
            </div>
            {view.phase === "campaign" && pick !== null && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-xs text-gold-100">Give</span>
                <button className="size-7 rounded bg-black/30 text-gold-100" onClick={() => setCount((x) => Math.max(1, x - 1))}>
                  −
                </button>
                <span className="w-6 text-center font-bold text-gold-50">{Math.min(count, wallet[pick])}</span>
                <button className="size-7 rounded bg-black/30 text-gold-100" onClick={() => setCount((x) => Math.min(wallet[pick], x + 1))}>
                  +
                </button>
                <span className="text-xs text-gold-100">to</span>
                <select
                  className="rounded-lg bg-black/30 px-2 py-1 text-sm text-gold-50"
                  value={to ?? ""}
                  onChange={(e) => setTo(e.target.value === "" ? null : Number(e.target.value))}
                >
                  <option value="">choose…</option>
                  {view.seats.map((s, i) => (i === seat ? null : <option key={i} value={i}>{s.name}</option>))}
                </select>
                <FeltButton className="h-8 px-3 text-xs" disabled={to === null} onClick={() => to !== null && act({ type: "give", target: to, colour: pick, count: Math.min(count, wallet[pick]) })}>
                  Hand over
                </FeltButton>
              </div>
            )}
            {view.phase === "campaign" && seat !== null && active.includes(seat) && active.length > 2 && (
              <div className="mt-3 text-right">
                <button className="text-xs font-bold uppercase tracking-wider text-garnet-300 hover:text-garnet-200" onClick={() => act({ type: "withdraw" })}>
                  Drop out of the race
                </button>
              </div>
            )}
          </div>
        )}

        {view.finished && view.holdings && (
          <div className="mt-4 grid gap-1.5 sm:grid-cols-2">
            {view.seats.map((s, i) => (
              <div key={i} className="flex items-center justify-between rounded-xl bg-black/20 px-3 py-1.5 text-sm text-gold-50">
                <span>{name(i)}</span>
                <span className="flex items-center gap-1">
                  <Chip colour={view.winner ?? 0} size={18} />×{view.holdings![i]}
                </span>
              </div>
            ))}
          </div>
        )}
      </Felt>

      <div className="flex flex-col gap-4 lg:w-80">
        <SideList title="Opinion polls">
          {!view.polls.length && <p className="text-sm text-ink-500">The first poll comes a third of the way into the campaign.</p>}
          <table className="w-full text-sm text-ink-700">
            {view.polls.length > 0 && (
              <thead>
                <tr className="text-xs text-ink-400">
                  <th className="text-left font-normal">candidate</th>
                  {view.polls.map((_, k) => (
                    <th key={k} className="font-normal">
                      #{k + 1}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {view.polls.length > 0 &&
                view.candidates.map((c) => (
                  <tr key={c}>
                    <td className="flex items-center gap-1.5 py-0.5">
                      <Chip colour={c} size={14} />
                      {name(c)}
                    </td>
                    {view.polls.map((p, k) => (
                      <td key={k} className="text-center font-semibold">
                        {p.counts[String(c)] ?? "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              {view.polls.length > 0 && (
                <tr className="text-ink-400">
                  <td>undecided</td>
                  {view.polls.map((p, k) => (
                    <td key={k} className="text-center">
                      {p.undecided}
                    </td>
                  ))}
                </tr>
              )}
            </tbody>
          </table>
        </SideList>
        {seat !== null && view.ledger.length > 0 && (
          <SideList title="Your dealings">
            <ul className="space-y-1 text-sm text-ink-700">
              {[...view.ledger].reverse().map((l, k) => (
                <li key={k}>{l.text}</li>
              ))}
            </ul>
          </SideList>
        )}
      </div>
    </div>
  );
}
