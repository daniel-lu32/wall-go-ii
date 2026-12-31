"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { Square } from "./Square";

type V = {
  phase: "memorize" | "hunt" | "answer" | "result";
  cells: (string | null)[];
  labels: string;
  flipped: number[];
  target: number | null;
  count: number;
  buzzer: number | null;
  locked: number[];
  score: number[];
  goal: number;
  huntEnds: number | null;
  last: { seat: number | null; squares: number[]; right: boolean; expr: string | null; target: number } | null;
  memorize: number;
  steal: boolean;
};

export default function SnapSumsView({ view, seat, act }: ViewProps<V>) {
  const [picks, setPicks] = useState<number[]>([]);
  const answering = view.phase === "answer" && view.buzzer === seat && !view.finished;
  const canBuzz = seat !== null && view.phase === "hunt" && !view.locked.includes(seat) && !view.finished;
  useEffect(() => setPicks([]), [view.phase, view.buzzer, view.target]);
  useSoundOn(view.target, "flip", view.phase === "hunt");
  useSoundOn(view.buzzer, "chip", view.buzzer !== null);
  useSoundOn(view.last ? `${view.last.target}-${view.last.seat}-${view.last.right}` : null, view.last?.right ? "join" : "error", view.phase === "result");

  const pick = (i: number) => setPicks((p) => (p.includes(i) ? p.filter((x) => x !== i) : p.length < 3 ? [...p, i] : p));
  const submit = () => picks.length === 3 && act({ type: "answer", squares: picks });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (e.code === "Space" && canBuzz) {
        e.preventDefault();
        act({ type: "buzz" });
      } else if (answering) {
        const k = e.key.toUpperCase();
        const i = view.labels.indexOf(k);
        if (k.length === 1 && i >= 0) pick(i);
        else if (e.key === "Backspace") setPicks((p) => p.slice(0, -1));
        else if (e.key === "Enter") submit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const name = (s: number) => (s === seat ? "You" : view.seats[s]?.name);
  const state = (i: number): "idle" | "picked" | "right" | "wrong" | "shown" => {
    if (answering && picks.includes(i)) return "picked";
    if (view.phase === "result" && view.last?.squares.includes(i)) return view.last.seat === null ? "shown" : view.last.right ? "right" : "wrong";
    return "idle";
  };

  const status = (() => {
    if (view.finished) return view.events[view.events.length - 1]?.text ?? "Match over.";
    switch (view.phase) {
      case "memorize":
        return "Memorise the grid!";
      case "hunt":
        if (seat !== null && view.locked.includes(seat)) return "You're locked out of this one.";
        return view.steal ? "Steal! Buzz if you know it." : "Buzz when you can make it.";
      case "answer":
        return answering ? "Name three squares: digit, operator, digit." : `${view.seats[view.buzzer!].name} is answering…`;
      case "result":
        return view.last?.seat === null ? `Nobody: ${view.last.expr} = ${view.last.target}.` : view.last?.right ? `${name(view.last.seat!)}: right!` : `${name(view.last!.seat!)}: wrong.`;
    }
  })();
  const deadline = view.finished ? null : view.phase === "hunt" ? view.huntEnds : view.phase === "result" ? null : view.deadline;
  const total = view.phase === "memorize" ? view.memorize : view.phase === "answer" ? 10 : view.steal ? 20 : 30;
  const preview = picks.map((i) => view.labels[i]).join(" ");

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>{view.phase === "memorize" ? "memorise" : `number ${view.count}`}</span>
          <span>first to {view.goal}</span>
        </div>
        <div className="mt-2 flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:justify-center">
          <div className="grid w-full max-w-[19rem] grid-cols-4 gap-2">
            {view.cells.map((c, i) => (
              <Square key={i} label={view.labels[i]} value={c} state={state(i)} order={answering && picks.includes(i) ? picks.indexOf(i) : undefined} onClick={answering ? () => pick(i) : undefined} />
            ))}
          </div>
          <div className="flex min-w-36 flex-col items-center gap-3">
            {view.target !== null && view.phase !== "memorize" ? (
              <div className="flex flex-col items-center">
                <span className="text-[11px] uppercase tracking-[0.3em] text-gold-200/80">make</span>
                <span key={view.target} className="animate-pop font-display text-7xl font-bold text-gold-200 drop-shadow">
                  {view.target}
                </span>
              </div>
            ) : (
              <span className="font-display text-xl text-gold-100/80">Look closely…</span>
            )}
            {canBuzz && (
              <button
                onClick={() => act({ type: "buzz" })}
                className="size-28 rounded-full bg-[radial-gradient(circle_at_35%_30%,#ff8a7a,#b3172f_60%,#6d0c1b)] font-display text-2xl font-bold tracking-widest text-paper-50 shadow-[0_10px_0_#4a0812,0_16px_24px_-6px_rgb(0_0_0/.6)] transition active:translate-y-2 active:shadow-[0_2px_0_#4a0812]"
              >
                BUZZ
              </button>
            )}
            {answering && (
              <div className="flex flex-col items-center gap-2">
                <span className="min-h-8 font-display text-2xl tracking-[0.3em] text-gold-100">{preview || "· · ·"}</span>
                <div className="flex gap-2">
                  <FeltButton tone="ghost" className="h-9 px-3 text-sm" onClick={() => setPicks([])}>
                    Clear
                  </FeltButton>
                  <FeltButton className="h-9 px-4 text-sm" disabled={picks.length !== 3} onClick={submit}>
                    Answer
                  </FeltButton>
                </div>
              </div>
            )}
            {view.phase === "answer" && !answering && view.buzzer !== null && (
              <div className="flex items-center gap-2 rounded-full bg-black/25 px-3 py-1.5 text-sm font-semibold text-gold-100">
                <Avatar name={view.seats[view.buzzer].name} bot={view.seats[view.buzzer].bot} size={22} /> buzzed
              </div>
            )}
            {view.phase === "result" && view.last?.expr && (
              <div className={`rounded-full px-3 py-1 font-display text-xl font-bold ${view.last.right || view.last.seat === null ? "bg-jade-500/25 text-jade-400" : "bg-garnet-500/25 text-garnet-300"}`}>
                {view.last.expr} {view.last.right || view.last.seat === null ? "=" : "≠"} {view.last.target}
              </div>
            )}
          </div>
        </div>

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={canBuzz || answering} deadline={deadline} total={total} />
      </Felt>

      <div className="flex flex-col gap-4 lg:w-72">
        <SideList title="Points">
          <ul className="space-y-1.5">
            {view.seats
              .map((s, p) => ({ s, p }))
              .sort((a, b) => view.score[b.p] - view.score[a.p])
              .map(({ s, p }) => (
                <li key={p} className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ${p === seat ? "bg-gold-100/60" : "bg-paper-100"}`}>
                  <Avatar name={s.name} bot={s.bot} size={22} />
                  <span className="flex-1 truncate text-sm font-semibold text-ink-800">{name(p)}</span>
                  {view.locked.includes(p) && view.phase !== "result" && !view.finished && <span className="text-xs text-garnet-600">locked</span>}
                  <span className="flex gap-0.5">
                    {Array.from({ length: view.goal }, (_, k) => (
                      <span key={k} className={`size-2 rounded-full ${k < view.score[p] ? "bg-oxblood-700" : "bg-ink-200"}`} />
                    ))}
                  </span>
                  <b className="w-5 text-right text-oxblood-800">{view.score[p]}</b>
                </li>
              ))}
          </ul>
        </SideList>
      </div>
    </div>
  );
}
