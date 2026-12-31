"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { BY_ID, META } from "@/games/catalog";
import { ARTS } from "@/games/registry";
import { fetchJSON } from "@/lib/auth";
import { createRoom, send, useGame } from "@/lib/client";
import { Avatar, Button, Modal, Panel } from "./ui";

export function GameArt({ id }: { id: string }) {
  const Art = ARTS[id];
  return (
    <div className="relative aspect-[16/9] overflow-hidden rounded-3xl bg-felt shadow-[0_30px_60px_-25px_rgb(0_0_0/.8)] frame-gold">
      {Art && <Art />}
    </div>
  );
}

/** A comfortable practice table: a duel is two players; a group game seats six where it can. */
export function practicePlayers(min: number, max: number): number {
  return max <= 2 ? 2 : Math.min(max, Math.max(min, 6));
}

/** Create a table (with options) or start straight away against the computer. */
export function GameActions({ id }: { id: string }) {
  const router = useRouter();
  const room = useGame((s) => s.room);
  const conn = useGame((s) => s.conn);
  const [open, setOpen] = useState(false);
  const [practice, setPractice] = useState(false);
  const pending = useRef<"table" | "solo" | null>(null);
  const players = useRef(2);

  useEffect(() => {
    if (!room || room.game !== id || !pending.current) return;
    if (pending.current === "solo") {
      const need = players.current - room.members.length;
      for (let i = 0; i < need; i++) send({ t: "bot.add" });
      send({ t: "start" });
    }
    pending.current = null;
    router.push(`/room?code=${room.code}`);
  }, [room, id, router]);

  return (
    <div className="mt-7 flex flex-wrap gap-3">
      <Button variant="gold" size="lg" disabled={conn !== "open"} onClick={() => setOpen(true)}>
        Open a table
      </Button>
      <Button variant="ink" size="lg" disabled={conn !== "open"} onClick={() => setPractice(true)}>
        Practice vs computer
      </Button>
      <PracticeDialog
        key={id}
        id={id}
        open={practice}
        onClose={() => setPractice(false)}
        onStart={(count, opts) => {
          players.current = count;
          pending.current = "solo";
          createRoom(id, opts, false);
          setPractice(false);
        }}
      />
      <CreateDialog
        id={id}
        open={open}
        onClose={() => setOpen(false)}
        onCreate={(opts, isPublic) => {
          pending.current = "table";
          createRoom(id, opts, isPublic);
          setOpen(false);
        }}
      />
    </div>
  );
}

function PracticeDialog({
  id,
  open,
  onClose,
  onStart,
}: {
  id: string;
  open: boolean;
  onClose: () => void;
  onStart: (players: number, opts: Record<string, unknown>) => void;
}) {
  const meta = META[id];
  const info = BY_ID[id];
  const [count, setCount] = useState(() => practicePlayers(meta.minPlayers, meta.maxPlayers));
  const [opts, setOpts] = useState<Record<string, unknown>>(() =>
    Object.fromEntries(Object.entries(meta.options).map(([k, o]) => [k, o.default])),
  );
  const fixed = meta.minPlayers === meta.maxPlayers;
  const btn = "size-9 rounded-full border border-paper-300 bg-white font-display text-lg font-bold text-ink-800 shadow-sm hover:bg-paper-100 disabled:opacity-30";
  return (
    <Modal open={open} onClose={onClose} title={`Practice ${info.name}`}>
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-4 rounded-xl border border-paper-300 bg-paper-50 p-3">
          <div>
            <span className="block text-sm font-semibold text-ink-800">Players at the table</span>
            <span className="text-xs text-ink-500">
              You and {count - 1} computer player{count === 2 ? "" : "s"}
              {fixed ? "." : `. This game seats ${meta.minPlayers} to ${meta.maxPlayers}.`}
            </span>
          </div>
          {!fixed && (
            <div className="flex shrink-0 items-center gap-2">
              <button className={btn} disabled={count <= meta.minPlayers} onClick={() => setCount(count - 1)} aria-label="Fewer players">
                −
              </button>
              <span className="w-8 text-center font-display text-2xl font-bold tabular-nums text-ink-900">{count}</span>
              <button className={btn} disabled={count >= meta.maxPlayers} onClick={() => setCount(count + 1)} aria-label="More players">
                +
              </button>
            </div>
          )}
        </div>
        <OptionsForm id={id} value={opts} onChange={setOpts} />
        <p className="text-xs text-ink-500">Practice tables are private and unrated. When only the computer players have something to do, use Skip ahead to cut a wait short.</p>
        <Button variant="garnet" size="lg" className="w-full" onClick={() => onStart(count, opts)}>
          Start practice
        </Button>
      </div>
    </Modal>
  );
}

function CreateDialog({
  id,
  open,
  onClose,
  onCreate,
}: {
  id: string;
  open: boolean;
  onClose: () => void;
  onCreate: (opts: Record<string, unknown>, isPublic: boolean) => void;
}) {
  const meta = META[id];
  const info = BY_ID[id];
  const [opts, setOpts] = useState<Record<string, unknown>>(() =>
    Object.fromEntries(Object.entries(meta.options).map(([k, o]) => [k, o.default])),
  );
  const [isPublic, setPublic] = useState(true);
  return (
    <Modal open={open} onClose={onClose} title={`New ${info.name} table`}>
      <div className="space-y-5">
        <OptionsForm id={id} value={opts} onChange={setOpts} />
        <label className="flex items-start gap-3 rounded-xl border border-paper-300 bg-paper-50 p-3">
          <input type="checkbox" checked={isPublic} onChange={(e) => setPublic(e.target.checked)} className="mt-1 accent-garnet-600" />
          <span>
            <span className="block text-sm font-semibold text-ink-800">List in the lobby</span>
            <span className="text-xs text-ink-500">Anyone browsing can join. Untick to play only with people who have the code.</span>
          </span>
        </label>
        <Button variant="garnet" size="lg" className="w-full" onClick={() => onCreate(opts, isPublic)}>
          Create table
        </Button>
      </div>
    </Modal>
  );
}

export function OptionsForm({
  id,
  value,
  onChange,
  disabled = false,
}: {
  id: string;
  value: Record<string, unknown>;
  onChange: (v: Record<string, unknown>) => void;
  disabled?: boolean;
}) {
  const meta = META[id];
  const info = BY_ID[id];
  const entries = Object.entries(meta.options);
  if (!entries.length) return null;
  return (
    <div className="space-y-4">
      {entries.map(([key, o]) => {
        const label = info.options?.[key]?.label ?? key;
        const fmt = info.options?.[key]?.format ?? ((v: unknown) => String(v));
        return (
          <div key={key}>
            <div className="mb-1.5 text-xs font-bold uppercase tracking-[0.18em] text-ink-600">{label}</div>
            <div className="flex flex-wrap gap-1.5">
              {(o.choices ?? [o.default]).map((c) => (
                <button
                  key={String(c)}
                  disabled={disabled}
                  onClick={() => onChange({ ...value, [key]: c })}
                  className={`h-8 rounded-full border px-3 text-xs font-semibold transition disabled:opacity-60 ${
                    value[key] === c ? "border-oxblood-700 bg-oxblood-800 text-gold-100" : "border-paper-400 bg-white text-ink-700 hover:border-gold-500"
                  }`}
                >
                  {fmt(c as never)}
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function OpenTables({ id }: { id: string }) {
  const all = useGame((s) => s.lobby?.rooms);
  const rooms = useMemo(() => (all ?? []).filter((r) => r.game === id), [all, id]);
  return (
    <Panel className="p-5">
      <h2 className="text-sm font-bold uppercase tracking-[0.2em] text-ink-700">Open tables</h2>
      {rooms.length === 0 ? (
        <p className="mt-2 text-sm text-ink-500">No one is waiting right now. Open a table and share the code.</p>
      ) : (
        <ul className="mt-3 divide-y divide-paper-300">
          {rooms.map((r) => (
            <li key={r.code} className="flex items-center justify-between gap-3 py-2.5">
              <div>
                <div className="font-display text-sm font-bold tracking-[0.3em] text-ink-900">{r.code}</div>
                <div className="text-xs text-ink-500">
                  {r.host ?? "Someone"}&apos;s table · {r.players}/{r.max}
                </div>
              </div>
              <Link href={`/room?code=${r.code}`} className="rounded-full bg-oxblood-800 px-3 py-1.5 font-display text-xs font-semibold tracking-wider text-gold-100 hover:bg-oxblood-700">
                Join
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

type Row = { id: string; name: string; guest: boolean; played: number; wins: number; rating: number };

export function GameBoard({ id }: { id: string }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetchJSON<{ rows: Row[] }>(`/api/leaderboard?game=${id}&limit=10`)
      .then((r) => setRows(r.rows))
      .catch(() => setFailed(true));
  }, [id]);
  return (
    <Panel className="p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase tracking-[0.2em] text-ink-700">Top players</h2>
        <Link href={`/leaderboard?game=${id}`} className="text-xs font-semibold text-garnet-600 hover:underline">
          Full board →
        </Link>
      </div>
      {failed ? (
        <p className="mt-2 text-sm text-ink-500">The leaderboard is unavailable right now.</p>
      ) : rows === null ? (
        <p className="mt-2 text-sm text-ink-500">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="mt-2 text-sm text-ink-500">No rated games yet. Games with two or more people count.</p>
      ) : (
        <ol className="mt-3 space-y-2">
          {rows.map((r, i) => (
            <li key={r.id} className="flex items-center gap-3">
              <span className="w-5 text-right font-display text-sm font-bold text-gold-600">{i + 1}</span>
              <Avatar name={r.name} size={26} />
              <Link href={`/profile?id=${r.id}`} className="min-w-0 flex-1 truncate text-sm font-semibold text-ink-800 hover:underline">
                {r.name}
              </Link>
              <span className="font-display text-sm font-bold tabular-nums text-ink-900">{r.rating}</span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
