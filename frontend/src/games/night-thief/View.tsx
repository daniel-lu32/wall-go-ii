"use client";

import { Avatar } from "@/components/ui";
import { Felt, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";

type Night = { night: number; villages: number[][]; exiled: number[]; votes: Record<string, number> };
type V = {
  night: number;
  nights: number;
  village: number[];
  history: Night[];
  tallies: { night: number; gold: number[] }[];
  voted: number[];
  myVote: number | null;
  isThief: boolean;
  thief: number | null;
  gold: number[] | null;
  myGold: number | null;
};

const NAMES = ["East", "West"];

export default function NightThiefView({ view, seat, room, act }: ViewProps<V>) {
  const turnSecs = Number(room.opts.turn ?? 0);
  const waiting = seat !== null && !view.finished && !view.voted.includes(seat);
  const myVillage = seat !== null ? view.village[seat] : null;
  useSoundOn(view.history.length, "flip");
  useSoundOn(waiting ? view.night : null, "turn", waiting);

  const status = view.finished
    ? view.thief === seat
      ? "Dawn breaks. Your secret is out."
      : `Dawn breaks. The thief was ${view.seats[view.thief ?? 0]?.name}.`
    : waiting
      ? `Night ${view.night}: vote someone out of the ${NAMES[myVillage ?? 0]} village.`
      : `Waiting for ${view.village.length - view.voted.length} more vote${view.village.length - view.voted.length === 1 ? "" : "s"}…`;

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>
            Night {view.night} of {view.nights}
          </span>
          {view.isThief && !view.finished && (
            <span className="rounded-full bg-garnet-600 px-3 py-1 font-bold tracking-[0.2em] text-gold-50 animate-pulse-ring">
              You are the thief · {view.myGold} gold
            </span>
          )}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {[0, 1].map((v) => (
            <div key={v} className={`rounded-2xl p-3 ${myVillage === v ? "bg-gold-300/10 ring-1 ring-gold-300/60" : "bg-oxblood-950/35"}`}>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-gold-100">{NAMES[v]} village</h3>
                {myVillage === v && <span className="text-[11px] uppercase tracking-widest text-gold-200/80">yours</span>}
              </div>
              <div className="grid gap-1.5">
                {view.village.map((vv, i) => {
                  if (vv !== v) return null;
                  const canVote = waiting && myVillage === v && i !== seat;
                  const thief = view.thief === i;
                  return (
                    <button
                      key={i}
                      disabled={!canVote}
                      onClick={() => act({ type: "vote", target: i })}
                      className={`flex items-center gap-2 rounded-xl px-2 py-1.5 text-left text-sm transition ${
                        canVote ? "bg-oxblood-900/70 ring-1 ring-gold-300/50 hover:bg-oxblood-800" : "bg-black/15"
                      } ${view.myVote === i ? "ring-2 ring-gold-300" : ""} ${thief ? "ring-2 ring-garnet-400" : ""}`}
                    >
                      <Avatar name={view.seats[i].name} bot={view.seats[i].bot} size={24} />
                      <span className="flex-1 truncate font-semibold text-gold-50">{i === seat ? "You" : view.seats[i].name}</span>
                      {thief && <span className="rounded-full bg-garnet-600 px-2 text-[10px] font-bold uppercase text-gold-50">thief</span>}
                      {view.gold && <b className="text-gold-100">{view.gold[i]}g</b>}
                      {!view.finished && view.voted.includes(i) && <span className="text-[10px] text-jade-400">voted</span>}
                      {canVote && <span className="text-[10px] uppercase tracking-wider text-gold-300">exile</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 min-h-7">
          <LastEvent events={view.events.filter((e) => e.kind !== "loot")} />
        </div>
        <Status className="mt-2" text={status} mine={waiting} deadline={view.deadline} total={turnSecs} />
      </Felt>

      <div className="flex flex-col gap-4 lg:w-80">
        <SideList title="Gold counts (shuffled)">
          {!view.tallies.length && <p className="text-sm text-ink-500">Shown after every second night.</p>}
          <ul className="space-y-1.5">
            {[...view.tallies].reverse().map((t) => (
              <li key={t.night} className="rounded-xl bg-paper-100 px-2 py-1.5 text-sm">
                <span className="mr-2 text-ink-500">after night {t.night}</span>
                <span className="font-semibold tabular-nums text-ink-800">{t.gold.join(" · ")}</span>
              </li>
            ))}
          </ul>
        </SideList>
        <SideList title="Exiles">
          {!view.history.length && <p className="text-sm text-ink-500">Nobody has been exiled yet.</p>}
          <ol className="space-y-1.5">
            {[...view.history].reverse().map((h) => (
              <li key={h.night} className="rounded-xl bg-paper-100 px-2 py-1.5 text-xs text-ink-700">
                <b className="mr-1">Night {h.night}</b>
                {h.exiled.map((x, v) => (
                  <span key={v} className="mr-2">
                    {NAMES[v]} → {x === seat ? "you" : view.seats[x]?.name}
                  </span>
                ))}
              </li>
            ))}
          </ol>
        </SideList>
      </div>
    </div>
  );
}
