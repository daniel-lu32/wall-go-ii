"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";

type Hint = { by: number | null; a: number | null; b: number | null; value: number | null; secret: boolean };
type Past = { round: number; rule: string; target: [number, number]; answer: number; winner: number | null };
type V = {
  phase: "test" | "last" | "reveal" | "over";
  round: number;
  rounds: number;
  target: [number, number];
  hints: Hint[];
  active: number | null;
  tests: number;
  maxTests: number;
  locked: number[];
  passed: number[];
  scores: number[];
  secretLeft: boolean[];
  doubleLeft: boolean[];
  rule: string | null;
  answer: number | null;
  winner: number | null;
  past: Past[];
  range: [number, number];
  time: number | null;
};

const Sign = ({ className = "" }: { className?: string }) => <span className={`text-gold-300 drop-shadow-[0_0_10px_rgba(229,198,126,.55)] ${className}`}>✦</span>;

function NumberBox({ value, onChange, min, max, label, wide = false }: { value: string; onChange: (v: string) => void; min?: number; max?: number; label: string; wide?: boolean }) {
  return (
    <input
      aria-label={label}
      inputMode="numeric"
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/[^\d-]/g, "").slice(0, 10))}
      onBlur={() => {
        if (min === undefined || max === undefined || value === "") return;
        const n = Math.max(min, Math.min(max, Number(value) || min));
        onChange(String(n));
      }}
      className={`${wide ? "w-32" : "w-16"} rounded-xl border border-gold-400/40 bg-oxblood-950/60 px-2 py-1.5 text-center font-display text-2xl font-bold text-gold-100 tabular-nums outline-none focus:border-gold-300 focus:ring-2 focus:ring-gold-300/40`}
    />
  );
}

export default function StrangeSumsView({ view, seat, act }: ViewProps<V>) {
  const n = view.scores.length;
  const me = seat !== null && seat < n ? seat : null;
  const name = (p: number) => (p === me ? "You" : (view.seats[p]?.name ?? `Seat ${p + 1}`));
  const [a, setA] = useState("1");
  const [b, setB] = useState("1");
  const [guess, setGuess] = useState("");
  const [double, setDouble] = useState(false);
  const live = view.phase === "test" || view.phase === "last";
  const testing = live && view.phase === "test" && view.active === me;
  const out = me !== null && view.locked.includes(me);
  const passed = me !== null && view.passed.includes(me);
  const canAnswer = me !== null && live && !out && !passed;
  const [x, y] = view.target;
  useEffect(() => {
    setGuess("");
    setDouble(false);
  }, [view.round]);
  useSoundOn(view.hints.length, "chip", view.hints.length > 1);
  useSoundOn(testing ? `${view.round}-${view.tests}` : null, "turn", testing);
  useSoundOn(view.winner !== null ? `${view.round}-won` : null, view.winner === me ? "win" : "error", view.winner !== null);

  const lo = view.range[0];
  const hi = view.range[1];
  const num = (s: string) => Math.max(lo, Math.min(hi, Number(s) || lo));
  const submitTest = (secret: boolean) => act({ type: "test", a: num(a), b: num(b), secret });
  const submitAnswer = () => {
    if (guess === "" || guess === "-" || !Number.isFinite(Number(guess))) return;
    act({ type: "answer", value: Math.trunc(Number(guess)), double });
  };

  const status = (() => {
    if (view.phase === "over") return "Every sign is done. The highest score wins.";
    if (view.phase === "reveal") {
      if (view.winner === null) return `Nobody cracked it. ${x} ✦ ${y} = ${view.answer}.`;
      return `${view.winner === me ? "You" : name(view.winner)} cracked it: ${x} ✦ ${y} = ${view.answer}.`;
    }
    if (view.phase === "last") {
      if (out) return "You're out of this round. Last call for everyone else…";
      if (passed) return "You passed. Waiting for the others…";
      return me === null ? "Last call…" : "Last call: answer now, or pass.";
    }
    if (out) return "You answered wrong and sit out this sign.";
    if (testing) return "Your turn: feed the sign two numbers. You can answer any time.";
    return view.active !== null ? `${name(view.active)} is testing… You can answer any time.` : "";
  })();

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>
            sign {view.round} of {view.rounds}
          </span>
          <span>
            test {Math.min(view.tests, view.maxTests)} of {view.maxTests}
          </span>
        </div>

        <div className="mt-4 flex flex-col items-center">
          <div className="flex items-center gap-3 font-display text-5xl font-black text-gold-100 sm:text-6xl">
            <span className="tabular-nums">{x}</span>
            <Sign />
            <span className="tabular-nums">{y}</span>
            <span className="text-gold-200/60">=</span>
            {view.answer !== null ? (
              <span className="rounded-2xl bg-gold-300 px-3 text-ink-950 tabular-nums">{view.answer}</span>
            ) : (
              <span className="rounded-2xl bg-black/30 px-4 text-gold-300 ring-1 ring-gold-300/40">?</span>
            )}
          </div>
          {view.rule && (
            <p className="mt-3 rounded-full bg-black/25 px-4 py-1.5 text-center text-sm text-gold-100">
              a <Sign /> b = <b className="text-gold-200">{view.rule}</b>
            </p>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {view.hints.map((h, i) => (
            <div key={i} className={`flex items-center gap-2 rounded-xl px-3 py-1.5 ${i === view.hints.length - 1 && live ? "bg-gold-300/15 ring-1 ring-gold-300/40" : "bg-black/20"}`}>
              {h.value === null ? (
                <span className="flex-1 text-sm italic text-gold-100/60">🔒 tested in secret</span>
              ) : (
                <span className="flex flex-1 items-baseline gap-1.5 font-display text-xl font-bold text-gold-100 tabular-nums">
                  {h.a} <Sign className="text-lg" /> {h.b} <span className="text-gold-200/60">=</span> <span className="text-gold-200">{h.value}</span>
                  {h.secret && <span className="ml-1 text-xs font-normal text-gold-100/50">🔒</span>}
                </span>
              )}
              <span className="max-w-28 truncate text-[11px] text-gold-100/55">{h.by === null ? "given" : name(h.by)}</span>
            </div>
          ))}
        </div>

        {testing && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3 rounded-2xl bg-black/20 p-3">
            <NumberBox label="left number" value={a} onChange={setA} min={lo} max={hi} />
            <Sign className="font-display text-3xl" />
            <NumberBox label="right number" value={b} onChange={setB} min={lo} max={hi} />
            <FeltButton onClick={() => submitTest(false)}>Test</FeltButton>
            <FeltButton tone="ghost" disabled={!view.secretLeft[me!]} onClick={() => submitTest(true)}>
              {view.secretLeft[me!] ? "Test in secret (once)" : "Secret test used"}
            </FeltButton>
          </div>
        )}

        {canAnswer && (
          <form
            className="mt-4 flex flex-wrap items-center justify-center gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              submitAnswer();
            }}
          >
            <span className="font-display text-xl font-bold text-gold-100">
              {x} <Sign /> {y} =
            </span>
            <NumberBox label="your answer" value={guess} onChange={setGuess} wide />
            <label className={`flex items-center gap-1.5 text-sm ${view.doubleLeft[me!] ? "text-gold-100/85" : "text-gold-100/35"}`}>
              <input type="checkbox" className="size-4 accent-[#d2aa5a]" disabled={!view.doubleLeft[me!]} checked={double} onChange={(e) => setDouble(e.target.checked)} />
              Double or nothing{view.doubleLeft[me!] ? "" : " (used)"}
            </label>
            <FeltButton tone="garnet" disabled={guess === "" || guess === "-"} onClick={submitAnswer}>
              Answer
            </FeltButton>
            {view.phase === "last" && (
              <FeltButton tone="ghost" onClick={() => act({ type: "pass" })}>
                Pass
              </FeltButton>
            )}
          </form>
        )}

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={testing || (view.phase === "last" && canAnswer)} deadline={view.finished ? null : view.deadline} total={view.time ?? undefined} />

        {view.past.length > 0 && (
          <div className="mt-4 space-y-1 rounded-2xl bg-black/20 p-3 text-xs text-gold-100/85">
            {[...view.past].reverse().map((p) => (
              <div key={p.round} className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-[10px] uppercase tracking-[0.2em] text-gold-200/60">sign {p.round}</span>
                <span>
                  a <Sign /> b = <b>{p.rule}</b>
                </span>
                <span className="text-gold-100/60">· {p.winner === null ? "nobody cracked it" : `cracked by ${name(p.winner)}`}</span>
              </div>
            ))}
          </div>
        )}
      </Felt>

      <div className="flex flex-col gap-4 lg:w-72">
        <SideList title="Scores">
          <div className="space-y-1">
            {Array.from({ length: n }, (_, p) => (
              <div key={p} className={`flex items-center gap-2 rounded-xl px-1.5 py-1 ${p === me ? "bg-gold-100/50" : ""}`}>
                <Avatar name={view.seats[p]?.name ?? "?"} bot={view.seats[p]?.bot} size={22} />
                <span className="flex-1 truncate text-sm font-semibold text-ink-800">
                  {name(p)}
                  {view.active === p && <span className="ml-1 text-[10px] font-normal text-ink-500">testing</span>}
                  {view.locked.includes(p) && live && <span className="ml-1 text-[10px] font-normal text-garnet-600">out</span>}
                </span>
                <span className={`text-xs ${view.secretLeft[p] ? "" : "opacity-25 grayscale"}`} title={view.secretLeft[p] ? "secret test available" : "secret test used"}>
                  🔒
                </span>
                <span className={`text-[11px] font-bold text-oxblood-700 ${view.doubleLeft[p] ? "" : "opacity-25"}`} title={view.doubleLeft[p] ? "double or nothing available" : "double or nothing used"}>
                  ×2
                </span>
                <b className="w-7 text-right tabular-nums text-oxblood-800">{view.scores[p]}</b>
              </div>
            ))}
          </div>
        </SideList>
      </div>
    </div>
  );
}
