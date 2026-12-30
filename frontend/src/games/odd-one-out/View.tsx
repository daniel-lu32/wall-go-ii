"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { Coin, Crown } from "./Coin";

type Detail = { members: number[]; gold: number; silver: number; minority: string | null; scorers: number[] };
type Round = { round: number; king: number; groups: number[]; signals: ("gold" | "silver")[]; detail: Detail[] };
type V = {
  phase: "vote" | "signal" | "split" | "defy" | "succession" | "done";
  round: number;
  king: number | null;
  points: number[];
  reigned: number[];
  defied: boolean[];
  groups: number[] | null;
  mySignal: "gold" | "silver" | null;
  signals: ("gold" | "silver")[] | null;
  votes: number | null;
  myVote: number | null;
  locked: number[] | null;
  responded: number[] | null;
  history: Round[];
};

export default function OddOneOutView({ view, seat, room, act }: ViewProps<V>) {
  const n = view.seats.length;
  const turnSecs = Number(room.opts.turn ?? 0);
  const [draft, setDraft] = useState<number[]>(() => Array.from({ length: n }, (_, i) => i % 2));
  const isKing = seat !== null && seat === view.king;
  const waiting = (() => {
    if (view.finished || seat === null) return false;
    switch (view.phase) {
      case "vote":
        return view.myVote === null || view.myVote === undefined;
      case "signal":
        return !(view.locked ?? []).includes(seat);
      case "split":
      case "succession":
        return isKing;
      case "defy":
        return !(view.responded ?? []).includes(seat) && !view.defied[seat];
      default:
        return false;
    }
  })();
  useEffect(() => {
    if (view.phase === "split") setDraft(Array.from({ length: n }, (_, i) => i % 2));
  }, [view.phase, view.round, n]);
  useSoundOn(waiting ? `${view.phase}${view.round}` : null, "turn", waiting);
  useSoundOn(view.history.length, "chip");

  const last = view.history[view.history.length - 1];
  const prevSignal = (i: number) => (view.signals ? view.signals[i] : last ? last.signals[i] : null);
  const groupOf = (i: number) => (view.groups ? view.groups[i] : view.phase === "split" && isKing ? draft[i] : null);
  const okDraft = draft.filter((g) => g === 0).length >= 2 && draft.filter((g) => g === 1).length >= 2;

  const status = (() => {
    if (view.finished) return "Every player has reigned. The court is dismissed.";
    switch (view.phase) {
      case "vote":
        return waiting ? "Vote for the first King." : `Votes cast: ${view.votes} of ${n}`;
      case "signal":
        return waiting ? (view.mySignal ? "Keep your coin, or switch it." : "Pick your coin: gold or silver.") : "Waiting for everyone's coin…";
      case "split":
        return isKing ? "Your Majesty: click players to move them between groups, then announce." : `King ${view.seats[view.king!]?.name} is dividing the table…`;
      case "defy":
        return waiting ? "Accept the King's split, or defy it once and switch groups." : "Waiting for the court to accept…";
      case "succession":
        return isKing ? "Name your successor." : `King ${view.seats[view.king!]?.name} chooses a successor…`;
      default:
        return "";
    }
  })();

  const clickPlayer = (i: number) => {
    if (view.phase === "vote" && waiting) act({ type: "vote", target: i });
    else if (view.phase === "split" && isKing) setDraft((d) => d.map((g, j) => (j === i ? 1 - g : g)));
    else if (view.phase === "succession" && isKing && !view.reigned.includes(i)) act({ type: "crown", target: i });
  };
  const clickable = (i: number) =>
    (view.phase === "vote" && waiting) || (view.phase === "split" && isKing) || (view.phase === "succession" && isKing && !view.reigned.includes(i));

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>{view.round ? `Round ${view.round} of ${n}` : "Choosing a King"}</span>
          {view.mySignal && (
            <span className="flex items-center gap-1.5">
              your coin <Coin kind={view.mySignal} size={18} />
            </span>
          )}
        </div>

        <div className={`mt-4 grid gap-4 ${groupOf(0) !== null ? "md:grid-cols-2" : ""}`}>
          {(groupOf(0) !== null ? [0, 1] : [null]).map((g) => (
            <div key={String(g)} className={g !== null ? "rounded-2xl border border-gold-400/30 bg-black/15 p-2" : ""}>
              {g !== null && <div className="mb-2 text-center font-display text-sm font-bold tracking-[0.3em] text-gold-200">GROUP {"AB"[g]}</div>}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {view.seats.map((s, i) => {
                  if (g !== null && groupOf(i) !== g) return null;
                  const sig = prevSignal(i);
                  return (
                    <button
                      key={i}
                      onClick={() => clickPlayer(i)}
                      disabled={!clickable(i)}
                      className={`relative flex items-center gap-2 rounded-xl p-2 text-left transition ${
                        clickable(i) ? "bg-oxblood-900/70 ring-1 ring-gold-300/60 hover:bg-oxblood-800" : "bg-oxblood-950/40"
                      } ${view.myVote === i && view.phase === "vote" ? "ring-2 ring-gold-300" : ""}`}
                    >
                      <Avatar name={s.name} bot={s.bot} size={28} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 truncate text-[13px] font-semibold text-gold-50">
                          {view.king === i && <Crown size={14} />}
                          {i === seat ? "You" : s.name}
                        </div>
                        <div className="text-[11px] text-gold-200/80">
                          {view.points[i]} pt{view.points[i] === 1 ? "" : "s"}
                          {view.defied[i] ? " · defied" : ""}
                          {view.reigned.includes(i) && view.king !== i ? " · reigned" : ""}
                        </div>
                      </div>
                      {sig && (
                        <span title="coin shown last round" className="opacity-80">
                          <Coin kind={sig} size={20} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={waiting} deadline={view.deadline} total={view.phase === "defy" ? Math.min(20, turnSecs) : turnSecs} />

        {view.phase === "signal" && waiting && (
          <div className="mt-4 flex justify-center gap-4">
            {(["gold", "silver"] as const).map((c) => (
              <button
                key={c}
                onClick={() => act({ type: "signal", signal: c })}
                className={`flex flex-col items-center gap-1 rounded-2xl p-3 transition hover:-translate-y-1 ${view.mySignal === c ? "bg-gold-300/20 ring-2 ring-gold-300" : "bg-oxblood-950/40"}`}
              >
                <Coin kind={c} size={64} />
                <span className="font-display text-sm font-bold uppercase tracking-widest text-gold-100">{view.mySignal === c ? `keep ${c}` : c}</span>
              </button>
            ))}
          </div>
        )}
        {view.phase === "split" && isKing && (
          <div className="mt-4 flex justify-center">
            <FeltButton disabled={!okDraft} onClick={() => act({ type: "split", groups: draft })}>
              Announce the groups
            </FeltButton>
          </div>
        )}
        {view.phase === "defy" && waiting && (
          <div className="mt-4 flex justify-center gap-3">
            <FeltButton onClick={() => act({ type: "accept" })}>Accept</FeltButton>
            <FeltButton tone="garnet" onClick={() => act({ type: "defy" })}>
              Defy: switch to group {"AB"[1 - (view.groups?.[seat!] ?? 0)]}
            </FeltButton>
          </div>
        )}
      </Felt>

      <SideList title="Rounds" className="lg:w-80">
        {!view.history.length && <p className="text-sm text-ink-500">No rounds played yet.</p>}
        <ol className="space-y-2">
          {[...view.history].reverse().map((h) => (
            <li key={h.round} className="rounded-xl bg-paper-100 p-2 text-xs text-ink-700">
              <div className="mb-1 flex items-center gap-1 font-semibold">
                Round {h.round} · <Crown size={12} /> {h.king === seat ? "you" : view.seats[h.king]?.name}
              </div>
              {h.detail.map((d, g) => (
                <div key={g} className="flex flex-wrap items-center gap-1">
                  <b className="w-4">{"AB"[g]}</b>
                  {d.members.map((m) => (
                    <span key={m} className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 ${d.scorers.includes(m) ? "bg-jade-500/20 font-semibold text-jade-600" : "bg-paper-200"}`}>
                      <Coin kind={h.signals[m]} size={11} />
                      {m === seat ? "you" : view.seats[m]?.name.split(" ")[0]}
                    </span>
                  ))}
                </div>
              ))}
            </li>
          ))}
        </ol>
      </SideList>
    </div>
  );
}
