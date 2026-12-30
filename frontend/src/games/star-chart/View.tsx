"use client";

import { useEffect, useMemo, useState } from "react";
import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { Mini, ORDER, STAR, StarShape } from "./Stars";

type Star = { id: number; colour: string };
type Con = { id: string; name: string; colour: string; size: number; points: number };
type Pick = { seat: number; n: number; taken: string[] };
type V = {
  phase: "choose" | "pick";
  round: number;
  rounds: number;
  sky: Star[];
  chosen: number[];
  mine: number | null;
  cards: (number | null)[] | null;
  order: { n: number; seat: number }[];
  picker: number | null;
  need: number;
  picks: Pick[];
  lastRound: { round: number; cards: (number | null)[]; picks: Pick[] } | null;
  held: Record<string, number>[];
  formed: string[][];
  points: number[];
  collected: number[];
  constellations: Con[];
  winAt: number;
  bustAt: number;
  winner: number | null;
  bust: number | null;
  chooseSecs: number;
  pickSecs: number;
};

export default function StarChartView({ view, seat, act }: ViewProps<V>) {
  const [sel, setSel] = useState<number[]>([]);
  const me = seat !== null && seat >= 0 && seat < view.points.length ? seat : null;
  const myPick = me !== null && view.picker === me && !view.finished;
  const mustChoose = me !== null && view.phase === "choose" && !view.finished;
  const name = (s: number) => (s === me ? "You" : view.seats[s]?.name);
  const sky = useMemo(() => [...view.sky].sort((a, b) => ORDER.indexOf(a.colour) - ORDER.indexOf(b.colour) || a.id - b.id), [view.sky]);
  useEffect(() => setSel([]), [view.picker, view.round]);
  useSoundOn(view.round, "flip");
  useSoundOn(view.picks.length, "chip");
  useSoundOn(myPick ? view.need : null, "turn", myPick);

  const toggle = (id: number) => {
    if (!myPick) return;
    setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length < view.need ? [...s, id] : [...s.slice(1), id]));
  };

  const status = (() => {
    if (view.finished) {
      if (view.winner !== null) return `${name(view.winner)} charted ${view.winAt} constellations!`;
      if (view.bust !== null) return `${name(view.bust)} took ${view.bustAt} black stars and fell.`;
      return "The sky has closed.";
    }
    if (view.phase === "choose") {
      if (me === null) return `Round ${view.round}: everyone is choosing a card.`;
      return view.mine ? `You played ${view.mine}. Waiting for ${view.seats.length - view.chosen.length} more…` : "Choose a card: 1 to 5.";
    }
    if (myPick) return `Take exactly ${view.need} star${view.need === 1 ? "" : "s"}.`;
    return view.picker !== null ? `${view.seats[view.picker].name} is taking ${view.need}…` : "…";
  })();

  const W = 100;
  const H = 34;
  const pos = (i: number) => {
    const n = sky.length;
    const x = n === 1 ? W / 2 : 7 + (i * (W - 14)) / (n - 1);
    const y = H / 2 + Math.sin(i * 1.25 + 0.6) * 7;
    return { x, y };
  };

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>
            round {view.round} / {view.rounds}
          </span>
          <span>{view.sky.filter((s) => s.colour !== "black").length} stars in the sky</span>
        </div>

        <div className="mt-2 overflow-hidden rounded-2xl ring-1 ring-black/40">
          <svg viewBox={`0 0 ${W} ${H}`} className="block w-full select-none">
            <defs>
              <radialGradient id="sc-sky" cx="50%" cy="35%" r="80%">
                <stop offset="0%" stopColor="#3b2140" />
                <stop offset="100%" stopColor="#120910" />
              </radialGradient>
            </defs>
            <rect width={W} height={H} fill="url(#sc-sky)" />
            {Array.from({ length: 46 }, (_, i) => (
              <circle key={i} cx={(i * 41.3) % W} cy={(i * 17.7) % H} r={0.18 + ((i * 3) % 4) * 0.06} fill="#f6dfa4" opacity={0.2 + ((i * 7) % 5) / 12} />
            ))}
            {sky.map((s, i) => {
              const { x, y } = pos(i);
              const on = sel.includes(s.id);
              return (
                <g key={s.id} style={{ transform: `translate(${x}px, ${y}px)`, transition: "transform 400ms ease" }} onClick={() => toggle(s.id)} className={myPick ? "cursor-pointer" : ""}>
                  <circle r="4.2" fill="transparent" />
                  {on && <circle r="4" fill="none" stroke="#f6dfa4" strokeWidth=".45" strokeDasharray="1 .6" />}
                  <g className={on ? "" : myPick ? "transition-transform hover:scale-110" : ""}>
                    <StarShape colour={s.colour} r={s.colour === "black" ? 3 : 2.8} glow={on || s.colour === "black"} />
                  </g>
                </g>
              );
            })}
            {!sky.length && (
              <text x={W / 2} y={H / 2} textAnchor="middle" fontSize="3" fill="#f6dfa4" opacity=".6">
                the sky is empty
              </text>
            )}
          </svg>
        </div>

        {myPick && (
          <div className="mt-3 flex items-center justify-center gap-3">
            <span className="text-sm text-gold-100">
              {sel.length}/{view.need} chosen
            </span>
            <FeltButton className="h-9 px-4 text-sm" disabled={sel.length !== view.need} onClick={() => act({ type: "take", stars: sel })}>
              Take {view.need === 1 ? "this star" : "these stars"}
            </FeltButton>
          </div>
        )}

        {mustChoose && (
          <div className="mt-4 flex justify-center gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                onClick={() => act({ type: "choose", n })}
                className={`flex h-20 w-14 flex-col items-center justify-center rounded-xl border-2 font-display shadow-lg transition ${
                  view.mine === n ? "-translate-y-2 border-gold-200 bg-gold-300 text-ink-950" : "border-gold-300/40 bg-paper-100 text-ink-800 hover:-translate-y-1"
                }`}
              >
                <span className="text-3xl font-black">{n}</span>
                <span className="text-[9px] uppercase tracking-wider opacity-70">
                  {n} star{n === 1 ? "" : "s"}
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="mt-4 flex flex-wrap justify-center gap-1.5">
          {view.seats.map((s, p) => {
            const card = view.cards?.[p] ?? null;
            const inOrder = view.order.find((o) => o.seat === p);
            const void_ = view.phase === "pick" && card !== null && !inOrder;
            const done = view.picks.find((k) => k.seat === p);
            return (
              <div
                key={p}
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs ${view.picker === p ? "bg-gold-300 text-ink-950" : "bg-black/25 text-gold-100"} ${void_ ? "opacity-50" : ""}`}
              >
                <span className="max-w-20 truncate">{name(p)}</span>
                {view.phase === "choose" ? (
                  <span>{view.chosen.includes(p) ? "✓" : "…"}</span>
                ) : (
                  <b className={void_ ? "line-through" : ""}>{card ?? "–"}</b>
                )}
                {done && (
                  <span className="flex gap-0.5">
                    {done.taken.map((c, k) => (
                      <Mini key={k} colour={c} size={11} />
                    ))}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events.filter((e) => e.kind !== "take")} />
        </div>
        <Status
          className="mt-2"
          text={status}
          mine={mustChoose ? !view.mine : myPick}
          deadline={view.finished ? null : view.deadline}
          total={view.phase === "choose" ? view.chooseSecs : view.pickSecs}
        />
        {view.phase === "choose" && view.lastRound && view.lastRound.picks.length > 0 && (
          <p className="mt-3 text-center text-xs text-gold-200/60">
            Last round:{" "}
            {view.lastRound.picks.map((k, i) => (
              <span key={i} className="mr-2 inline-flex items-center gap-0.5">
                {name(k.seat)} ({k.n})
                {k.taken.map((c, j) => (
                  <Mini key={j} colour={c} size={10} />
                ))}
              </span>
            ))}
          </p>
        )}
      </Felt>

      <div className="flex flex-col gap-4 lg:w-80">
        <SideList title="Constellations">
          <ul className="space-y-1.5 text-sm text-ink-800">
            {view.constellations.map((c) => (
              <li key={c.id} className="flex items-center gap-2">
                <span className="flex">
                  {Array.from({ length: c.size }, (_, k) => (
                    <Mini key={k} colour={c.colour} size={12} />
                  ))}
                </span>
                <span className="flex-1 capitalize">{c.name.replace("the ", "")}</span>
                <b className="text-oxblood-800">{c.points}</b>
              </li>
            ))}
            <li className="flex items-center gap-2 text-xs text-ink-500">
              <Mini colour="white" size={12} /> wild · <Mini colour="black" size={12} /> {view.bustAt} and you fall
            </li>
          </ul>
        </SideList>
        <SideList title="Star charts">
          <ul className="space-y-2">
            {view.seats
              .map((s, p) => ({ s, p }))
              .sort((a, b) => view.points[b.p] - view.points[a.p] || view.collected[b.p] - view.collected[a.p])
              .map(({ s, p }) => (
                <li key={p} className={`rounded-xl px-2 py-1.5 ${p === me ? "bg-gold-100/60" : "bg-paper-100"}`}>
                  <div className="flex items-center gap-2">
                    <Avatar name={s.name} bot={s.bot} size={20} />
                    <span className="flex-1 truncate text-sm font-semibold text-ink-800">{name(p)}</span>
                    <span className="flex gap-0.5" title="Constellations">
                      {view.constellations.map((c) => (
                        <span
                          key={c.id}
                          className={`size-2.5 rounded-full ${view.formed[p].includes(c.id) ? "" : "opacity-20"}`}
                          style={{ background: STAR[c.colour] }}
                        />
                      ))}
                    </span>
                    <b className="w-6 text-right text-oxblood-800">{view.points[p]}</b>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-7 text-[11px] text-ink-600">
                    {ORDER.filter((c) => view.held[p][c]).map((c) => (
                      <span key={c} className={`inline-flex items-center gap-0.5 ${c === "black" ? "font-bold text-garnet-700" : ""}`}>
                        <Mini colour={c} size={11} />×{view.held[p][c]}
                      </span>
                    ))}
                    {!ORDER.some((c) => view.held[p][c]) && <span className="italic text-ink-400">no loose stars</span>}
                  </div>
                </li>
              ))}
          </ul>
        </SideList>
      </div>
    </div>
  );
}
