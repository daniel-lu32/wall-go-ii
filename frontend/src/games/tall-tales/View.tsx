"use client";

import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { Die } from "./Die";

type Turn = { roller: number; said: number; doubter: number | null; from: number; to: number; face?: number; result?: "truth" | "lie" };
type V = {
  phase: "announce" | "doubt";
  track: number;
  pos: number[];
  chips: number[];
  table: number;
  roller: number;
  said: number | null;
  passed: number[];
  face: number | null;
  history: Turn[];
  winner: number | null;
  bonus: number;
  turnTime: number;
  window: number;
};

export default function TallTalesView({ view, seat, act }: ViewProps<V>) {
  const name = (s: number) => (s === seat ? "You" : view.seats[s]?.name);
  const rolling = view.phase === "announce" && view.roller === seat && !view.finished;
  const canDoubt = view.phase === "doubt" && seat !== null && seat !== view.roller && !view.passed.includes(seat) && view.chips[seat] > 0 && !view.finished;
  useSoundOn(`${view.roller}-${view.history.length}`, "flip");
  useSoundOn(rolling || canDoubt ? `${view.phase}-${view.history.length}` : null, "turn", rolling || canDoubt);

  const status = (() => {
    if (view.finished) return view.winner !== null ? `${name(view.winner)} crossed the line first.` : "Race over.";
    if (view.phase === "announce") return rolling ? "Announce your roll. Truth optional." : `${view.seats[view.roller].name} is rolling…`;
    if (seat === view.roller) return `You said ${view.said}. Will anyone doubt you?`;
    return canDoubt ? `${view.seats[view.roller].name} says ${view.said}. Doubt it?` : `${view.seats[view.roller].name} says ${view.said}…`;
  })();

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.25em] text-gold-200/70">
          <span>{view.track} spaces to the line</span>
          <span>
            on the table: <b className="text-gold-100">{view.table}</b>
          </span>
        </div>
        <div className="mt-3 space-y-1.5 rounded-2xl bg-[#232a3a] p-3 shadow-inner ring-1 ring-black/40">
          {view.seats.map((s, p) => {
            const at = view.pos[p];
            return (
              <div key={p} className="flex items-center gap-2">
                <span className={`w-20 truncate text-xs ${p === view.roller && !view.finished ? "font-bold text-gold-200" : "text-gold-100/80"}`}>{name(p)}</span>
                <div className="relative h-7 flex-1 rounded-full bg-[#323b52]">
                  {Array.from({ length: view.track - 1 }, (_, i) => (
                    <span key={i} className="absolute top-1/2 h-2 w-px -translate-y-1/2 bg-white/10" style={{ left: `${((i + 1) / view.track) * 100}%` }} />
                  ))}
                  <span className="absolute right-1 top-1/2 -translate-y-1/2 text-sm">🏁</span>
                  <span className="absolute top-0.5 transition-[left] duration-700 ease-out" style={{ left: `calc(${(at / view.track) * 100}% - ${(at / view.track) * 24}px)` }}>
                    <Avatar name={s.name} bot={s.bot} size={24} />
                  </span>
                </div>
                <span className="w-14 text-right text-xs text-gold-200/80">
                  {at}/{view.track}
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-col items-center gap-3">
          {rolling ? (
            <>
              <Die value={view.face} />
              <div className="flex flex-wrap justify-center gap-2">
                {[1, 2, 3, 4, 5].map((v) => (
                  <button
                    key={v}
                    onClick={() => act({ type: "announce", value: v })}
                    className={`size-11 rounded-full font-display text-xl font-bold shadow transition hover:-translate-y-0.5 ${v === view.face ? "bg-gold-300 text-ink-950 ring-2 ring-gold-100" : "bg-paper-50 text-oxblood-800"}`}
                  >
                    {v}
                  </button>
                ))}
                <FeltButton tone="ghost" className="h-11 px-4" onClick={() => act({ type: "announce", value: "bust" })}>
                  Own up: Bust
                </FeltButton>
              </div>
              <p className="text-xs text-gold-200/70">Highlighted: what you really rolled. Say anything.</p>
            </>
          ) : view.phase === "doubt" && !view.finished ? (
            <div className="flex flex-col items-center gap-2">
              <div className="flex items-center gap-3">
                <Avatar name={view.seats[view.roller].name} bot={view.seats[view.roller].bot} size={40} />
                <span className="rounded-2xl bg-paper-50 px-4 py-2 font-display text-2xl font-bold text-oxblood-800 shadow">&ldquo;I rolled a {view.said}!&rdquo;</span>
              </div>
              {canDoubt && (
                <div className="flex gap-3">
                  <FeltButton tone="garnet" onClick={() => act({ type: "doubt" })}>
                    Doubt it
                  </FeltButton>
                  <FeltButton tone="ghost" onClick={() => act({ type: "pass" })}>
                    Let it go
                  </FeltButton>
                </div>
              )}
            </div>
          ) : (
            <Die value={null} hidden size={64} />
          )}
        </div>

        <div className="mt-3 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status className="mt-2" text={status} mine={rolling || canDoubt} deadline={view.finished ? null : view.deadline} total={view.phase === "announce" ? view.turnTime : view.window} />
      </Felt>

      <div className="flex flex-col gap-4 lg:w-72">
        <SideList title="Chips">
          <ul className="space-y-1.5">
            {view.seats
              .map((s, p) => ({ s, p }))
              .sort((a, b) => view.chips[b.p] - view.chips[a.p])
              .map(({ s, p }) => (
                <li key={p} className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ${p === seat ? "bg-gold-100/60" : "bg-paper-100"}`}>
                  <Avatar name={s.name} bot={s.bot} size={22} />
                  <span className="flex-1 truncate text-sm font-semibold text-ink-800">{name(p)}</span>
                  {view.phase === "doubt" && view.passed.includes(p) && !view.finished && <span className="text-[10px] text-ink-400">let it go</span>}
                  {view.winner === p && <span>🏁</span>}
                  <b className="w-6 text-right text-oxblood-800">{view.chips[p]}</b>
                </li>
              ))}
          </ul>
        </SideList>
        {view.history.length > 0 && (
          <SideList title="Tales told">
            <ul className="space-y-1 text-xs text-ink-700">
              {[...view.history].reverse().map((h, i) => (
                <li key={i} className="rounded-lg bg-paper-100 px-2 py-1">
                  <b>{name(h.roller)}</b> {h.said === 0 ? "owned up to a Bust" : `said ${h.said}`}
                  {h.doubter !== null && (
                    <>
                      {" "}
                      · {name(h.doubter)} doubted:{" "}
                      <b className={h.result === "lie" ? "text-garnet-600" : "text-jade-600"}>{h.result === "lie" ? `a lie (${h.face === 0 ? "Bust" : h.face})` : "true"}</b>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </SideList>
        )}
      </div>
    </div>
  );
}
