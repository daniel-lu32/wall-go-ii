"use client";

import { useCallback, useEffect, useState } from "react";
import { BY_ID } from "@/games/catalog";
import { apiBase } from "@/lib/config";
import { Button, Panel, Spinner } from "./ui";

type Day = { day: string; visitors: number; views: number; games: number; finished: number; sessions: number; newGuests: number; newAccounts: number; peak: number };
type GameRow = {
  id: string;
  tables: number;
  games: number;
  practice: number;
  multiplayer: number;
  finished: number;
  seats_human: number;
  seats_bot: number;
  skips: number;
  chat: number;
  minutes: number;
  avgMinutes: number | null;
};
type Report = {
  since: string;
  days: number;
  daily: Day[];
  games: GameRow[];
  pages: { path: string; views: number; visitors: number }[];
  referrers: { host: string; visitors: number }[];
  devices: Record<string, number>;
  totals: {
    visits: number;
    views: number;
    games: number;
    finished: number;
    practice: number;
    multiplayer: number;
    playMinutes: number;
    newGuests: number;
    newAccounts: number;
    peak: number;
    peakAt: string | null;
  };
  allTime: { players: number; accounts: number; matches: number };
  now: { online: number; tables: number; playing: number; store: string };
};

const KEY = "gg.statsKey";
const RANGES = [7, 30, 90] as const;
// Series colours, validated on the paper surface (garnet passes outright; gold needs visible labels).
const SERIES = "#9b1b30";
const SECOND = "#b98e3e";
const GRID = "#eee4d2";

const whole = new Intl.NumberFormat("en");
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const fmt = (n: number) => (Math.abs(n) >= 10_000 ? compact.format(n) : whole.format(n));
const dayLabel = (iso: string, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en", { ...opts, timeZone: "UTC" });

function pageName(path: string): string {
  if (path === "/") return "Home";
  if (path === "/games") return "All games";
  if (path.startsWith("/games/")) return BY_ID[path.slice(7)]?.name ?? path.slice(7);
  return { "/room": "Game tables", "/leaderboard": "Leaderboard", "/about": "About", "/profile": "Profile", "/stats": "Statistics" }[path] ?? "Other pages";
}

export function StatsScreen() {
  const [days, setDays] = useState<number>(30);
  const [key, setKey] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [data, setData] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needKey, setNeedKey] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => setKey(localStorage.getItem(KEY)), []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${apiBase()}/api/stats?days=${days}`, { headers: key ? { "X-Stats-Key": key } : {} });
      if (res.status === 403) {
        setNeedKey(true);
        const body = await res.json().catch(() => ({}));
        setError(body.detail ?? "This page needs the statistics key.");
        return;
      }
      if (!res.ok) throw new Error(res.statusText);
      setNeedKey(false);
      setData(await res.json());
    } catch {
      setError("Couldn't reach the game server. It may be waking up; try again in a minute.");
    } finally {
      setLoading(false);
    }
  }, [days, key]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-3xl font-black text-ink-900 sm:text-4xl">Site statistics</h1>
      <p className="mt-1 text-sm text-ink-500">Anonymous counts: visitors are counted once a day with a code that changes daily. No cookies, no addresses.</p>

      {needKey && (
        <Panel className="mt-6 max-w-md p-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const k = draft.trim();
              if (!k) return;
              localStorage.setItem(KEY, k);
              setKey(k);
            }}
          >
            <label className="block text-sm font-semibold text-ink-800" htmlFor="stats-key">
              Statistics key
            </label>
            <p className="mt-1 text-xs text-ink-500">The STATS_KEY value from the game server&apos;s settings. It is remembered in this browser.</p>
            <div className="mt-3 flex gap-2">
              <input
                id="stats-key"
                type="password"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                className="min-w-0 flex-1 rounded-xl border border-paper-300 bg-white px-3 py-2 text-sm text-ink-900"
                autoComplete="off"
              />
              <Button variant="garnet" type="submit">
                Open
              </Button>
            </div>
            {error && <p className="mt-2 text-xs text-garnet-700">{error}</p>}
          </form>
        </Panel>
      )}

      {!needKey && (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            {RANGES.map((r) => (
              <button
                key={r}
                onClick={() => setDays(r)}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${days === r ? "bg-oxblood-800 text-gold-100" : "bg-paper-100 text-ink-700 hover:bg-paper-200"}`}
              >
                Last {r} days
              </button>
            ))}
            <Button variant="ghost" size="sm" onClick={() => void load()} disabled={loading}>
              Refresh
            </Button>
            {key && (
              <button
                className="ml-auto text-xs text-ink-500 underline-offset-2 hover:underline"
                onClick={() => {
                  localStorage.removeItem(KEY);
                  setKey(null);
                  setData(null);
                }}
              >
                Forget the key on this browser
              </button>
            )}
          </div>
          {error && <p className="mt-4 text-sm text-garnet-700">{error}</p>}
          {!data && !error && (
            <div className="mt-16 flex justify-center gap-3 text-ink-500">
              <Spinner /> Loading…
            </div>
          )}
          {data && (
            <div className={`transition-opacity ${loading ? "opacity-50" : ""}`}>
              <Body data={data} />
            </div>
          )}
        </>
      )}
    </main>
  );
}

function Body({ data }: { data: Report }) {
  const [table, setTable] = useState(false);
  const t = data.totals;
  const desktop = data.devices.desktop ?? 0;
  const mobile = data.devices.mobile ?? 0;
  const devices = desktop + mobile;
  return (
    <div className="mt-5 space-y-6">
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-600">
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-jade-500" /> Right now: <b className="text-ink-900">{fmt(data.now.online)}</b> online
        </span>
        <span>
          <b className="text-ink-900">{fmt(data.now.tables)}</b> tables open
        </span>
        <span>
          <b className="text-ink-900">{fmt(data.now.playing)}</b> games in progress
        </span>
        {data.now.store === "memory" && <span className="text-garnet-700">Not saved: the server has no database, so these reset on restart.</span>}
      </p>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Tile label="Visits" value={t.visits} sub={`${fmt(t.views)} page views`} />
        <Tile label="Games started" value={t.games} sub={`${fmt(t.finished)} finished`} />
        <Tile label="Games with friends" value={t.multiplayer} sub={`${fmt(t.practice)} against the computer`} />
        <Tile label="Hours played" value={Math.round(t.playMinutes / 6) / 10} sub="in finished games" />
        <Tile label="New players" value={t.newGuests + t.newAccounts} sub={`${fmt(t.newAccounts)} with accounts`} />
        <Tile label="Most online at once" value={t.peak} sub={t.peakAt ? dayLabel(t.peakAt.slice(0, 10)) : "—"} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel className="p-5">
          <ChartHead title="Visitors per day" />
          <ColumnChart points={data.daily.map((d) => ({ key: d.day, label: dayLabel(d.day), value: d.visitors, detail: `${fmt(d.views)} page views` }))} unit="visitors" />
        </Panel>
        <Panel className="p-5">
          <ChartHead title="Games started per day" />
          <ColumnChart points={data.daily.map((d) => ({ key: d.day, label: dayLabel(d.day), value: d.games, detail: `${fmt(d.finished)} finished` }))} unit="games" />
        </Panel>
      </div>
      <div>
        <button onClick={() => setTable(!table)} className="text-sm font-semibold text-garnet-700 underline-offset-2 hover:underline">
          {table ? "Hide the daily table" : "Show the daily numbers as a table"}
        </button>
        {table && (
          <Panel className="mt-3 overflow-x-auto p-0">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-paper-100 text-left text-xs uppercase tracking-wider text-ink-500">
                <tr>
                  {["Day", "Visitors", "Page views", "Games", "Finished", "Connections", "New guests", "New accounts", "Peak online"].map((h) => (
                    <th key={h} className="px-3 py-2 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="tabular-nums text-ink-800">
                {[...data.daily].reverse().map((d) => (
                  <tr key={d.day} className="border-t border-paper-200">
                    <td className="px-3 py-1.5">{dayLabel(d.day, { weekday: "short", month: "short", day: "numeric" })}</td>
                    {[d.visitors, d.views, d.games, d.finished, d.sessions, d.newGuests, d.newAccounts, d.peak].map((v, i) => (
                      <td key={i} className="px-3 py-1.5">
                        {fmt(v)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        )}
      </div>

      <Panel className="overflow-x-auto p-0">
        <div className="px-5 pt-5">
          <ChartHead title="Games" note="Sorted by games started. Practice means one person against the computer." />
        </div>
        {data.games.length === 0 ? (
          <p className="px-5 pb-5 text-sm text-ink-500">No games in this period yet.</p>
        ) : (
          <table className="mt-2 w-full min-w-[760px] text-sm">
            <thead className="bg-paper-100 text-left text-xs uppercase tracking-wider text-ink-500">
              <tr>
                {["Game", "Tables", "Started", "Finished", "With friends", "Practice", "Avg length", "Human seats", "Computer seats", "Skips", "Chat"].map((h) => (
                  <th key={h} className="px-3 py-2 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="tabular-nums text-ink-800">
              {data.games.map((g) => (
                <tr key={g.id} className="border-t border-paper-200">
                  <td className="px-3 py-1.5 font-semibold">{BY_ID[g.id]?.name ?? g.id}</td>
                  {[g.tables, g.games, g.finished, g.multiplayer, g.practice].map((v, i) => (
                    <td key={i} className="px-3 py-1.5">
                      {fmt(v)}
                    </td>
                  ))}
                  <td className="px-3 py-1.5">{g.avgMinutes === null ? "—" : `${g.avgMinutes} min`}</td>
                  {[g.seats_human, g.seats_bot, g.skips, g.chat].map((v, i) => (
                    <td key={i} className="px-3 py-1.5">
                      {fmt(v)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel className="p-5">
          <ChartHead title="Most viewed pages" note="Page views" />
          <RankedBars rows={data.pages.slice(0, 12).map((p) => ({ label: pageName(p.path), value: p.views }))} empty="No page views yet." />
        </Panel>
        <Panel className="p-5">
          <ChartHead title="Where visitors come from" note="Visits arriving from another site" />
          <RankedBars rows={data.referrers.slice(0, 12).map((r) => ({ label: r.host, value: r.visitors }))} empty="No visits from other sites yet." />
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel className="p-5">
          <ChartHead title="Devices" note="Visits by device" />
          {devices === 0 ? (
            <p className="text-sm text-ink-500">No visits yet.</p>
          ) : (
            <>
              <div className="mt-2 flex h-2 w-full gap-[2px]" role="img" aria-label={`Desktop ${Math.round((desktop / devices) * 100)}%, phone or tablet ${Math.round((mobile / devices) * 100)}%`}>
                {desktop > 0 && <span className="h-full rounded-full" style={{ width: `${(desktop / devices) * 100}%`, background: SERIES }} />}
                {mobile > 0 && <span className="h-full rounded-full" style={{ width: `${(mobile / devices) * 100}%`, background: SECOND }} />}
              </div>
              <div className="mt-3 flex gap-6 text-sm text-ink-700">
                <span className="flex items-center gap-2">
                  <span className="size-2.5 rounded-sm" style={{ background: SERIES }} /> Desktop <b className="tabular-nums">{Math.round((desktop / devices) * 100)}%</b>
                  <span className="text-ink-500">({fmt(desktop)})</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="size-2.5 rounded-sm" style={{ background: SECOND }} /> Phone or tablet <b className="tabular-nums">{Math.round((mobile / devices) * 100)}%</b>
                  <span className="text-ink-500">({fmt(mobile)})</span>
                </span>
              </div>
            </>
          )}
        </Panel>
        <Panel className="p-5">
          <ChartHead title="All time" />
          <dl className="mt-2 grid grid-cols-3 gap-3">
            {[
              ["Players", data.allTime.players],
              ["With accounts", data.allTime.accounts],
              ["Games recorded", data.allTime.matches],
            ].map(([k, v]) => (
              <div key={k as string}>
                <dt className="text-xs text-ink-500">{k}</dt>
                <dd className="text-2xl font-semibold text-ink-900">{fmt(v as number)}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-ink-500">Games recorded counts finished games with at least one person, practice included.</p>
        </Panel>
      </div>
      <p className="text-xs text-ink-500">
        Days are in UTC. Counts reach the database once a minute; this page always includes the latest. A visit counts each visitor once per day.
      </p>
    </div>
  );
}

function Tile({ label, value, sub }: { label: string; value: number; sub: string }) {
  return (
    <Panel className="p-4">
      <div className="text-xs text-ink-500">{label}</div>
      <div className="mt-1 text-3xl font-semibold text-ink-900">{fmt(value)}</div>
      <div className="mt-0.5 truncate text-xs text-ink-500">{sub}</div>
    </Panel>
  );
}

function ChartHead({ title, note }: { title: string; note?: string }) {
  return (
    <div className="mb-2">
      <h2 className="text-sm font-bold uppercase tracking-[0.2em] text-ink-700">{title}</h2>
      {note && <p className="text-xs text-ink-500">{note}</p>}
    </div>
  );
}

/** Round axis steps: 1, 2, 2.5 or 5 times a power of ten. */
function niceScale(max: number, ticks: number): { top: number; step: number } {
  const raw = Math.max(1, max) / ticks;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? 10 * pow;
  const clean = step < 1 ? 1 : step;
  return { top: Math.max(clean, Math.ceil(max / clean) * clean), step: clean };
}

type Point = { key: string; label: string; value: number; detail: string };

/** One series of columns over days: thin bars, a hairline grid, a tooltip per bar on hover and focus. */
function ColumnChart({ points, unit }: { points: Point[]; unit: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720;
  const H = 220;
  const pad = { l: 40, r: 8, t: 12, b: 28 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;
  const max = Math.max(0, ...points.map((p) => p.value));
  const { top, step } = niceScale(max, 4);
  const band = plotW / Math.max(1, points.length);
  const bw = Math.max(2, Math.min(24, band - 2));
  const y = (v: number) => pad.t + plotH - (v / top) * plotH;
  const ticks: number[] = [];
  for (let v = 0; v <= top + 1e-9; v += step) ticks.push(Math.round(v * 100) / 100);
  const every = Math.ceil(points.length / 7);
  const active = hover !== null ? points[hover] : null;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${unit} per day`}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke={GRID} strokeWidth={1} />
            <text x={pad.l - 8} y={y(v)} dy="0.35em" textAnchor="end" className="fill-ink-500 text-[11px] tabular-nums">
              {fmt(v)}
            </text>
          </g>
        ))}
        {points.map((p, i) => {
          const cx = pad.l + band * (i + 0.5);
          const x0 = cx - bw / 2;
          const x1 = cx + bw / 2;
          const yv = y(p.value);
          const h = pad.t + plotH - yv;
          const r = Math.min(4, bw / 2, h);
          const base = pad.t + plotH;
          return (
            <g key={p.key}>
              {p.value > 0 && (
                <path
                  d={`M${x0},${base} V${yv + r} Q${x0},${yv} ${x0 + r},${yv} H${x1 - r} Q${x1},${yv} ${x1},${yv + r} V${base} Z`}
                  fill={SERIES}
                  opacity={hover === null || hover === i ? 1 : 0.55}
                />
              )}
              {i % every === 0 && (
                <text x={cx} y={H - 8} textAnchor="middle" className="fill-ink-500 text-[11px]">
                  {p.label}
                </text>
              )}
              <rect
                x={pad.l + band * i}
                y={pad.t}
                width={band}
                height={plotH}
                fill="transparent"
                tabIndex={0}
                aria-label={`${p.label}: ${p.value} ${unit}, ${p.detail}`}
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                className="cursor-default outline-none"
              />
            </g>
          );
        })}
        <line x1={pad.l} x2={W - pad.r} y1={pad.t + plotH} y2={pad.t + plotH} stroke="#cdb99a" strokeWidth={1} />
      </svg>
      {active && hover !== null && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-ink-900 px-2.5 py-1.5 text-xs text-paper-50 shadow-lg"
          style={{ left: `${((pad.l + band * (hover + 0.5)) / W) * 100}%`, top: `${(Math.max(pad.t, y(active.value)) / H) * 100}%`, marginTop: -6 }}
        >
          <div>
            <b className="text-sm">{fmt(active.value)}</b> {unit}
          </div>
          <div className="text-paper-300">
            {active.label} · {active.detail}
          </div>
        </div>
      )}
    </div>
  );
}

/** Ranked horizontal bars, one hue, the value at each bar's tip. */
function RankedBars({ rows, empty }: { rows: { label: string; value: number }[]; empty: string }) {
  if (rows.length === 0) return <p className="text-sm text-ink-500">{empty}</p>;
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="mt-2 space-y-1.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,9rem)_1fr] items-center gap-3 text-sm" title={`${r.label}: ${r.value}`}>
          <span className="truncate text-ink-700">{r.label}</span>
          <span className="flex items-center gap-2">
            <span className="h-2.5 rounded-r-[4px]" style={{ width: `${Math.max(1, (r.value / max) * 88)}%`, background: SERIES }} />
            <span className="text-xs tabular-nums text-ink-600">{fmt(r.value)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
