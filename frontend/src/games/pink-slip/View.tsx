"use client";

import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { DEPT, IdBadge } from "./Office";

type Role = { name: string; rank: number; home: string | null; goal: string };
type Me = {
  role: string;
  employed: boolean;
  where: string | null;
  mustReturn: boolean;
  read: number | null;
  order: number | null;
  decided: boolean;
  canFire: boolean;
  colleagues: number[];
  firedBy: number;
  backer: number | null;
  canBack: boolean;
  notes: { round: number; text: string }[];
};
type Out = { seat: number; role: string; how: string };
type V = {
  phase: "files" | "move" | "review" | "done";
  round: number;
  rounds: number;
  roles: Record<string, Role>;
  inPlay: string[];
  employed: boolean[];
  firedRoles: Record<string, string>;
  where: Record<string, string>;
  history: { round: number; where: Record<string, string>; out: Out[] }[];
  me: Me | null;
  timers: Record<string, number>;
  reveal: { roles: string[]; winners: number[]; backer: number | null } | null;
};

const DEPTS = ["sales", "accounts", "research"];

export default function PinkSlipView({ view, seat, act }: ViewProps<V>) {
  const me = view.me;
  const role = me ? view.roles[me.role] : null;
  const name = (i: number) => (i === seat ? "You" : view.seats[i]?.name);
  const myTurn =
    !!me &&
    (me.employed || view.phase === "files") &&
    !view.finished &&
    ((view.phase === "files" && me.read === null) || (view.phase === "move" && !me.where) || me.canFire);
  useSoundOn(`${view.phase}.${view.round}`, "turn", myTurn);
  useSoundOn(view.history.length, "flip");

  const status = (() => {
    if (view.finished) return "The reorganisation is complete.";
    if (!me) return view.phase === "files" ? "Everyone is reading files…" : view.phase === "move" ? "Everyone is changing desks…" : "Performance reviews are under way…";
    if (!me.employed) return "You've been let go. Watch how it ends.";
    if (view.phase === "files") return me.read === null ? "Choose a colleague whose file you'll read." : "Waiting for the others…";
    if (view.phase === "move") {
      if (me.mustReturn) return `You were out of your department last round: back to ${DEPT[me.where ?? "sales"].name} you go.`;
      return me.where ? `Heading for ${DEPT[me.where].name}. You can still change your mind.` : "Talk it over, then pick a department.";
    }
    if (me.canFire) return "Fire a colleague here, or let it go.";
    if (me.decided) return me.order !== null ? `You hand ${name(me.order)} a pink slip. Waiting for the review…` : "You let it go. Waiting for the review…";
    return role && role.rank === 5 && me.role !== "whistleblower" ? "Nobody answers to you. Keep your head down…" : "Performance reviews are under way…";
  })();

  const quotaNote = (() => {
    if (!me || !me.employed || view.finished || !["head_sales", "cfo"].includes(me.role)) return null;
    return me.firedBy ? "Quota met: you've fired someone." : "You still need to fire someone yourself.";
  })();

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>{view.phase === "files" ? "First day" : view.finished ? "Final" : `Round ${view.round} of ${view.rounds}`}</span>
          <span>{view.phase === "review" ? "review" : view.phase === "move" ? "move" : ""}</span>
        </div>

        {me && role && (
          <div className={`mt-3 flex items-center gap-3 rounded-2xl bg-oxblood-950/40 p-3 ${me.employed ? "" : "opacity-70"}`}>
            <IdBadge role={me.role} size={50} dim={!me.employed} />
            <div className="min-w-0 flex-1">
              <div className="font-display text-lg font-bold text-gold-50">
                You are the {role.name}
                <span className="ml-2 text-xs font-normal tracking-widest text-gold-200/70">
                  RANK {role.rank} · {role.home ? `DEPT: ${DEPT[role.home].name.toUpperCase()}` : "NO DEPARTMENT"}
                </span>
              </div>
              <div className="text-sm text-gold-100/90">{role.goal}</div>
              {quotaNote && <div className={`mt-0.5 text-xs font-semibold ${me.firedBy ? "text-gold-300" : "text-garnet-300"}`}>{quotaNote}</div>}
            </div>
            {!me.employed && <span className="rounded-full bg-garnet-700 px-3 py-1 text-xs font-bold uppercase tracking-widest text-gold-100">fired</span>}
          </div>
        )}

        {view.phase === "files" && me && me.read === null && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {view.seats.map((s, i) =>
              i === seat ? null : (
                <FeltButton key={i} tone="ghost" className="h-9 px-3 text-sm" onClick={() => act({ type: "file", target: i })}>
                  Read {s.name}&apos;s file
                </FeltButton>
              ),
            )}
          </div>
        )}

        {view.phase !== "files" && (
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            {DEPTS.map((h) => {
              const hab = DEPT[h];
              const here = Object.entries(view.where)
                .filter(([, w]) => w === h)
                .map(([s]) => Number(s));
              const mine = me?.where === h;
              const canPick = view.phase === "move" && !!me && me.employed && !me.mustReturn && !view.finished;
              const homes = view.inPlay.filter((r) => view.roles[r].home === h);
              return (
                <button
                  key={h}
                  disabled={!canPick}
                  onClick={() => act({ type: "move", dept: h })}
                  className={`relative min-h-32 rounded-2xl p-3 text-left shadow-inner transition ${mine ? "ring-2 ring-gold-200" : "ring-1 ring-black/30"} ${canPick ? "cursor-pointer hover:brightness-110" : "cursor-default"}`}
                  style={{ background: hab.bg }}
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-xl">{hab.icon}</span>
                    <span className="font-display text-base font-bold tracking-wider text-white drop-shadow">{hab.name}</span>
                    {mine && view.phase === "move" && <span className="ml-auto rounded-full bg-gold-200 px-2 py-0.5 text-[10px] font-bold uppercase text-ink-950">your pick</span>}
                  </div>
                  <div className="mt-0.5 text-[10px] text-white/70">home of {homes.map((r) => view.roles[r].name).join(", ") || "nobody"}</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {here.map((i) => {
                      const prey = me?.canFire && me.colleagues.includes(i);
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

        {me?.canFire && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {me.colleagues.map((i) => (
              <FeltButton key={i} tone="garnet" className="h-9 px-3 text-sm" onClick={() => act({ type: "fire", target: i })}>
                Fire {view.seats[i].name}
              </FeltButton>
            ))}
            <FeltButton tone="ghost" className="h-9 px-3 text-sm" onClick={() => act({ type: "pass" })}>
              Let it go
            </FeltButton>
          </div>
        )}

        {me?.canBack && (
          <div className="mt-4 rounded-2xl bg-oxblood-950/35 p-3">
            <div className="mb-2 text-center text-xs uppercase tracking-widest text-gold-200/80">
              {me.backer !== null ? `You back ${view.seats[me.backer].name} (change until round 2 ends)` : "Name the boss you back by the end of round 2"}
            </div>
            <div className="flex flex-wrap justify-center gap-1.5">
              {view.seats.map((s, i) =>
                i === seat ? null : (
                  <button
                    key={i}
                    onClick={() => act({ type: "back", target: i })}
                    className={`rounded-full px-3 py-1 text-xs ${me.backer === i ? "bg-gold-300 font-bold text-ink-950" : "bg-black/25 text-gold-100 hover:bg-black/40"}`}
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
                  <IdBadge role={r} size={28} dim={!view.employed[i]} />
                  <span className="text-sm text-gold-50">
                    <b>{name(i)}</b> · {view.roles[r]?.name}
                    {r === "assistant" && view.reveal!.backer !== null ? ` (backed ${view.seats[view.reveal!.backer].name})` : ""}
                  </span>
                  <span className={`ml-auto text-[11px] font-bold uppercase tracking-widest ${won ? "text-gold-200" : "text-gold-200/50"}`}>{won ? "wins" : "loses"}</span>
                </div>
              );
            })}
          </div>
        )}
      </Felt>

      <div className="flex flex-col gap-4 lg:w-80">
        <SideList title="The staff list">
          <ul className="space-y-1.5">
            {view.inPlay.map((r) => {
              const info = view.roles[r];
              const dead = Object.values(view.firedRoles).includes(r);
              return (
                <li key={r} className={`flex items-start gap-2 ${dead ? "opacity-50" : ""}`}>
                  <span className="mt-0.5 w-4 text-right font-display text-xs font-bold text-ink-400">{info.rank}</span>
                  <IdBadge role={r} size={22} dim={dead} />
                  <div className="min-w-0 text-xs leading-snug text-ink-600">
                    <b className={`text-ink-800 ${dead ? "line-through" : ""}`}>{info.name}</b>
                    <span className="text-ink-400"> · {info.home ? DEPT[info.home].name : "anywhere"}</span>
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
          <SideList title="Let go">
            <ul className="space-y-1 text-sm text-ink-700">
              {view.history.map((h) => (
                <li key={h.round}>
                  <span className="text-xs text-ink-400">R{h.round}</span>{" "}
                  {h.out.length
                    ? h.out.map((d) => `${name(d.seat)} (${view.roles[d.role]?.name}${d.how === "overreach" ? ", overreach" : ""})`).join(", ")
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
