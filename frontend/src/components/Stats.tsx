"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BY_ID, CATALOG } from "@/games/catalog";
import { fetchJSON } from "@/lib/auth";
import { useGame } from "@/lib/client";
import { Avatar, Panel, Spinner, Tag } from "./ui";

type Row = { id: string; name: string; guest: boolean; played: number; wins: number; rating: number };

export function Leaderboard() {
  const params = useSearchParams();
  const router = useRouter();
  const game = params.get("game") ?? "";
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const me = useGame((s) => s.me);

  useEffect(() => {
    setRows(null);
    setError(null);
    fetchJSON<{ rows: Row[] }>(`/api/leaderboard?limit=100${game ? `&game=${game}` : ""}`)
      .then((r) => setRows(r.rows))
      .catch((e: Error) => setError(e.message));
  }, [game]);

  return (
    <div className="mt-8">
      <div className="flex justify-center">
        <select
          value={game}
          onChange={(e) => router.replace(e.target.value ? `/leaderboard?game=${e.target.value}` : "/leaderboard")}
          className="h-10 rounded-full border border-paper-400 bg-paper-50 px-4 font-display text-sm font-semibold text-ink-800"
          aria-label="Which game"
        >
          <option value="">All games</option>
          {CATALOG.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </div>
      <Panel className="mt-6 overflow-hidden">
        {error ? (
          <p className="p-6 text-center text-ink-600">Couldn&apos;t load the leaderboard: {error}</p>
        ) : rows === null ? (
          <p className="flex items-center justify-center gap-2 p-6 text-ink-500">
            <Spinner /> Loading…
          </p>
        ) : rows.length === 0 ? (
          <p className="p-8 text-center font-serif text-lg italic text-ink-600">No rated games yet. Gather some friends!</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-leather text-left font-display text-[11px] uppercase tracking-[0.2em] text-gold-200">
              <tr>
                <th className="px-4 py-3 text-right">#</th>
                <th className="px-2 py-3">Player</th>
                <th className="px-2 py-3 text-right">Rating</th>
                <th className="hidden px-2 py-3 text-right sm:table-cell">Games</th>
                <th className="px-4 py-3 text-right">Wins</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-paper-300">
              {rows.map((r, i) => (
                <tr key={r.id} className={r.id === me?.id ? "bg-gold-100/60" : i < 3 ? "bg-paper-50" : ""}>
                  <td className="px-4 py-2.5 text-right font-display font-bold text-gold-700">{i + 1}</td>
                  <td className="px-2 py-2.5">
                    <Link href={`/profile?id=${r.id}`} className="flex items-center gap-2.5 font-semibold text-ink-800 hover:underline">
                      <Avatar name={r.name} size={26} />
                      <span className="truncate">{r.name}</span>
                      {r.guest && <span className="text-[10px] font-normal uppercase tracking-wider text-ink-400">guest</span>}
                    </Link>
                  </td>
                  <td className="px-2 py-2.5 text-right font-display text-base font-bold tabular-nums text-ink-900">{r.rating}</td>
                  <td className="hidden px-2 py-2.5 text-right tabular-nums text-ink-600 sm:table-cell">{r.played}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-ink-600">{r.wins}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </div>
  );
}

type Stats = {
  profile: { id: string; name: string; guest: boolean; games: number; wins: number; practice: number; rating: number; createdAt: number };
  games: { game: string; played: number; wins: number; practice: number; best: number | null; rating: number; lastPlayed: number | null }[];
  recent: {
    id: number;
    game: string;
    endedAt: number;
    rated: boolean;
    players: { id: string | null; name: string; bot: boolean; rank: number; score: number; won: boolean; before: number | null; after: number | null }[];
  }[];
};

export function Profile() {
  const params = useSearchParams();
  const me = useGame((s) => s.me);
  const id = params.get("id") ?? me?.id ?? "";
  const [data, setData] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setData(null);
    setError(null);
    fetchJSON<Stats>(`/api/players/${id}`)
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, [id, me?.name]);

  if (!id) return <p className="text-center text-ink-500">Loading…</p>;
  if (error) return <p className="text-center text-ink-600">Couldn&apos;t load this player: {error}</p>;
  if (!data) {
    return (
      <p className="flex items-center justify-center gap-2 text-ink-500">
        <Spinner /> Loading…
      </p>
    );
  }
  const p = data.profile;
  const winRate = p.games ? Math.round((100 * p.wins) / p.games) : 0;
  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-3xl bg-leather p-6 text-center frame-gold sm:p-8">
        <Avatar name={p.name} size={84} className="mx-auto" />
        <h1 className="mt-4 font-display text-4xl font-black text-gold">{p.name}</h1>
        <p className="mt-1 text-sm text-gold-200/70">
          {p.guest ? "Guest" : "Member"} since {new Date(p.createdAt * 1000).toLocaleDateString()}
          {me?.id === p.id && " · this is you"}
        </p>
        <div className="mx-auto mt-6 grid max-w-xl grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Rating", p.rating],
            ["Rated games", p.games],
            ["Win rate", `${winRate}%`],
            ["Practice", p.practice],
          ].map(([k, v]) => (
            <div key={k} className="rounded-2xl border border-gold-500/25 bg-oxblood-950/35 px-3 py-3">
              <div className="font-display text-2xl font-bold text-gold-100">{v}</div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-gold-200/60">{k}</div>
            </div>
          ))}
        </div>
      </div>

      <Panel className="overflow-hidden">
        <h2 className="border-b border-paper-300 px-5 py-3 text-sm font-bold uppercase tracking-[0.2em] text-ink-700">By game</h2>
        {data.games.length === 0 ? (
          <p className="p-5 text-sm text-ink-500">No games played yet.</p>
        ) : (
          <table className="w-full text-sm">
            <tbody className="divide-y divide-paper-300">
              {data.games.map((g) => (
                <tr key={g.game}>
                  <td className="px-5 py-2.5">
                    <Link href={`/games/${g.game}`} className="font-semibold text-ink-800 hover:underline">
                      {BY_ID[g.game]?.name ?? g.game}
                    </Link>
                  </td>
                  <td className="px-2 py-2.5 text-right font-display font-bold tabular-nums">{g.rating}</td>
                  <td className="px-2 py-2.5 text-right text-ink-600">
                    {g.wins}/{g.played} won
                  </td>
                  <td className="hidden px-5 py-2.5 text-right text-ink-500 sm:table-cell">{g.practice} practice</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>

      <Panel className="overflow-hidden">
        <h2 className="border-b border-paper-300 px-5 py-3 text-sm font-bold uppercase tracking-[0.2em] text-ink-700">Recent games</h2>
        {data.recent.length === 0 ? (
          <p className="p-5 text-sm text-ink-500">Nothing yet.</p>
        ) : (
          <ul className="divide-y divide-paper-300">
            {data.recent.map((m) => {
              const mine = m.players.find((x) => x.id === p.id);
              return (
                <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3 text-sm">
                  <span className="w-20 shrink-0 text-xs text-ink-500">{new Date(m.endedAt * 1000).toLocaleDateString()}</span>
                  <Link href={`/games/${m.game}`} className="font-semibold text-ink-800 hover:underline">
                    {BY_ID[m.game]?.name ?? m.game}
                  </Link>
                  {mine && <Tag tone={mine.won ? "gold" : "paper"}>{mine.won ? "Won" : `#${mine.rank}`}</Tag>}
                  {!m.rated && <Tag>practice</Tag>}
                  <span className="ml-auto truncate text-xs text-ink-500">{m.players.map((x) => x.name).join(" · ")}</span>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
