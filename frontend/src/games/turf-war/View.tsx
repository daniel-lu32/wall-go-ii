"use client";

import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { SIDE, SIDES, type Side } from "./Sides";

type Night = {
  round: number;
  pot: number;
  declared: (Side | null)[];
  picks: Side[];
  side: Side;
  earned: number[];
  liars: number[];
  fined: number[];
  carry: number;
  counts: Record<Side, number>;
};
type V = {
  phase: "declare" | "choose" | "reveal" | "gift" | "over";
  round: number;
  rounds: number;
  base: number;
  pot: number;
  carry: number;
  coins: number[];
  declared: (Side | null)[];
  silent: number[];
  pending: number[];
  pick: Side | null;
  giftDone: boolean;
  giftTo: number | null;
  giftRounds: number[];
  history: Night[];
  time: number | null;
};

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

function outcome(h: Night): string {
  if (h.side === "police") return h.counts.police ? "The gangs are level: the police clean up." : "The gangs are level and no police showed up.";
  return `The ${SIDE[h.side].label} take the street.`;
}

export default function TurfWarView({ view, seat, act }: ViewProps<V>) {
  const n = view.coins.length;
  const name = (p: number) => (p === seat ? "You" : (view.seats[p]?.name ?? `Seat ${p + 1}`));
  const me = seat !== null && seat < n ? seat : null;
  const last = view.history[view.history.length - 1];
  const showing = last && (view.phase === "reveal" || view.phase === "gift" || view.phase === "over") ? last : null;
  const declaring = me !== null && view.phase === "declare" && view.pending.includes(me);
  const choosing = me !== null && view.phase === "choose";
  const gifting = me !== null && view.phase === "gift" && !view.giftDone;
  const myWord = me !== null ? view.declared[me] : null;
  const myMove = declaring || (choosing && !view.pick) || gifting;
  useSoundOn(view.history.length, "chip", view.history.length > 0);
  useSoundOn(myMove ? `${view.round}-${view.phase}` : null, "turn", myMove);

  const status = (() => {
    if (view.phase === "over") return showing ? `${outcome(showing)} Dawn breaks: the most coins wins.` : "Dawn breaks.";
    if (view.phase === "declare") {
      if (me === null) return "Everyone is declaring a side…";
      if (declaring) return "Declare a side for the table. You don't have to mean it.";
      return myWord ? `You declared ${SIDE[myWord].label}. Waiting for the others…` : "Waiting for the others…";
    }
    if (view.phase === "choose") {
      if (me === null) return "Everyone is picking a side in secret…";
      return view.pick ? `You picked ${SIDE[view.pick].label}. You can change it until everyone has picked.` : "Now pick your side in secret.";
    }
    if (view.phase === "gift") {
      if (me === null) return "Players may hand a coin to someone…";
      if (gifting) return "You may hand one coin to another player before the next night.";
      return view.giftTo !== null ? `You're handing a coin to ${name(view.giftTo)}. Waiting for the others…` : "You keep your coins. Waiting for the others…";
    }
    return showing ? outcome(showing) : "";
  })();

  const carryNote = showing
    ? showing.carry > 0
      ? `${showing.carry} stay on the table for the next night`
      : "the table is cleared"
    : view.carry > 0
      ? `${view.base} for tonight + ${view.carry} left over`
      : "coins on the table";

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>
            night {view.round} of {view.rounds}
          </span>
          <span>{view.giftRounds.includes(view.round) && !view.finished ? "gifts after this night" : "\u00a0"}</span>
        </div>

        <div className="mt-2 flex flex-col items-center">
          <span className="grid size-16 place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#f8e6b0,#d2aa5a_55%,#957030)] font-display text-3xl font-black text-ink-950 shadow-[0_8px_20px_-8px_rgba(0,0,0,.8)] ring-2 ring-black/30">
            {showing ? showing.pot : view.pot}
          </span>
          <span className="mt-1 text-xs text-gold-100/70">{carryNote}</span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {SIDES.map((s) => {
            const members = range(n).filter((p) => (showing ? showing.picks[p] === s.id : view.declared[p] === s.id));
            const won = showing?.side === s.id;
            const picked = choosing && view.pick === s.id;
            const live = declaring || choosing;
            return (
              <button
                key={s.id}
                type="button"
                disabled={!live}
                onClick={() => act({ type: declaring ? "declare" : "choose", side: s.id })}
                className={`group relative rounded-2xl p-3 text-left ring-1 transition ${s.tone} ${won ? "shadow-[0_0_28px_-6px_rgba(229,198,126,.8)] !ring-2 !ring-gold-300" : ""} ${picked ? "-translate-y-0.5 !ring-2 !ring-gold-200" : ""} ${live ? "cursor-pointer hover:brightness-125" : "cursor-default"}`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-3xl leading-none">{s.icon}</span>
                  <div className="min-w-0 flex-1">
                    <div className="font-display text-lg font-bold leading-tight text-gold-100">{s.label}</div>
                    <div className="truncate text-[11px] text-gold-100/60">{s.rule}</div>
                  </div>
                  {showing ? (
                    <b className="font-display text-3xl text-gold-100">{showing.counts[s.id]}</b>
                  ) : picked ? (
                    <span className="rounded-full bg-gold-200 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ink-950">your pick</span>
                  ) : live ? (
                    <span className="rounded-full bg-black/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gold-100/80 opacity-70 group-hover:opacity-100">
                      {declaring ? "declare" : "pick"}
                    </span>
                  ) : null}
                </div>
                <div className="mt-2 flex min-h-7 flex-wrap gap-1">
                  {members.length === 0 && <span className="self-center text-[11px] text-gold-100/40">{showing ? "nobody" : "nobody has declared this"}</span>}
                  {members.map((p) => {
                    const said = showing?.declared[p];
                    return (
                      <span key={p} className="flex items-center gap-1 rounded-full bg-black/30 py-0.5 pl-0.5 pr-2 text-xs text-gold-100">
                        <Avatar name={view.seats[p]?.name ?? "?"} bot={view.seats[p]?.bot} size={18} />
                        <span className="max-w-24 truncate">{name(p)}</span>
                        {showing && showing.earned[p] > 0 && <b className="text-jade-400">+{showing.earned[p]}</b>}
                        {showing && showing.fined.includes(p) && <b className="text-garnet-300">−1</b>}
                        {showing && showing.liars.includes(p) && (
                          <span className="text-gold-100/55" title={said ? `declared ${SIDE[said].label}` : "said nothing"}>
                            {said ? `said ${SIDE[said].icon}` : "silent"}
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>
              </button>
            );
          })}
        </div>

        {gifting && (
          <div className="mt-4 rounded-2xl bg-black/20 p-3">
            <div className="text-sm text-gold-100/80">Hand one coin to:</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {range(n)
                .filter((p) => p !== me)
                .map((p) => (
                  <FeltButton key={p} tone="ghost" disabled={view.coins[me!] < 1} onClick={() => act({ type: "gift", to: p })}>
                    {name(p)}
                  </FeltButton>
                ))}
              <FeltButton tone="garnet" onClick={() => act({ type: "gift", to: null })}>
                Keep my coins
              </FeltButton>
            </div>
          </div>
        )}

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={myMove} deadline={view.finished ? null : view.deadline} total={view.time ?? undefined} />

        {view.history.length > 0 && (
          <div className="mt-4 overflow-x-auto rounded-2xl bg-black/20 p-3 text-xs text-gold-100/85">
            <table className="w-full min-w-[420px] text-left">
              <thead className="text-[10px] uppercase tracking-[0.2em] text-gold-200/60">
                <tr>
                  <th className="py-1 font-semibold">Night</th>
                  <th className="font-semibold">Pot</th>
                  {SIDES.map((s) => (
                    <th key={s.id} className="font-semibold" title={s.label}>
                      {s.icon}
                    </th>
                  ))}
                  <th className="font-semibold">Street</th>
                  <th className="font-semibold">Lies</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {[...view.history].reverse().map((h) => (
                  <tr key={h.round} className="border-t border-white/5">
                    <td className="py-1">{h.round}</td>
                    <td>{h.pot}</td>
                    {SIDES.map((s) => (
                      <td key={s.id} className={h.side === s.id ? "font-bold text-gold-200" : ""}>
                        {h.counts[s.id]}
                      </td>
                    ))}
                    <td>{SIDE[h.side].label}</td>
                    <td>{h.liars.length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Felt>

      <div className="flex flex-col gap-4 lg:w-72">
        <SideList title="Coins">
          <div className="space-y-1">
            {range(n).map((p) => {
              const word = view.declared[p];
              const talking = view.phase === "declare" || view.phase === "choose";
              return (
                <div key={p} className={`flex items-center gap-2 rounded-xl px-1.5 py-1 ${p === me ? "bg-gold-100/50" : ""}`}>
                  <Avatar name={view.seats[p]?.name ?? "?"} bot={view.seats[p]?.bot} size={22} />
                  <span className="flex-1 truncate text-sm font-semibold text-ink-800">{name(p)}</span>
                  {talking && (
                    <span className="w-6 text-center text-base" title={word ? `declared ${SIDE[word].label}` : view.silent.includes(p) ? "said nothing" : "hasn't declared yet"}>
                      {word ? SIDE[word].icon : view.silent.includes(p) ? "🤐" : "…"}
                    </span>
                  )}
                  {view.phase === "choose" && <span className="w-3 text-[11px] text-jade-600">{view.pending.includes(p) ? "" : "✓"}</span>}
                  <b className="w-7 text-right tabular-nums text-oxblood-800">{view.coins[p]}</b>
                </div>
              );
            })}
          </div>
          {view.giftRounds.length > 0 && <p className="mt-3 text-[11px] text-ink-500">Coins may be given after nights {view.giftRounds.join(" and ")}.</p>}
        </SideList>
      </div>
    </div>
  );
}
