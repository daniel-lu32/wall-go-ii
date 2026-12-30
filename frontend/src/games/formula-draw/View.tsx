"use client";

import { Avatar } from "@/components/ui";
import { Felt, FeltButton, LastEvent, SideList, Status, useSoundOn } from "../kit";
import type { ViewProps } from "../types";
import { BackCard, DECK_TINT, FaceCard } from "./Cards";

type Me = {
  coins: number;
  owned: number[];
  sel: Record<string, number>;
  backs: { deck: number; flip: number }[];
  reshuffles: number;
  started: boolean;
};
type V = {
  phase: "build" | "draw" | "done";
  decks: string[][];
  deckNames: string[];
  prices: number[];
  budget: number;
  me: Me | null;
  locked: number[];
  bought: number[][];
  lines: string[][];
  passed: number[];
  left: number[];
  previews: { tokens: string[]; value: string }[];
  final: { tokens: string[]; value: string; num: number }[] | null;
  times: { build: number; draw: number };
};

const SLOTS = 10;

function Formula({ tokens, value, size = "sm" }: { tokens: string[]; value: string; size?: "xs" | "sm" }) {
  if (!tokens.length) return <span className="text-xs italic text-gold-200/50">no formula yet</span>;
  return (
    <span className="flex flex-wrap items-center gap-1">
      {tokens.map((t, i) => (
        <FaceCard key={i} t={t} size={size} />
      ))}
      <span className="ml-1 font-display text-lg font-bold text-gold-100">= {value}</span>
    </span>
  );
}

export default function FormulaDrawView({ view, seat, act }: ViewProps<V>) {
  const me = view.me;
  const name = (i: number) => (i === seat ? "You" : view.seats[i]?.name);
  const selCount = me ? Object.keys(me.sel).length : 0;
  const locked = seat !== null && view.locked.includes(seat);
  const myLine = seat !== null ? view.lines[seat] : [];
  const lineDone = myLine.length >= SLOTS;
  const myLeft = seat !== null ? view.left[seat] : 0;
  const mustOpen = myLeft - 1 < SLOTS - myLine.length;
  const myTurn = view.phase === "draw" && seat !== null && !lineDone;
  useSoundOn(view.phase, "turn", view.phase !== "done");
  useSoundOn(myLine.length, "flip");

  const status = (() => {
    if (view.finished) {
      const best = view.final ? view.final.reduce((b, f, i) => (f.num > view.final![b].num ? i : b), 0) : 0;
      return `${name(best)} ${best === seat ? "write" : "writes"} the biggest formula.`;
    }
    if (view.phase === "build") return locked ? "Locked in. Waiting for the others…" : `Build a deck of exactly 20 cards (${selCount}/20).`;
    if (lineDone) return "Your formula is complete. Waiting for the others…";
    return mustOpen ? "Every card left is needed: open." : "Open the next card, or pass it unseen.";
  })();

  const cycle = (card: number) => {
    const cur = me?.sel[String(card)];
    const next = cur === undefined ? 1 : cur === 0 ? 2 : 0;
    act({ type: "set", card, state: next });
  };

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <Felt className="flex-1">
        {view.phase === "build" && me && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] uppercase tracking-[0.25em] text-gold-200/70">coins {me.coins}</span>
              {[1, 2, 3].map((d) => {
                const owned = me.owned.includes(d);
                return (
                  <button
                    key={d}
                    disabled={owned || locked || me.coins < view.prices[d]}
                    onClick={() => act({ type: "buy", deck: d })}
                    className="flex items-center gap-1.5 rounded-full bg-black/25 py-0.5 pl-0.5 pr-2.5 text-xs text-gold-100 hover:bg-black/40 disabled:opacity-45"
                  >
                    <BackCard deck={d} flip={0} size="xs" />
                    {owned ? `${view.deckNames[d]} ✓` : `Buy ${view.deckNames[d]} · ${view.prices[d]}`}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 space-y-3">
              {me.owned.map((d) => (
                <div key={d} className="rounded-2xl bg-black/20 p-2.5">
                  <div className="mb-2 flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-gold-200/80">
                    <span className="inline-block size-3 rounded-sm" style={{ background: DECK_TINT[d] }} />
                    {view.deckNames[d]} deck
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {view.decks[d].map((t, i) => {
                      const card = d * 20 + i;
                      const o = me.sel[String(card)];
                      return (
                        <button key={i} disabled={locked} onClick={() => cycle(card)} className="rounded-md transition hover:-translate-y-0.5 disabled:hover:translate-y-0">
                          <FaceCard t={t} size="sm" dim={o === undefined} mark={o === undefined ? null : o === 0 ? "up" : "down"} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-2 text-center text-xs text-gold-200/60">Tap a card: in ▲ → in ▼ → out. Its back shows which way up it went in.</p>
          </>
        )}

        {view.phase !== "build" && seat !== null && (
          <>
            <div className="text-[11px] uppercase tracking-[0.25em] text-gold-200/70">your line</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {Array.from({ length: SLOTS }, (_, i) =>
                myLine[i] !== undefined ? (
                  <FaceCard key={i} t={myLine[i]} />
                ) : (
                  <span key={i} className="inline-block h-16 w-11 rounded-md border-2 border-dashed border-gold-200/25" />
                ),
              )}
            </div>
            <div className="mt-3 min-h-12">
              <Formula tokens={view.previews[seat]?.tokens ?? []} value={view.previews[seat]?.value ?? "0"} />
            </div>
            {me && me.backs.length > 0 && (
              <div className="mt-3 rounded-2xl bg-black/20 p-3">
                <div className="mb-2 flex items-center justify-between text-[11px] uppercase tracking-[0.2em] text-gold-200/70">
                  <span>your deck, face down · {me.backs.length} left</span>
                  <span>passed {view.passed[seat]}/10</span>
                </div>
                <div className="flex flex-wrap items-end gap-1">
                  {me.backs.map((b, i) => (
                    <span key={i} className={i === 0 ? "mr-1.5 animate-bob" : ""}>
                      <BackCard deck={b.deck} flip={b.flip} size={i === 0 ? "md" : "xs"} />
                    </span>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  <FeltButton onClick={() => act({ type: "open" })}>Open</FeltButton>
                  <FeltButton tone="ghost" disabled={mustOpen} onClick={() => act({ type: "pass" })}>
                    Pass
                  </FeltButton>
                  {!me.started && (
                    <FeltButton tone="ghost" disabled={!me.reshuffles} onClick={() => act({ type: "reshuffle" })}>
                      Reshuffle ({me.reshuffles})
                    </FeltButton>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        <div className="mt-4 min-h-7">
          <LastEvent events={view.events} />
        </div>
        <Status
          className="mt-2"
          text={status}
          mine={(view.phase === "build" && !locked) || myTurn}
          deadline={view.deadline}
          total={view.phase === "build" ? view.times.build : view.times.draw}
        />
        {view.phase === "build" && me && (
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <FeltButton tone="ghost" disabled={locked} onClick={() => act({ type: "auto" })}>
              Suggest a deck
            </FeltButton>
            <FeltButton tone="ghost" disabled={locked} onClick={() => act({ type: "clear" })}>
              Clear
            </FeltButton>
            <FeltButton disabled={!locked && selCount !== 20} onClick={() => act({ type: "lock", value: !locked })}>
              {locked ? "Unlock" : `Lock in (${selCount}/20)`}
            </FeltButton>
          </div>
        )}

        {view.final && (
          <div className="mt-4 space-y-1.5">
            {view.final
              .map((f, p) => ({ f, p }))
              .sort((a, b) => b.f.num - a.f.num)
              .map(({ f, p }, k) => (
                <div key={p} className={`flex flex-wrap items-center gap-3 rounded-xl px-3 py-2 ${k === 0 ? "bg-gold-300/25 ring-1 ring-gold-300" : "bg-black/20"}`}>
                  <span className="w-24 truncate text-sm font-semibold text-gold-50">{name(p)}</span>
                  <Formula tokens={f.tokens} value={f.value} size="xs" />
                </div>
              ))}
          </div>
        )}
      </Felt>

      <SideList title={view.phase === "build" ? "The builders" : "Everyone's lines"} className="lg:w-80">
        <ul className="space-y-2">
          {view.seats.map((s, p) => (
            <li key={p} className="rounded-xl bg-paper-100 px-2.5 py-2">
              <div className="flex items-center gap-2 text-sm text-ink-800">
                <Avatar name={s.name} bot={s.bot} size={22} />
                <span className="flex-1 truncate font-semibold">{name(p)}</span>
                {view.bought[p].map((d) => (
                  <span key={d} className="inline-block size-3 rounded-sm" title={`${view.deckNames[d]} deck`} style={{ background: DECK_TINT[d] }} />
                ))}
                {view.phase === "build" && <span className="text-xs text-ink-400">{view.locked.includes(p) ? "locked ✓" : "building"}</span>}
                {view.phase === "draw" && <span className="text-xs text-ink-400">{view.lines[p].length}/10</span>}
              </div>
              {view.phase !== "build" && view.lines[p].length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-0.5">
                  {view.lines[p].map((t, i) => (
                    <FaceCard key={i} t={t} size="xs" />
                  ))}
                </div>
              )}
              {view.phase === "draw" && view.previews[p]?.tokens.length > 0 && <div className="mt-1 text-xs text-ink-500">so far = {view.previews[p].value}</div>}
            </li>
          ))}
        </ul>
      </SideList>
    </div>
  );
}
