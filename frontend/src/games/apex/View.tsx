"use client";

import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { HABITAT, Medallion } from "./Animals";

type Role = { name: string; rank: number; home: string | null; hungry: boolean; goal: string };
type Me = {
  role: string;
  alive: boolean;
  where: string | null;
  mustReturn: boolean;
  peeked: number | null;
  attack: number | null;
  decided: boolean;
  canAttack: boolean;
  mates: number[];
  fed: number[];
  hungry: boolean;
  champion: number | null;
  canChampion: boolean;
  notes: { round: number; text: string }[];
};
type Death = { seat: number; role: string; how: string };
type V = {
  phase: "peek" | "move" | "hunt" | "done";
  round: number;
  rounds: number;
  roles: Record<string, Role>;
  inPlay: string[];
  alive: boolean[];
  fallen: Record<string, string>;
  where: Record<string, string>;
  history: { round: number; where: Record<string, string>; deaths: Death[] }[];
  me: Me | null;
  timers: Record<string, number>;
  reveal: { roles: string[]; winners: number[]; champion: number | null } | null;
};

const HABITATS = ["plains", "river", "sky", "forest"];

export default function ApexView({ view, seat, act }: ViewProps<V>) {
  const me = view.me;
  const role = me ? view.roles[me.role] : null;
  const name = (i: number) => (i === seat ? "You" : view.seats[i]?.name);
  const myTurn =
    !!me &&
    me.alive &&
    !view.finished &&
    ((view.phase === "peek" && me.peeked === null) || (view.phase === "move" && !me.where) || me.canAttack);
  useSoundOn(`${view.phase}.${view.round}`, "turn", myTurn);
  useSoundOn(view.history.length, "flip");

  const status = (() => {
    if (view.finished) return "The chain has settled.";
    if (!me) return view.phase === "peek" ? "Everyone is peeking…" : view.phase === "move" ? "The animals are on the move…" : "The hunt is on…";
    if (!me.alive) return "You've fallen. Watch how it ends.";
    if (view.phase === "peek") return me.peeked === null ? "Choose one player to peek at." : "Waiting for the others to peek…";
    if (view.phase === "move") {
      if (me.mustReturn) return `You were away last round: back to the ${HABITAT[me.where ?? "plains"].name} you go.`;
      return me.where ? `Heading for the ${HABITAT[me.where].name}. You can still change your mind.` : "Talk it over, then pick a habitat.";
    }
    if (me.canAttack) return "Attack an animal here, or hold back.";
    if (me.decided) return me.attack !== null ? `You go after ${name(me.attack)}. Waiting for the hunt…` : "You hold back. Waiting for the hunt…";
    return role && role.rank === 5 && me.role !== "mouse" ? "Nothing is below you on the chain. Lie low…" : "The hunt is on…";
  })();

  const hungerNote = (() => {
    if (!me || !me.hungry || !me.alive || view.finished) return null;
    if (me.fed.includes(view.round)) return "Fed this round.";
    if (view.round <= 1) return "Eat by the end of round 2.";
    return me.fed.includes(view.round - 1) ? "Eat by the end of next round." : "Eat this round or starve!";
  })();

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>{view.phase === "peek" ? "The deal" : view.finished ? "Final" : `Round ${view.round} of ${view.rounds}`}</span>
          <span>{view.phase === "hunt" ? "hunt" : view.phase === "move" ? "move" : ""}</span>
        </div>

        {me && role && (
          <div className={`mt-3 flex items-center gap-3 rounded-2xl bg-oxblood-950/40 p-3 ${me.alive ? "" : "opacity-70"}`}>
            <Medallion role={me.role} size={56} dim={!me.alive} />
            <div className="min-w-0 flex-1">
              <div className="font-display text-lg font-bold text-gold-50">
                You are the {role.name}
                <span className="ml-2 text-xs font-normal tracking-widest text-gold-200/70">
                  RANK {role.rank} · {role.home ? `HOME: ${HABITAT[role.home].name.toUpperCase()}` : "NO HOME"}
                </span>
              </div>
              <div className="text-sm text-gold-100/90">{role.goal}</div>
              {hungerNote && <div className={`mt-0.5 text-xs font-semibold ${hungerNote.endsWith("!") ? "text-garnet-300" : "text-gold-300"}`}>{hungerNote}</div>}
            </div>
            {!me.alive && <span className="rounded-full bg-garnet-700 px-3 py-1 text-xs font-bold uppercase tracking-widest text-gold-100">fallen</span>}
          </div>
        )}

        {view.phase === "peek" && me && me.peeked === null && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {view.seats.map((s, i) =>
              i === seat ? null : (
                <FeltButton key={i} tone="ghost" className="h-9 px-3 text-sm" onClick={() => act({ type: "peek", target: i })}>
                  Peek at {s.name}
                </FeltButton>
              ),
            )}
          </div>
        )}

        {view.phase !== "peek" && (
          <div className="mt-4 grid grid-cols-2 gap-2">
            {HABITATS.map((h) => {
              const hab = HABITAT[h];
              const here = Object.entries(view.where)
                .filter(([, w]) => w === h)
                .map(([s]) => Number(s));
              const mine = me?.where === h;
              const canPick = view.phase === "move" && !!me && me.alive && !me.mustReturn && !view.finished;
              const homes = view.inPlay.filter((r) => view.roles[r].home === h);
              return (
                <button
                  key={h}
                  disabled={!canPick}
                  onClick={() => act({ type: "move", habitat: h })}
                  className={`relative min-h-32 rounded-2xl p-3 text-left shadow-inner transition ${mine ? "ring-2 ring-gold-200" : "ring-1 ring-black/30"} ${canPick ? "cursor-pointer hover:brightness-110" : "cursor-default"}`}
                  style={{ background: hab.bg }}
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-xl">{hab.icon}</span>
                    <span className="font-display text-base font-bold tracking-wider text-white drop-shadow">{hab.name}</span>
                    {mine && view.phase === "move" && <span className="ml-auto rounded-full bg-gold-200 px-2 py-0.5 text-[10px] font-bold uppercase text-ink-950">your pick</span>}
                  </div>
                  <div className="mt-0.5 text-[10px] text-white/70">home to {homes.map((r) => view.roles[r].name).join(", ") || "nobody"}</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {here.map((i) => {
                      const prey = me?.canAttack && me.mates.includes(i);
                      return (
                        <span key={i} className={`flex items-center gap-1 rounded-full bg-black/30 py-0.5 pl-0.5 pr-2 text-xs text-white ${prey ? "ring-1 ring-gold-200" : ""}`}>
                          <Avatar name={view.seats[i].name} bot={view.seats[i].bot} size={20} />
                          {name(i)}
                        </span>
                      );
                    })}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-4 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={myTurn} deadline={view.deadline} total={view.timers[view.phase] ?? 30} />

        {me?.canAttack && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {me.mates.map((i) => (
              <FeltButton key={i} tone="garnet" className="h-9 px-3 text-sm" onClick={() => act({ type: "attack", target: i })}>
                Attack {view.seats[i].name}
              </FeltButton>
            ))}
            <FeltButton tone="ghost" className="h-9 px-3 text-sm" onClick={() => act({ type: "pass" })}>
              Hold back
            </FeltButton>
          </div>
        )}

        {me?.canChampion && (
          <div className="mt-4 rounded-2xl bg-oxblood-950/35 p-3">
            <div className="mb-2 text-center text-xs uppercase tracking-widest text-gold-200/80">
              {me.champion !== null ? `Your champion: ${view.seats[me.champion].name} (change until round 2 ends)` : "Name your champion by the end of round 2"}
            </div>
            <div className="flex flex-wrap justify-center gap-1.5">
              {view.seats.map((s, i) =>
                i === seat ? null : (
                  <button
                    key={i}
                    onClick={() => act({ type: "champion", target: i })}
                    className={`rounded-full px-3 py-1 text-xs ${me.champion === i ? "bg-gold-300 font-bold text-ink-950" : "bg-black/25 text-gold-100 hover:bg-black/40"}`}
                  >
                    {s.name}
                  </button>
                ),
              )}
            </div>
          </div>
        )}

        {view.reveal && (
          <div className="mt-5 grid gap-1.5 sm:grid-cols-2">
            {view.reveal.roles.map((r, i) => {
              const won = view.reveal!.winners.includes(i);
              return (
                <div key={i} className={`flex items-center gap-2 rounded-xl p-2 ${won ? "bg-gold-300/25 ring-1 ring-gold-300" : "bg-black/20"}`}>
                  <Medallion role={r} size={32} dim={!view.alive[i]} />
                  <span className="text-sm text-gold-50">
                    <b>{name(i)}</b> · {view.roles[r]?.name}
                    {r === "crow" && view.reveal!.champion !== null ? ` (backed ${view.seats[view.reveal!.champion].name})` : ""}
                  </span>
                  <span className={`ml-auto text-[11px] font-bold uppercase tracking-widest ${won ? "text-gold-200" : "text-gold-200/50"}`}>{won ? "wins" : "loses"}</span>
                </div>
              );
            })}
          </div>
        )}
      </Felt>

      <div className="flex flex-col gap-4 lg:w-80">
        <SideList title="The food chain">
          <ul className="space-y-1.5">
            {view.inPlay.map((r) => {
              const info = view.roles[r];
              const dead = Object.values(view.fallen).includes(r);
              return (
                <li key={r} className={`flex items-start gap-2 ${dead ? "opacity-50" : ""}`}>
                  <span className="mt-0.5 w-4 text-right font-display text-xs font-bold text-ink-400">{info.rank}</span>
                  <Medallion role={r} size={26} dim={dead} />
                  <div className="min-w-0 text-xs leading-snug text-ink-600">
                    <b className={`text-ink-800 ${dead ? "line-through" : ""}`}>{info.name}</b>
                    <span className="text-ink-400"> · {info.home ? HABITAT[info.home].name : "anywhere"}</span>
                    <div>{info.goal}</div>
                  </div>
                </li>
              );
            })}
          </ul>
        </SideList>
        {me && (
          <SideList title="What you know">
            {!me.notes.length && <p className="text-sm text-ink-500">Nothing yet.</p>}
            <ul className="space-y-1.5">
              {[...me.notes].reverse().map((n, k) => (
                <li key={k} className="rounded-xl bg-paper-100 px-2 py-1.5 text-sm text-ink-700">
                  {n.round > 0 && <span className="mr-1 text-xs text-ink-400">R{n.round}</span>}
                  {n.text}
                </li>
              ))}
            </ul>
          </SideList>
        )}
        {view.history.length > 0 && (
          <SideList title="Fallen">
            <ul className="space-y-1 text-sm text-ink-700">
              {view.history.map((h) => (
                <li key={h.round}>
                  <span className="text-xs text-ink-400">R{h.round}</span>{" "}
                  {h.deaths.length
                    ? h.deaths.map((d) => `${name(d.seat)} (${view.roles[d.role]?.name}${d.how === "starved" ? ", starved" : ""})`).join(", ")
                    : "no one"}
                </li>
              ))}
            </ul>
          </SideList>
        )}
      </div>
    </div>
  );
}
