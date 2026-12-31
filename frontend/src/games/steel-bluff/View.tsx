"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";

type Gear = { left: string; right: string };
type Blow = { attacker: number; target: number; hand: string; shield?: string; call?: string; truth?: boolean; blocked?: boolean; fallen?: number[] };
type V = {
  phase: "arm" | "attack" | "respond" | "shield";
  teams: number[];
  alive: boolean[];
  hits: { left: number; right: number }[];
  life: number;
  attacking: number;
  attacker: number | null;
  pending: Blow | null;
  armed: boolean[];
  history: Blow[];
  attacks: number;
  maxAttacks: number;
  fallenGear: Record<string, Gear | null>;
  leaders: (number | null)[];
  me: { team: number; gear: Gear | null; supply: Record<string, number>; teamGear: Record<string, Gear | null> } | null;
  winner: number | null;
  turnTime: number;
  armTime: number;
};

const TEAM = ["Gold", "Crimson"];
const ICON: Record<string, string> = { sword: "⚔️", shield: "🛡️", bare: "✋" };
const HANDS = ["left", "right"] as const;

export default function SteelBluffView({ view, seat, act }: ViewProps<V>) {
  const me = view.me;
  const [gear, setGear] = useState<Gear>({ left: "shield", right: "sword" });
  const [target, setTarget] = useState<number | null>(null);
  useEffect(() => setTarget(null), [view.attacks, view.attacker]);
  const name = (s: number) => (s === seat ? "You" : view.seats[s]?.name);
  const arming = !!me && view.phase === "arm" && !me.gear && !view.finished;
  const attacking = view.phase === "attack" && view.attacker === seat && !view.finished;
  const responding = view.phase === "respond" && view.pending?.target === seat && !view.finished;
  const pressing = view.phase === "shield" && view.attacker === seat && !view.finished;
  useSoundOn(view.attacks, "flip");
  useSoundOn(attacking || responding || pressing ? `${view.phase}${view.attacks}` : null, "turn", attacking || responding || pressing);

  const supplyLeft = (item: string) => (me ? me.supply[item] - HANDS.filter((h) => gear[h] === item).length : 0);
  const gearOk = !!me && ["sword", "shield"].every((i) => supplyLeft(i) >= 0);
  // if teammates have used up what we'd picked, fall back to something we can still carry
  useEffect(() => {
    if (!me || me.gear || gearOk) return;
    const pick = (want: string) => (me.supply[want] > 0 ? want : "bare");
    const left = pick("shield");
    const right = me.supply.sword > 0 ? "sword" : left === "shield" && me.supply.shield > 1 ? "shield" : "bare";
    setGear({ left, right });
  }, [me?.supply.sword, me?.supply.shield]); // eslint-disable-line react-hooks/exhaustive-deps
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

  const status = (() => {
    if (view.finished) return view.winner === null ? "A draw." : `${TEAM[view.winner]} wins.`;
    if (view.phase === "arm") return arming ? "Arm both hands." : "Waiting for everyone to arm…";
    const a = view.attacker!;
    if (view.phase === "attack") return attacking ? "Your attack: pick a target and a hand." : `${view.seats[a].name} (${TEAM[view.teams[a]]}) is attacking…`;
    const p = view.pending!;
    if (view.phase === "respond") return responding ? `${view.seats[p.attacker].name} swings at you with the ${p.hand} hand!` : `${view.seats[p.target].name} must answer the blow.`;
    return pressing ? `${view.seats[p.target].name} raised a ${p.shield}-hand shield. Call it?` : `${view.seats[a].name} decides whether to call the shield.`;
  })();

  const card = (p: number) => {
    const s = view.seats[p];
    const dead = !view.alive[p];
    const lead = view.leaders[view.teams[p]] === p;
    const shown = view.fallenGear[String(p)] ?? (me && view.teams[p] === me.team ? me.teamGear[String(p)] : null);
    const enemy = me ? view.teams[p] !== me.team : false;
    const pickable = attacking && enemy && !dead;
    const hot = view.pending && (view.pending.target === p || view.pending.attacker === p);
    return (
      <button
        key={p}
        disabled={!pickable}
        onClick={() => setTarget(p)}
        className={`flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left transition ${dead ? "opacity-40 grayscale" : ""} ${target === p ? "bg-garnet-500/40 ring-2 ring-garnet-300" : hot ? "bg-gold-300/20 ring-1 ring-gold-300" : "bg-black/20"} ${pickable ? "hover:bg-black/35" : "cursor-default"}`}
      >
        <Avatar name={s.name} bot={s.bot} size={26} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-gold-50">
            {name(p)} {lead && "👑"} {dead && "✝"}
          </div>
          <div className="flex gap-2 text-[10px] text-gold-200/70">
            {HANDS.map((h) => (
              <span key={h}>
                {h[0].toUpperCase()}: {shown ? ICON[shown[h]] : "?"}
                {view.hits[p][h] > 0 && <b className="text-garnet-300"> {"✕".repeat(Math.min(view.hits[p][h], view.life))}</b>}
              </span>
            ))}
          </div>
        </div>
        {view.attacker === p && !view.finished && view.phase !== "arm" && <span className="text-xs">⚔️</span>}
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        {me && (
          <div className="mb-3 flex items-center justify-between rounded-2xl bg-oxblood-950/40 px-3 py-2 text-sm text-gold-100">
            <span>
              You fight for <b className={me.team === 0 ? "text-gold-300" : "text-garnet-300"}>{TEAM[me.team]}</b>
              {view.leaders[me.team] !== null && <> · Leader: <b>{name(view.leaders[me.team]!)}</b></>}
            </span>
            {me.gear && (
              <span>
                {ICON[me.gear.left]} {ICON[me.gear.right]}
              </span>
            )}
          </div>
        )}

        {arming ? (
          <div className="flex flex-col items-center gap-3">
            <div className="flex gap-6">
              {HANDS.map((h) => (
                <div key={h} className="flex flex-col items-center gap-2">
                  <span className="text-xs uppercase tracking-[0.2em] text-gold-200/80">{h} hand</span>
                  {(["sword", "shield", "bare"] as const).map((item) => (
                    <button
                      key={item}
                      onClick={() => setGear((g) => ({ ...g, [h]: item }))}
                      className={`flex w-28 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold capitalize ${gear[h] === item ? "bg-gold-300 text-ink-950" : "bg-black/25 text-gold-100 hover:bg-black/40"}`}
                    >
                      <span className="text-lg">{ICON[item]}</span> {item === "bare" ? "nothing" : item}
                    </button>
                  ))}
                </div>
              ))}
            </div>
            <p className={`text-xs ${gearOk ? "text-gold-200/80" : "text-garnet-300"}`}>
              Team supply after this: {plural(supplyLeft("sword"), "sword")}, {plural(supplyLeft("shield"), "shield")}
            </p>
            {me && (
              <div className="flex flex-wrap justify-center gap-2 text-xs text-gold-100/80">
                {Object.entries(me.teamGear).map(([p, g]) =>
                  Number(p) === seat ? null : (
                    <span key={p} className="rounded-full bg-black/25 px-2 py-0.5">
                      {view.seats[Number(p)].name}: {g ? `${ICON[g.left]} ${ICON[g.right]}` : "arming…"}
                    </span>
                  ),
                )}
              </div>
            )}
            <FeltButton disabled={!gearOk} onClick={() => act({ type: "arm", ...gear })}>
              Arm
            </FeltButton>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {[0, 1].map((t) => (
              <div key={t} className={`rounded-2xl p-2 ring-1 ${t === 0 ? "ring-gold-400/40" : "ring-garnet-400/40"} ${view.attacking === t && !view.finished && view.phase !== "arm" ? "bg-white/5" : ""}`}>
                <div className={`mb-1.5 text-center font-display text-sm font-bold uppercase tracking-[0.25em] ${t === 0 ? "text-gold-300" : "text-garnet-300"}`}>{TEAM[t]}</div>
                <div className="space-y-1.5">{view.seats.map((_, p) => (view.teams[p] === t ? card(p) : null))}</div>
              </div>
            ))}
          </div>
        )}

        {me && view.phase === "arm" && me.gear && !view.finished && (
          <div className="mt-3 flex justify-center">
            <FeltButton tone="ghost" className="h-9 px-3 text-sm" onClick={() => act({ type: "unarm" })}>
              Change arms
            </FeltButton>
          </div>
        )}

        {attacking && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <span className="text-sm text-gold-100/80">{target === null ? "Click an enemy, then strike with:" : `Strike ${view.seats[target].name} with:`}</span>
            {HANDS.map((h) => (
              <FeltButton key={h} disabled={target === null} onClick={() => act({ type: "attack", target, hand: h })}>
                {h === "left" ? "Left" : "Right"} sword
              </FeltButton>
            ))}
          </div>
        )}
        {responding && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <FeltButton tone="garnet" onClick={() => act({ type: "respond", how: "call" })}>
              Call the bluff
            </FeltButton>
            {HANDS.map((h) => (
              <FeltButton key={h} disabled={view.hits[seat!][h] >= view.life} onClick={() => act({ type: "respond", how: "shield", hand: h })}>
                {h === "left" ? "Left" : "Right"} shield
              </FeltButton>
            ))}
            <FeltButton tone="ghost" onClick={() => act({ type: "respond", how: "take" })}>
              Take the blow
            </FeltButton>
          </div>
        )}
        {pressing && (
          <div className="mt-4 flex justify-center gap-3">
            <FeltButton tone="garnet" onClick={() => act({ type: "press", call: true })}>
              Call the shield
            </FeltButton>
            <FeltButton tone="ghost" onClick={() => act({ type: "press", call: false })}>
              Let it block
            </FeltButton>
          </div>
        )}

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={arming || attacking || responding || pressing} deadline={view.finished ? null : view.deadline} total={view.phase === "arm" ? view.armTime : view.turnTime} />
      </Felt>

      <div className="flex flex-col gap-4 lg:w-72">
        <SideList title={`Blows (${view.attacks}/${view.maxAttacks})`}>
          {view.history.length === 0 ? (
            <p className="text-xs text-ink-500">No blows yet.</p>
          ) : (
            <ul className="space-y-1 text-xs text-ink-700">
              {[...view.history].reverse().map((b, i) => (
                <li key={i} className="rounded-lg bg-paper-100 px-2 py-1">
                  <b>{name(b.attacker)}</b> → <b>{name(b.target)}</b> ({b.hand})
                  {b.shield && <> · 🛡️ {b.shield}</>}
                  {b.call && <> · called the {b.call}: {b.truth ? "real" : "bluff"}</>}
                  {b.blocked && <> · blocked</>}
                  {b.fallen && b.fallen.length > 0 && <span className="text-garnet-700"> · {b.fallen.map(name).join(", ")} fell</span>}
                </li>
              ))}
            </ul>
          )}
        </SideList>
      </div>
    </div>
  );
}
