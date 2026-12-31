"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { BY_ID, KIND_LABEL, playersLabel } from "@/games/catalog";
import { VIEWS } from "@/games/registry";
import { act, joinRoom, leaveRoom, send, toast, useGame, type RoomMeta } from "@/lib/client";
import { Chat } from "./Chat";
import { OptionsForm } from "./GamePage";
import { Avatar, Button, Panel, Spinner, Tag } from "./ui";

export function RoomScreen() {
  const params = useSearchParams();
  const code = (params.get("code") ?? "").toUpperCase();
  const room = useGame((s) => s.room);
  const conn = useGame((s) => s.conn);
  const wantRoom = useGame((s) => s.wantRoom);

  useEffect(() => {
    if (code) joinRoom(code);
  }, [code]);

  if (!code) {
    return (
      <Centered>
        <p className="font-serif text-xl italic text-ink-600">No table code given.</p>
        <Link href="/" className="mt-4 inline-block text-garnet-600 underline">
          Back to the games
        </Link>
      </Centered>
    );
  }
  if (!room || room.code !== code) {
    const gone = conn === "open" && wantRoom === null;
    return (
      <Centered>
        {gone ? (
          <>
            <p className="font-display text-2xl font-bold text-ink-800">Table {code} is closed</p>
            <p className="mt-2 text-ink-600">The code may be mistyped, or everyone has left.</p>
            <Link href="/" className="mt-5 inline-block text-garnet-600 underline">
              Find another game
            </Link>
          </>
        ) : (
          <p className="flex items-center gap-3 text-ink-600">
            <Spinner /> Finding table {code}…
          </p>
        )}
      </Centered>
    );
  }
  return <Table room={room} />;
}

function Centered({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto flex min-h-[50vh] max-w-xl flex-col items-center justify-center px-6 text-center">{children}</main>;
}

function Table({ room }: { room: RoomMeta }) {
  const info = BY_ID[room.game];
  const you = useGame((s) => s.you);
  const router = useRouter();
  const isHost = !!you && room.host === you.id;
  const seated = you?.seat !== null && you?.seat !== undefined;

  return (
    <main className="mx-auto max-w-7xl px-3 py-5 sm:px-6">
      <header className="mb-5 flex flex-wrap items-center gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Link href={`/games/${room.game}`} className="truncate font-display text-2xl font-black text-ink-900 hover:text-garnet-700 sm:text-3xl">
              {info?.name ?? room.game}
            </Link>
            {info && <Tag tone={info.kind === "death" ? "garnet" : "gold"}>{KIND_LABEL[info.kind]}</Tag>}
          </div>
          <div className="mt-0.5 text-xs text-ink-500">
            {room.status === "lobby" ? "Waiting to start" : room.status === "playing" ? `Game ${room.match} in progress` : `Game ${room.match} finished`}
            {room.watchers.length > 0 && ` · ${room.watchers.length} watching`}
            {!seated && " · you are watching"}
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <InviteButton code={room.code} />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              leaveRoom();
              router.push(`/games/${room.game}`);
            }}
          >
            Leave
          </Button>
        </div>
      </header>
      {room.status === "lobby" ? <LobbyView room={room} isHost={isHost} /> : <GameView room={room} isHost={isHost} />}
    </main>
  );
}

function InviteButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={async () => {
        const url = `${window.location.origin}/room?code=${code}`;
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          toast(url);
        }
      }}
      className="group flex items-center gap-2 rounded-full border border-gold-500/60 bg-gold-50 py-1 pl-3 pr-1 shadow-card hover:border-gold-600"
      title="Copy invite link"
    >
      <span className="font-display text-lg font-black tracking-[0.3em] text-ink-900">{code}</span>
      <span className="rounded-full bg-oxblood-800 px-2.5 py-1 font-display text-[11px] font-bold tracking-wider text-gold-100 group-hover:bg-oxblood-700">
        {copied ? "Copied!" : "Copy link"}
      </span>
    </button>
  );
}

function LobbyView({ room, isHost }: { room: RoomMeta; isHost: boolean }) {
  const you = useGame((s) => s.you);
  const info = BY_ID[room.game];
  const watching = !!you && room.watchers.some((w) => w.id === you.id);
  const canStart = room.members.length >= room.min && room.members.length <= room.max;
  const empty = Math.max(0, room.max - room.members.length);

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
      <div className="space-y-5">
        <div className="overflow-hidden rounded-3xl bg-felt p-5 frame-gold sm:p-7">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.3em] text-gold-200">
              Seats · {room.members.length}/{room.max}
            </h2>
            <span className="text-xs text-gold-100/70">Needs {playersLabel(room.game).replace("P", " players")}</span>
          </div>
          <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {room.members.map((m) => (
              <li key={m.id} className="flex items-center gap-3 rounded-2xl border border-gold-500/25 bg-oxblood-950/35 px-3 py-2.5 animate-pop">
                <Avatar name={m.name} bot={m.bot} online={m.online} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-gold-50">
                    {m.name}
                    {m.id === you?.id && <span className="text-gold-300/80"> (you)</span>}
                  </div>
                  <div className="text-[11px] text-gold-200/60">{m.id === room.host ? "♛ Host" : m.bot ? "Computer" : m.online ? "Ready" : "Away"}</div>
                </div>
                {isHost && m.id !== you?.id && (
                  <button onClick={() => send({ t: "remove", id: m.id })} className="rounded-full px-2 py-1 text-xs text-gold-200/70 hover:bg-white/10 hover:text-gold-50" aria-label={`Remove ${m.name}`}>
                    ✕
                  </button>
                )}
              </li>
            ))}
            {Array.from({ length: Math.min(empty, 12) }, (_, i) => (
              <li key={`e${i}`} className="flex items-center justify-center rounded-2xl border border-dashed border-gold-500/25 px-3 py-2.5 text-xs text-gold-200/50">
                {isHost && i === 0 ? (
                  <button onClick={() => send({ t: "bot.add" })} className="font-display font-semibold tracking-wider text-gold-200 hover:text-gold-50">
                    + Add computer player
                  </button>
                ) : (
                  "Empty seat"
                )}
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {isHost ? (
              <Button variant="gold" size="lg" disabled={!canStart} onClick={() => send({ t: "start" })}>
                {canStart ? "Start the game" : `Need ${room.min - room.members.length} more`}
              </Button>
            ) : (
              <span className="flex items-center gap-2 text-sm text-gold-100/80">
                <Spinner /> Waiting for the host to start…
              </span>
            )}
            {watching && room.members.length < room.max && (
              <Button variant="ink" onClick={() => send({ t: "sit" })}>
                Take a seat
              </Button>
            )}
            {!watching && !isHost && (
              <Button variant="ghost" className="!text-gold-200" onClick={() => send({ t: "stand" })}>
                Watch instead
              </Button>
            )}
          </div>
        </div>
        <Panel className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-[0.2em] text-ink-700">Table settings</h2>
            {!isHost && <span className="text-xs text-ink-500">Set by the host</span>}
          </div>
          <div className="mt-3">
            <OptionsForm id={room.game} value={room.opts} disabled={!isHost} onChange={(opts) => send({ t: "opts", opts })} />
          </div>
          <label className="mt-4 flex items-center gap-2 text-sm text-ink-700">
            <input type="checkbox" disabled={!isHost} checked={room.public} onChange={(e) => send({ t: "opts", public: e.target.checked })} className="accent-garnet-600" />
            Listed in the lobby
          </label>
        </Panel>
        {info && (
          <Panel className="p-5">
            <h2 className="text-sm font-bold uppercase tracking-[0.2em] text-ink-700">Rules in brief</h2>
            <p className="mt-2 font-serif text-lg leading-relaxed text-ink-700">{info.blurb}</p>
            <Link href={`/games/${room.game}`} target="_blank" className="mt-2 inline-block text-sm font-semibold text-garnet-600 hover:underline">
              Full rules ↗
            </Link>
          </Panel>
        )}
      </div>
      <Panel className="flex h-fit flex-col p-4 lg:sticky lg:top-24">
        <h2 className="mb-2 text-sm font-bold uppercase tracking-[0.2em] text-ink-700">Table talk</h2>
        <Chat />
      </Panel>
    </div>
  );
}

function GameView({ room, isHost }: { room: RoomMeta; isHost: boolean }) {
  const view = useGame((s) => s.view);
  const you = useGame((s) => s.you);
  const View = VIEWS[room.game];
  const [tab, setTab] = useState<"chat" | "log">("chat");
  const unread = useGame((s) => s.unread);

  if (!view || !View) {
    return (
      <div className="flex h-64 items-center justify-center gap-3 text-ink-500">
        <Spinner /> Loading…
      </div>
    );
  }
  if (view.error) {
    return <p className="text-garnet-700">This game hit an error on the server. Leave and start a new table.</p>;
  }
  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_330px]">
      <div className="min-w-0 space-y-5">
        {room.status === "finished" && <Results room={room} isHost={isHost} />}
        {room.status === "playing" && <SkipAhead room={room} />}
        <View view={view as never} seat={you?.seat ?? null} room={room} act={act} />
      </div>
      <aside className="space-y-5">
        <Players room={room} />
        <Panel className="flex flex-col p-4">
          <div className="mb-2 flex gap-1">
            {(["chat", "log"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-full px-3 py-1 font-display text-xs font-bold tracking-wider ${tab === t ? "bg-oxblood-800 text-gold-100" : "text-ink-600 hover:bg-ink-900/5"}`}
              >
                {t === "chat" ? "Table talk" : "Game log"}
                {t === "chat" && tab !== "chat" && unread > 0 && <span className="ml-1 rounded-full bg-garnet-600 px-1.5 text-[10px] text-white">{unread}</span>}
              </button>
            ))}
          </div>
          {tab === "chat" ? <Chat compact /> : <Log events={view.events} />}
        </Panel>
      </aside>
    </div>
  );
}

/** Cut short a timed wait (talk time, a reveal pause) once every seated human agrees. */
function SkipAhead({ room }: { room: RoomMeta }) {
  const you = useGame((s) => s.you);
  const deadline = useGame((s) => s.view?.deadline ?? null);
  const ok = !!room.hurry?.ok && you?.seat !== null && you?.seat !== undefined;
  const [shown, setShown] = useState(false);
  useEffect(() => {
    setShown(false);
    if (!ok) return;
    // Bots answer within about two seconds; only offer a skip for waits that outlast them.
    const t = setTimeout(() => setShown(true), 2300);
    return () => clearTimeout(t);
  }, [ok, deadline]);
  if (!ok || !shown || !you) return null;
  const asked = room.hurry!.ids.includes(you.id);
  const humans = room.members.filter((m) => !m.bot && m.online && !m.autopilot).length;
  return (
    <div className="flex items-center justify-end gap-3 animate-rise">
      {asked ? (
        <span className="text-xs text-ink-500">
          Waiting for {humans - room.hurry!.ids.length} more player{humans - room.hurry!.ids.length === 1 ? "" : "s"} to skip…
        </span>
      ) : (
        <>
          <span className="text-xs text-ink-500">{humans > 1 ? "Everyone must agree." : "Nobody needs this time."}</span>
          <Button variant="ink" size="sm" onClick={() => send({ t: "hurry" })}>
            Skip ahead ⏭
          </Button>
        </>
      )}
    </div>
  );
}

function Log({ events }: { events: { id: number; text: string }[] }) {
  const shown = useMemo(() => [...events].reverse().filter((e) => e.text), [events]);
  return (
    <ol className="max-h-72 space-y-1.5 overflow-y-auto pr-1 text-sm scrollbar-thin">
      {shown.length === 0 && <li className="text-xs italic text-ink-500">Nothing yet.</li>}
      {shown.map((e) => (
        <li key={e.id} className="border-l-2 border-gold-400/60 pl-2 text-ink-700">
          {e.text}
        </li>
      ))}
    </ol>
  );
}

function Players({ room }: { room: RoomMeta }) {
  const you = useGame((s) => s.you);
  return (
    <Panel className="p-4">
      <h2 className="mb-2 text-sm font-bold uppercase tracking-[0.2em] text-ink-700">At the table</h2>
      <ul className="space-y-1.5">
        {room.members.map((m) => (
          <li key={m.id} className="flex items-center gap-2.5 text-sm">
            <Avatar name={m.name} bot={m.bot} online={m.online} size={26} />
            <span className="min-w-0 flex-1 truncate font-semibold text-ink-800">
              {m.name}
              {m.id === you?.id && <span className="font-normal text-ink-500"> (you)</span>}
            </span>
            {m.autopilot ? (
              <span className="text-[10px] font-semibold uppercase tracking-wider text-gold-700">autopilot</span>
            ) : !m.online ? (
              <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-500">away</span>
            ) : m.id === room.host ? (
              <span className="text-xs text-gold-600" title="Host">♛</span>
            ) : null}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Results({ room, isHost }: { room: RoomMeta; isHost: boolean }) {
  const you = useGame((s) => s.you);
  const view = useGame((s) => s.view);
  const results = [...(room.results ?? [])].sort((a, b) => a.rank - b.rank || a.seat - b.seat);
  const mine = results.find((r) => r.seat === you?.seat);
  const title = !mine ? "Final standings" : mine.won ? "Victory" : results.every((r) => !r.won) ? "A draw" : "Defeat";
  const medal = ["🥇", "🥈", "🥉"];
  return (
    <div className="overflow-hidden rounded-3xl border border-gold-500/60 bg-ivory shadow-lift animate-rise">
      <div className="bg-leather px-6 py-5 text-center">
        <div className={`font-display text-4xl font-black tracking-widest ${mine && !mine.won ? "text-paper-200" : "text-gold-shine"}`}>{title}</div>
      </div>
      <div className="p-5">
        <ol className="divide-y divide-paper-300">
          {results.map((r) => {
            const s = view?.seats[r.seat];
            const member = s ? room.members.find((m) => m.id === s.id) : undefined;
            const delta = s && room.rating[s.id];
            return (
              <li key={r.seat} className={`flex items-center gap-3 py-2.5 ${r.seat === you?.seat ? "font-semibold" : ""}`}>
                <span className="w-8 text-center text-lg">{medal[r.rank - 1] ?? <span className="font-display text-sm text-ink-500">{r.rank}</span>}</span>
                <Avatar name={s?.name ?? "?"} bot={s?.bot} size={28} online={member?.online ?? true} />
                <span className="min-w-0 flex-1 truncate text-ink-800">
                  {s?.name}
                  {r.label && <span className="ml-2 text-xs font-normal text-ink-500">{r.label}</span>}
                </span>
                <span className="font-display text-lg font-bold tabular-nums text-ink-900">{Number.isInteger(r.score) ? r.score : r.score.toFixed(1)}</span>
                {delta && (
                  <span className={`w-16 text-right text-xs font-bold tabular-nums ${delta.after >= delta.before ? "text-jade-600" : "text-garnet-600"}`}>
                    {delta.after >= delta.before ? "+" : ""}
                    {delta.after - delta.before}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {isHost ? (
            <>
              <Button variant="gold" onClick={() => send({ t: "start" })}>
                Play again
              </Button>
              <Button variant="paper" onClick={() => send({ t: "rematch" })}>
                Change seats or settings
              </Button>
            </>
          ) : (
            <span className="text-sm text-ink-500">The host can start another game.</span>
          )}
        </div>
        {Object.keys(room.rating).length === 0 && results.length > 0 && (
          <p className="mt-3 text-center text-xs text-ink-500">Practice game: ratings only change when two or more people play.</p>
        )}
      </div>
    </div>
  );
}
