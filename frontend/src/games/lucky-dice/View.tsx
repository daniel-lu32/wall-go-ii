"use client";

import { useMemo, useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { Face, SRC_LABEL } from "./Face";

type Roll = { a: number; b: number; total: number; hit: boolean };
type V = {
  phase: "build" | "roll" | "done";
  stock: number;
  maxRent: number;
  deposit: number;
  pouches: (string | null)[];
  rentals: number[];
  locked: number[];
  me: { pool: { v: number; src: string }[]; dice: number[][] | null; targets: number[] | null; chance: number } | null;
  faces: [number[], number[]][] | null;
  allTargets: (number[] | null)[] | null;
  rolls: Roll[][];
  hits: number[];
  rollsEach: number;
  times: { build: number; roll: number };
};

function Chart({ d1, d2, targets, onPick }: { d1: number[]; d2: number[]; targets: number[]; onPick?: (t: number) => void }) {
  const counts = useMemo(() => {
    const c = Array<number>(25).fill(0);
    for (const a of d1) for (const b of d2) c[a + b] += 1;
    return c;
  }, [d1, d2]);
  const max = Math.max(...counts, 1);
  const lo = Math.max(2, counts.findIndex((x) => x > 0) - 1);
  const hiIdx = 24 - [...counts].reverse().findIndex((x) => x > 0);
  const hi = Math.min(24, Math.max(hiIdx + 1, lo + 8));
  return (
    <div className="flex h-36 items-end gap-1">
      {Array.from({ length: hi - lo + 1 }, (_, k) => lo + k).map((t) => {
        const on = targets.includes(t);
        return (
          <button key={t} disabled={!onPick} onClick={() => onPick?.(t)} className="group flex flex-1 flex-col items-center justify-end gap-1" title={`${t}: ${counts[t]}/36`}>
            <span className="text-[9px] text-gold-200/70">{counts[t] || ""}</span>
            <span
              className={`w-full rounded-t-md transition-all ${on ? "bg-gold-300" : "bg-gold-200/25 group-hover:bg-gold-200/45"}`}
              style={{ height: `${(counts[t] / max) * 92 + 2}px` }}
            />
            <span className={`text-[10px] font-bold ${on ? "text-gold-200" : "text-gold-200/50"}`}>{t}</span>
          </button>
        );
      })}
    </div>
  );
}

export default function LuckyDiceView({ view, seat, act }: ViewProps<V>) {
  const [picked, setPicked] = useState<number | null>(null);
  const [pending, setPending] = useState<number | null>(null);
  const me = view.me;
  const name = (i: number) => (i === seat ? "You" : view.seats[i]?.name);
  const locked = seat !== null && view.locked.includes(seat);
  const building = view.phase === "build" && seat !== null && !locked && !view.finished;
  const myRolls = seat !== null ? view.rolls[seat] : [];
  const mustRoll = view.phase === "roll" && seat !== null && myRolls.length < view.rollsEach;
  useSoundOn(view.phase, "turn", view.phase !== "done");
  useSoundOn(myRolls.length, "flip");

  const pool = me?.pool ?? [];
  const dice = me?.dice ?? null;
  const spare = dice ? pool.map((_, i) => i).filter((i) => !dice[0].includes(i) && !dice[1].includes(i)) : [];
  const vals = (ids: number[]) => ids.map((i) => pool[i].v);
  const targets = me?.targets ?? [];

  const swap = (i: number) => {
    if (!dice || !building) return;
    if (picked === null) return setPicked(i);
    if (picked === i) return setPicked(null);
    const where = (x: number) => (dice[0].includes(x) ? 0 : dice[1].includes(x) ? 1 : 2);
    const a = where(picked);
    const b = where(i);
    setPicked(null);
    if (a === b) return;
    const next = [dice[0].slice(), dice[1].slice()];
    if (a < 2) next[a] = next[a].map((x) => (x === picked ? i : x));
    if (b < 2) next[b] = next[b].map((x) => (x === i ? picked : x));
    act({ type: "build", d1: next[0], d2: next[1] });
  };

  const pickTarget = (t: number) => {
    if (!building) return;
    if (targets.length === 2) {
      if (!targets.includes(t)) act({ type: "targets", targets: [targets[1], t] });
      return;
    }
    if (pending === null || pending === t) return setPending(pending === t ? null : t);
    act({ type: "targets", targets: [pending, t] });
    setPending(null);
  };
  const shown = pending !== null && targets.length < 2 ? [...targets, pending] : targets;

  const status = (() => {
    if (view.finished) {
      const top = Math.max(...view.hits);
      const w = view.hits.map((h, i) => (h === top ? i : -1)).filter((i) => i >= 0);
      return `${w.map(name).join(" & ")} hit ${top} of ${view.rollsEach}.`;
    }
    if (view.phase === "build") {
      if (seat === null) return "The players are building their dice.";
      if (!view.pouches[seat]) return "Take a pouch: odd or even.";
      return locked ? "Locked in. Waiting for the others…" : `Rebuild your dice and call two totals. Hit chance ${Math.round(((me?.chance ?? 0) / 36) * 100)}%.`;
    }
    return mustRoll ? `Roll ${myRolls.length + 1} of ${view.rollsEach}.` : "Waiting for the others to finish rolling…";
  })();

  const DieRow = ({ label, ids }: { label: string; ids: number[] }) => (
    <div className="flex items-center gap-2">
      <span className="w-14 text-[10px] uppercase tracking-[0.2em] text-gold-200/70">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {ids.map((i) => (
          <button key={i} onClick={() => swap(i)} disabled={!building} title={SRC_LABEL[pool[i].src]}>
            <Face v={pool[i].v} src={pool[i].src} size={42} selected={picked === i} />
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        {view.phase === "build" && seat !== null && !view.pouches[seat] && (
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            {(["odd", "even"] as const).map((p) => (
              <button key={p} onClick={() => act({ type: "pouch", pouch: p })} className="rounded-2xl bg-black/25 p-4 text-left text-gold-100 ring-1 ring-gold-300/30 transition hover:bg-black/40 hover:ring-gold-300">
                <div className="font-display text-lg font-bold capitalize">{p} pouch</div>
                <div className="mt-2 flex gap-1">
                  {(p === "odd" ? [1, 3, 5, 7, 9, 11] : [2, 4, 6, 8, 10, 12]).map((v) => (
                    <Face key={v} v={v} src={p} size={30} />
                  ))}
                </div>
                <div className="mt-1 text-xs text-gold-200/70">plus a standard die</div>
              </button>
            ))}
          </div>
        )}

        {dice && seat !== null && view.pouches[seat] && (
          <>
            <div className="space-y-2">
              <DieRow label="die 1" ids={dice[0]} />
              <DieRow label="die 2" ids={dice[1]} />
              {spare.length > 0 && <DieRow label="spare" ids={spare} />}
            </div>
            {building && <p className="mt-2 text-xs text-gold-200/60">Tap two faces to swap them. Tap two bars below to call your totals; a new tap replaces the older call.</p>}
            <div className="mt-3 rounded-2xl bg-black/20 p-3">
              <div className="mb-1 flex justify-between text-[11px] uppercase tracking-[0.2em] text-gold-200/70">
                <span>odds of each total (out of 36)</span>
                <span>
                  calling {targets.join(" & ") || "—"} · {Math.round(((me?.chance ?? 0) / 36) * 100)}%
                </span>
              </div>
              <Chart d1={vals(dice[0])} d2={vals(dice[1])} targets={shown} onPick={building ? pickTarget : undefined} />
            </div>
          </>
        )}

        {view.phase !== "build" && seat !== null && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {myRolls.map((r, k) => (
              <span key={k} className={`flex items-center gap-0.5 rounded-lg px-1.5 py-1 ${r.hit ? "bg-jade-500/30 ring-1 ring-jade-400" : "bg-black/25"}`}>
                <Face v={r.a} size={22} />
                <Face v={r.b} size={22} />
                <b className={`ml-1 text-sm ${r.hit ? "text-jade-400" : "text-gold-200/60"}`}>{r.total}</b>
              </span>
            ))}
          </div>
        )}

        <div className="mt-4 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={building || mustRoll} deadline={view.deadline} total={view.phase === "build" ? view.times.build : view.times.roll} />

        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {building && view.pouches[seat!] && (
            <>
              <FeltButton tone="ghost" disabled={!view.stock || view.rentals[seat!] >= view.maxRent} onClick={() => act({ type: "rent" })}>
                Rent a die · {view.stock} left (deposit {view.deposit})
              </FeltButton>
              <FeltButton onClick={() => act({ type: "lock" })}>{targets.length === 2 ? "Lock in" : "Lock in (call the likeliest)"}</FeltButton>
            </>
          )}
          {view.phase === "build" && locked && !view.finished && (
            <FeltButton tone="ghost" onClick={() => act({ type: "lock", value: false })}>
              Unlock
            </FeltButton>
          )}
          {mustRoll && (
            <>
              <FeltButton onClick={() => act({ type: "roll" })}>Roll</FeltButton>
              <FeltButton tone="ghost" onClick={() => act({ type: "roll", all: true })}>
                Roll the rest
              </FeltButton>
            </>
          )}
        </div>
      </Felt>

      <SideList title="The table" className="lg:w-80">
        <ul className="space-y-2">
          {view.seats.map((s, p) => (
            <li key={p} className="rounded-xl bg-paper-100 px-2.5 py-2">
              <div className="flex items-center gap-2 text-sm text-ink-800">
                <Avatar name={s.name} bot={s.bot} size={22} />
                <span className="flex-1 truncate font-semibold">{name(p)}</span>
                <span className="text-xs text-ink-400">
                  {view.pouches[p] ?? "…"}
                  {view.rentals[p] ? " + rental" : ""}
                </span>
                {view.phase !== "build" && (
                  <b className="w-12 text-right">
                    {view.hits[p]}/{view.rolls[p].length}
                  </b>
                )}
                {view.phase === "build" && <span className="text-[10px] text-ink-400">{view.locked.includes(p) ? "locked" : ""}</span>}
              </div>
              {view.faces && view.faces[p] && (
                <div className="mt-1.5 text-xs text-ink-500">
                  [{view.faces[p][0].join(" ")}] + [{view.faces[p][1].join(" ")}] · calling {view.allTargets?.[p]?.join(" & ")}
                </div>
              )}
            </li>
          ))}
        </ul>
      </SideList>
    </div>
  );
}
