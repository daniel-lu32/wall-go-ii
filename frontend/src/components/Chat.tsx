"use client";

import { useEffect, useRef, useState } from "react";
import { chat, useGame, type ChatMessage } from "@/lib/client";

export function Chat({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  const messages = useGame((s) => s.chat);
  const room = useGame((s) => s.room);
  const me = useGame((s) => s.me);
  const [text, setText] = useState("");
  const [to, setTo] = useState("");
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  useEffect(() => {
    useGame.setState({ unread: 0 });
  }, [messages.length]);

  const people = [...(room?.members ?? []).filter((m) => !m.bot), ...(room?.watchers ?? [])].filter((m) => m.id !== me?.id);

  return (
    <div className={`flex min-h-0 flex-col ${className}`}>
      <div ref={list} className={`flex-1 space-y-1.5 overflow-y-auto pr-1 scrollbar-thin ${compact ? "max-h-56" : "min-h-40"}`} aria-live="polite">
        {messages.length === 0 && <p className="py-3 text-center text-xs italic text-ink-500">Say hello. Private whispers are allowed.</p>}
        {messages.map((m) => (
          <Line key={m.id} m={m} me={me?.id} />
        ))}
      </div>
      <form
        className="mt-2 flex gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          chat(text, to || undefined);
          setText("");
        }}
      >
        <select
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="h-9 max-w-[7.5rem] rounded-lg border border-paper-400 bg-white px-1.5 text-xs text-ink-700"
          aria-label="Send to"
        >
          <option value="">Everyone</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              Whisper {p.name}
            </option>
          ))}
        </select>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={400}
          placeholder={to ? "Private message…" : "Message the table…"}
          className="h-9 min-w-0 flex-1 rounded-lg border border-paper-400 bg-white px-3 text-sm text-ink-900 outline-none focus:border-gold-500"
          aria-label="Chat message"
        />
        <button type="submit" className="h-9 rounded-lg bg-oxblood-800 px-3 font-display text-xs font-bold tracking-wider text-gold-100 hover:bg-oxblood-700">
          Send
        </button>
      </form>
    </div>
  );
}

function Line({ m, me }: { m: ChatMessage; me?: string }) {
  if (m.system) return <div className="text-center text-[11px] italic text-ink-500">{m.text}</div>;
  const whisper = !!m.to;
  const mine = m.from === me;
  return (
    <div className={`rounded-lg px-2.5 py-1.5 text-sm leading-snug ${whisper ? "bg-garnet-500/8 ring-1 ring-garnet-500/25" : mine ? "bg-gold-100/70" : "bg-paper-200/60"}`}>
      <span className={`font-semibold ${mine ? "text-gold-700" : "text-ink-800"}`}>{mine ? "You" : m.name}</span>
      {whisper && <span className="text-[11px] font-semibold text-garnet-600"> {mine ? `→ ${m.toName}` : "→ you"} (private)</span>}
      <span className="text-ink-700">: {m.text}</span>
    </div>
  );
}
