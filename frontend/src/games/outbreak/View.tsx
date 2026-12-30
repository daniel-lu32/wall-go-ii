"use client";

import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";

type Me = { zombie: boolean; original: boolean; points: number; cure: boolean; cures: number; notes: { period: number; text: string }[]; thisPeriod: number };
type V = {
  period: number;
  periods: number;
  log: { period: number; a: number; b: number }[];
  counts: { period: number; humans: number; zombies: number }[];
  done: number[];
  incoming: number[];
  outgoing: number[];
  shakenWith: number[];
  me: Me | null;
  reveal: { zombies: number[]; initial: number[]; points: number[] } | null;
};

export default function OutbreakView({ view, seat, room, act }: ViewProps<V>) {
  const me = view.me;
  const imDone = seat !== null && view.done.includes(seat);
  useSoundOn(view.incoming.join(), "join", view.incoming.length > 0);
  useSoundOn(view.log.length, "flip");
  useSoundOn(me?.zombie, "error", !!me?.zombie);

  const status = view.finished
    ? "The outbreak is over."
    : view.incoming.length
      ? "Someone wants to shake your hand."
      : imDone
        ? "You're done for this period. Waiting for the others…"
        : "Offer handshakes, then press Done.";

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>
            Period {view.period} of {view.periods}
          </span>
          <span>{view.counts.length ? `${view.counts[view.counts.length - 1].humans} humans left` : "count after the period"}</span>
        </div>

        {me && (
          <div className={`mt-3 flex flex-wrap items-center gap-3 rounded-2xl p-3 ${me.zombie ? "bg-[linear-gradient(120deg,#2f4a2a,#1d2b1a)] ring-1 ring-[#7d9a6a]" : "bg-oxblood-950/40"}`}>
            <span className={`rounded-full px-3 py-1 font-display text-sm font-bold tracking-widest ${me.zombie ? "bg-[#7d9a6a] text-ink-950" : "bg-gold-300 text-ink-950"}`}>
              {me.zombie ? (me.original ? "ORIGINAL ZOMBIE" : "ZOMBIE") : "HUMAN"}
            </span>
            <span className="text-sm text-gold-100">
              <b>{me.points}</b> point{me.points === 1 ? "" : "s"} · {me.thisPeriod} handshake{me.thisPeriod === 1 ? "" : "s"} this period · {me.cures} cure{me.cures === 1 ? "" : "s"}
            </span>
            {me.cure && (
              <FeltButton tone="garnet" className="ml-auto" onClick={() => act({ type: "cure" })}>
                Use your cure
              </FeltButton>
            )}
          </div>
        )}

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {view.seats.map((s, i) => {
            if (i === seat) return null;
            const shaken = view.shakenWith.includes(i);
            const inc = view.incoming.includes(i);
            const out = view.outgoing.includes(i);
            const z = view.reveal?.zombies.includes(i);
            return (
              <div key={i} className={`flex items-center gap-2 rounded-xl p-2 ${inc ? "bg-gold-300/15 ring-1 ring-gold-300" : "bg-oxblood-950/35"}`}>
                <Avatar name={s.name} bot={s.bot} size={28} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-gold-50">{s.name}</div>
                  <div className="text-[11px] text-gold-200/70">
                    {view.reveal ? `${z ? (view.reveal.initial.includes(i) ? "original zombie" : "zombie") : "human"} · ${view.reveal.points[i]} pts` : view.done.includes(i) ? "done" : "mingling"}
                  </div>
                </div>
                {!view.finished && seat !== null && (
                  <div className="flex shrink-0 gap-1.5">
                    {shaken ? (
                      <span className="text-[11px] uppercase tracking-wider text-gold-200/60">shaken</span>
                    ) : inc ? (
                      <>
                        <FeltButton className="h-8 px-3 text-xs" onClick={() => act({ type: "accept", target: i })}>
                          Shake
                        </FeltButton>
                        <FeltButton tone="ghost" className="h-8 px-3 text-xs" onClick={() => act({ type: "decline", target: i })}>
                          Refuse
                        </FeltButton>
                      </>
                    ) : out ? (
                      <FeltButton tone="ghost" className="h-8 px-3 text-xs" onClick={() => act({ type: "withdraw", target: i })}>
                        Withdraw
                      </FeltButton>
                    ) : (
                      <FeltButton tone="ghost" className="h-8 px-3 text-xs" onClick={() => act({ type: "offer", target: i })}>
                        Offer hand
                      </FeltButton>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-4 min-h-7">
          <LastEvent events={view.events.filter((e) => e.kind !== "offer" && e.kind !== "declined")} />
        </div>
        <Status className="mt-2" text={status} mine={!view.finished && (!imDone || view.incoming.length > 0)} deadline={view.deadline} total={Number(room.opts.length ?? 120)} />
        {!view.finished && seat !== null && !imDone && (
          <div className="mt-4 flex justify-center">
            <FeltButton onClick={() => act({ type: "done" })}>Done for this period</FeltButton>
          </div>
        )}
      </Felt>

      <div className="flex flex-col gap-4 lg:w-80">
        {me && (
          <SideList title="What you know">
            {!me.notes.length && <p className="text-sm text-ink-500">Nothing yet.</p>}
            <ul className="space-y-1.5">
              {[...me.notes].reverse().map((n, k) => (
                <li key={k} className="rounded-xl bg-paper-100 px-2 py-1.5 text-sm text-ink-700">
                  <span className="mr-1 text-xs text-ink-400">P{n.period}</span>
                  {n.text}
                </li>
              ))}
            </ul>
          </SideList>
        )}
        <SideList title="Handshakes seen">
          {view.counts.map((c) => (
            <p key={c.period} className="mb-1 text-xs font-semibold text-ink-600">
              After period {c.period}: {c.humans} humans, {c.zombies} zombies
            </p>
          ))}
          <ul className="mt-1 space-y-1 text-xs text-ink-700">
            {[...view.log].reverse().map((l, k) => (
              <li key={k}>
                <span className="text-ink-400">P{l.period}</span> {l.a === seat ? "you" : view.seats[l.a]?.name} &amp; {l.b === seat ? "you" : view.seats[l.b]?.name}
              </li>
            ))}
          </ul>
        </SideList>
      </div>
    </div>
  );
}
