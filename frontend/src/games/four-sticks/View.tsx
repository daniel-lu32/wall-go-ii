"use client";

import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { BIG, SEAT_COLOURS, SPOTS, Stick, spotName } from "./Board";

type Opt = { piece: number; from: string | null; to: string };
type V = {
  phase: "throw" | "move";
  team: number[];
  sticks: number[];
  pieces: { pos: string | null }[][];
  mover: number;
  value: number | null;
  again: boolean;
  thrown: number[];
  myThrow: number | null;
  lastThrow: { mover: number; throws: Record<string, number>; blanks: number; value: number } | null;
  options: Opt[];
  turns: number;
  limit: number;
  log: { turn: number; seat: number; value: number; from: string | null; to: string; captured: number[]; stack: number }[];
  winner: number | null;
  time: number;
};

const LINES: [string, string][] = (() => {
  const out: [string, string][] = [];
  for (let i = 0; i < 20; i++) out.push([`o${i}`, `o${(i + 1) % 20}`]);
  out.push(["o5", "a1"], ["a1", "a2"], ["a2", "c"], ["c", "a3"], ["a3", "a4"], ["a4", "o15"]);
  out.push(["o10", "b1"], ["b1", "b2"], ["b2", "c"], ["c", "b3"], ["b3", "b4"], ["b4", "o0"]);
  return out;
})();

const MOVE_WORD: Record<number, string> = { 5: "5, throw again", 4: "4, throw again", 3: "3", 2: "2", [-1]: "back 1" };

export default function FourSticksView({ view, seat, act }: ViewProps<V>) {
  const name = (i: number) => (i === seat ? "You" : view.seats[i]?.name);
  const myTurnThrow = view.phase === "throw" && seat !== null && !view.thrown.includes(seat) && !view.finished;
  const myTurnMove = view.phase === "move" && seat === view.mover && !view.finished;
  useSoundOn(`${view.turns}.${view.phase}`, "turn", myTurnThrow || myTurnMove);
  useSoundOn(view.lastThrow ? `${view.turns}.${view.lastThrow.blanks}` : null, "flip");
  const role = (i: number) => (i < 2 ? "competitor" : `partner of ${view.seats[i - 2]?.name}`);
  const onMoverSide = seat !== null && view.team[seat] === view.team[view.mover];

  const status = (() => {
    if (view.finished) return view.winner !== null ? `${name(view.winner)} ${view.winner === seat ? "win" : "wins"}!` : "A draw.";
    if (view.phase === "throw") {
      if (myTurnThrow) return onMoverSide ? `${name(view.mover)} to move: help with your stick${view.sticks[seat!] > 1 ? "s" : ""}.` : `${name(view.mover)} to move: spoil the throw.`;
      return "Waiting for everyone's sticks…";
    }
    if (myTurnMove) return `You move ${MOVE_WORD[view.value ?? 0]}. Pick a piece.`;
    return `${name(view.mover)} is choosing a piece…`;
  })();

  const destinations = new Set(view.options.map((o) => o.to));

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>
            turn {view.turns + 1} / {view.limit}
          </span>
          <span>{name(view.mover)} to move</span>
        </div>

        <div className="mx-auto mt-3 w-full max-w-[460px]">
          <svg viewBox="-1.2 -1.2 12.4 12.4" className="block w-full rounded-2xl bg-[radial-gradient(circle_at_50%_45%,#5a2a22,#2a1210)]">
            {LINES.map(([a, b], i) => (
              <line key={i} x1={SPOTS[a][0]} y1={SPOTS[a][1]} x2={SPOTS[b][0]} y2={SPOTS[b][1]} stroke="#e5c67e" strokeOpacity=".35" strokeWidth=".12" />
            ))}
            {Object.entries(SPOTS).map(([k, [x, y]]) => (
              <g key={k}>
                <circle cx={x} cy={y} r={BIG.has(k) ? 0.62 : 0.4} fill="#3b1d19" stroke="#e5c67e" strokeOpacity={BIG.has(k) ? 0.9 : 0.55} strokeWidth=".09" />
                {destinations.has(k) && <circle cx={x} cy={y} r=".78" fill="none" stroke="#fff3c4" strokeWidth=".1" strokeDasharray=".25 .15" className="animate-pulse" />}
              </g>
            ))}
            <text x="10" y="11.02" textAnchor="middle" fontSize=".42" letterSpacing=".05" fill="#e5c67e" opacity=".75">
              START
            </text>
            {view.pieces.flatMap((ps, s) => {
              const at = new Map<string, number>();
              ps.forEach((p) => {
                if (p.pos && p.pos !== "home") at.set(p.pos, (at.get(p.pos) ?? 0) + 1);
              });
              return [...at.entries()].map(([pos, count]) => {
                const [x, y] = SPOTS[pos];
                const opt = myTurnMove ? view.options.find((o) => o.from === pos) : undefined;
                return (
                  <g key={`${s}-${pos}`} onClick={opt ? () => act({ type: "move", piece: opt.piece }) : undefined} className={opt ? "cursor-pointer" : ""}>
                    {opt && <circle cx={x} cy={y} r=".72" fill="none" stroke="#fff3c4" strokeWidth=".12" />}
                    <circle cx={x} cy={y} r=".46" fill={SEAT_COLOURS[s].fill} stroke={SEAT_COLOURS[s].stroke} strokeWidth=".1" />
                    {count > 1 && (
                      <text x={x} y={y + 0.17} textAnchor="middle" fontSize=".5" fontWeight="700" fill={SEAT_COLOURS[s].stroke}>
                        ×{count}
                      </text>
                    )}
                  </g>
                );
              });
            })}
          </svg>
        </div>

        {view.lastThrow && (
          <div className="mt-3 flex flex-wrap items-end justify-center gap-3">
            {Object.entries(view.lastThrow.throws).map(([s, marked]) => {
              const n = view.sticks[Number(s)];
              return (
                <div key={s} className="flex flex-col items-center gap-1">
                  <div className="flex gap-0.5">
                    {Array.from({ length: n }, (_, k) => (
                      <Stick key={k} marked={k < marked} size={0.7} />
                    ))}
                  </div>
                  <span className="max-w-16 truncate text-[10px] text-gold-200/80">{name(Number(s))}</span>
                </div>
              );
            })}
            <div className="ml-2 text-center">
              <div className="font-display text-2xl font-black text-gold-100">{MOVE_WORD[view.lastThrow.value]}</div>
              <div className="text-[10px] uppercase tracking-widest text-gold-200/70">
                {view.lastThrow.blanks} blank{view.lastThrow.blanks === 1 ? "" : "s"} · {name(view.lastThrow.mover)}
              </div>
            </div>
          </div>
        )}

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={myTurnThrow || myTurnMove} deadline={view.deadline} total={view.time} />

        {myTurnThrow && seat !== null && (
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            {Array.from({ length: view.sticks[seat] + 1 }, (_, marked) => (
              <button
                key={marked}
                onClick={() => act({ type: "throw", marked })}
                className="flex flex-col items-center gap-1 rounded-2xl bg-black/25 px-4 py-2 transition hover:-translate-y-0.5 hover:bg-black/40"
              >
                <div className="flex gap-1">
                  {Array.from({ length: view.sticks[seat] }, (_, k) => (
                    <Stick key={k} marked={k < marked} />
                  ))}
                </div>
                <span className="text-[11px] font-bold uppercase tracking-widest text-gold-100">
                  {view.sticks[seat] === 1 ? (marked ? "marked" : "blank") : `${marked} marked`}
                </span>
              </button>
            ))}
          </div>
        )}
        {myTurnMove && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {view.options.map((o) => (
              <FeltButton key={o.piece} className="h-9 px-3 text-sm" onClick={() => act({ type: "move", piece: o.piece })}>
                {o.from === null ? "Enter a piece" : `From ${spotName(o.from)}`} → {spotName(o.to)}
              </FeltButton>
            ))}
          </div>
        )}
      </Felt>

      <SideList title="Players" className="lg:w-72">
        <ul className="space-y-2">
          {view.pieces.map((ps, s) => {
            const start = ps.filter((p) => p.pos === null).length;
            const home = ps.filter((p) => p.pos === "home").length;
            return (
              <li key={s} className={`rounded-xl p-2 ${view.mover === s && !view.finished ? "bg-gold-100" : "bg-paper-100"}`}>
                <div className="flex items-center gap-2 text-sm">
                  <span className="size-3.5 rounded-full ring-1" style={{ background: SEAT_COLOURS[s].fill, borderColor: SEAT_COLOURS[s].stroke }} />
                  <Avatar name={view.seats[s].name} bot={view.seats[s].bot} size={20} />
                  <span className="font-semibold text-ink-800">{name(s)}</span>
                  {view.phase === "throw" && !view.finished && view.thrown.includes(s) && <span className="ml-auto text-[10px] uppercase text-jade-600">thrown</span>}
                </div>
                <div className="mt-0.5 text-xs text-ink-500">
                  {role(s)} · start {start} · home <b className="text-ink-800">{home}</b>/2
                </div>
              </li>
            );
          })}
        </ul>
      </SideList>
    </div>
  );
}
