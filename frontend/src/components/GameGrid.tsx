"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CATALOG, KIND_LABEL, META, playersLabel, type GameInfo, type Kind } from "@/games/catalog";
import { ARTS } from "@/games/registry";
import { useGame } from "@/lib/client";
import { Divider, Tag } from "./ui";

type PlayerFilter = "any" | "2" | "3-5" | "6+";

function fits(id: string, f: PlayerFilter): boolean {
  const m = META[id];
  if (!m || f === "any") return true;
  const [lo, hi] = f === "2" ? [2, 2] : f === "3-5" ? [3, 5] : [6, 99];
  return m.minPlayers <= hi && m.maxPlayers >= lo;
}

export function GameGrid() {
  const [kind, setKind] = useState<Kind | "all">("all");
  const [players, setPlayers] = useState<PlayerFilter>("any");
  const lobby = useGame((s) => s.lobby);
  const shown = useMemo(
    () => CATALOG.filter((g) => (kind === "all" || g.kind === kind) && fits(g.id, players)),
    [kind, players],
  );
  const count = (k: Kind | "all") => CATALOG.filter((g) => k === "all" || g.kind === k).length;

  return (
    <section id="games" className="mx-auto max-w-7xl scroll-mt-20 px-4 pt-14 sm:px-6">
      <Divider>The games</Divider>
      <div className="mt-8 flex flex-col items-center gap-3">
        <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Filter by match type">
          {(["all", "main", "death"] as const).map((k) => (
            <Pill key={k} active={kind === k} onClick={() => setKind(k)}>
              {k === "all" ? "All" : k === "main" ? "Main Matches" : "Death Matches"}
              <span className="ml-1.5 opacity-60">{count(k)}</span>
            </Pill>
          ))}
        </div>
        <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Filter by player count">
          {(["any", "2", "3-5", "6+"] as const).map((p) => (
            <Pill key={p} small active={players === p} onClick={() => setPlayers(p)}>
              {p === "any" ? "Any size" : `${p} players`}
            </Pill>
          ))}
        </div>
      </div>
      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((g, i) => (
          <GameCard key={g.id} game={g} online={lobby?.games[g.id]?.players ?? 0} index={i} />
        ))}
      </div>
      {shown.length === 0 && <p className="mt-10 text-center font-serif text-lg italic text-ink-600">No games match those filters yet.</p>}
    </section>
  );
}

function Pill({ active, onClick, children, small = false }: { active: boolean; onClick: () => void; children: React.ReactNode; small?: boolean }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border font-display font-semibold tracking-wider transition ${small ? "h-8 px-3.5 text-[11px]" : "h-10 px-5 text-xs"} ${
        active
          ? "border-oxblood-700 bg-oxblood-800 text-gold-100 shadow-[inset_0_1px_0_rgb(255_255_255/.1),0_6px_14px_-8px_rgb(61_19_15/.9)]"
          : "border-paper-400 bg-paper-50/70 text-ink-600 hover:border-gold-500 hover:text-ink-900"
      }`}
    >
      {children}
    </button>
  );
}

export function GameCard({ game, online, index = 0 }: { game: GameInfo; online: number; index?: number }) {
  const Art = ARTS[game.id];
  const death = game.kind === "death";
  return (
    <Link
      href={`/games/${game.id}`}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-paper-300 bg-ivory shadow-card transition duration-300 hover:-translate-y-1 hover:border-gold-400 hover:shadow-lift animate-rise"
      style={{ animationDelay: `${Math.min(index, 12) * 45}ms` }}
    >
      <div className="relative h-44 overflow-hidden bg-felt">
        <div className="absolute inset-0 transition duration-500 group-hover:scale-[1.04]">{Art ? <Art /> : null}</div>
        <Corners />
        <span
          className={`absolute left-4 top-4 rounded-full px-2.5 py-1 font-display text-[10px] font-bold tracking-[0.18em] ${
            death ? "bg-garnet-600 text-gold-50" : "bg-gold-300 text-ink-950"
          }`}
        >
          {KIND_LABEL[game.kind].toUpperCase()}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-2xl font-bold text-ink-900 engraved">{game.name}</h3>
        <p className="mt-1 font-serif text-[17px] italic leading-snug text-ink-600">{game.tagline}</p>
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
          <Tag>{playersLabel(game.id)}</Tag>
          <Tag>{game.minutes}</Tag>
          {online > 0 && (
            <Tag tone="jade">
              <span className="size-1.5 rounded-full bg-jade-500" />
              {online} playing
            </Tag>
          )}
          <span className="ml-auto font-display text-sm font-bold tracking-wider text-garnet-600 transition group-hover:translate-x-1">
            Play →
          </span>
        </div>
      </div>
    </Link>
  );
}

function Corners() {
  const c = "absolute size-5 border-gold-400/60";
  return (
    <>
      <span className={`${c} right-3 top-3 border-r border-t`} />
      <span className={`${c} bottom-3 left-3 border-b border-l`} />
      <span className={`${c} bottom-3 right-3 border-b border-r`} />
    </>
  );
}
