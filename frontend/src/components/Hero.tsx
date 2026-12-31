"use client";

import { useState } from "react";
import { useGame } from "@/lib/client";
import { Seal } from "./Logo";
import { JoinDialog } from "./Nav";
import { Button } from "./ui";

export function Hero({ count }: { count: number }) {
  const lobby = useGame((s) => s.lobby);
  const conn = useGame((s) => s.conn);
  const [join, setJoin] = useState(false);
  const open = lobby?.rooms.length ?? 0;
  return (
    <section className="relative isolate overflow-hidden bg-leather">
      <Sunburst />
      <Floaters />
      <div className="relative mx-auto flex max-w-5xl flex-col items-center px-6 pb-14 pt-10 text-center sm:pt-14">
        <Seal size={76} className="drop-shadow-[0_10px_24px_rgb(0_0_0/.55)]" />
        <p className="mt-6 font-display text-[11px] font-semibold uppercase tracking-[0.55em] text-gold-300/80">
          A salon of mind games
        </p>
        <h1 className="mt-3 font-display text-[clamp(2.75rem,9vw,6.25rem)] font-black leading-[0.95] tracking-[0.06em] text-gold-shine drop-shadow-[0_6px_14px_rgb(0_0_0/.45)]">
          GENIUS
          <br />
          <span className="text-[0.62em] tracking-[0.32em]">GAMES</span>
        </h1>
        <p className="mt-5 max-w-2xl font-serif text-xl italic leading-relaxed text-paper-200/90 sm:text-2xl">
          Bluff, bargain, deduce and betray. {count === 1 ? "A game" : `${count} games`} of wits for two to thirteen players, free in your browser.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button variant="gold" size="lg" onClick={() => document.getElementById("games")?.scrollIntoView({ behavior: "smooth" })}>
            Choose a game
          </Button>
          <Button variant="ink" size="lg" onClick={() => setJoin(true)}>
            Join with a code
          </Button>
        </div>
        <p className="mt-6 flex items-center gap-2 text-sm text-gold-200/70">
          <span className={`size-2 rounded-full ${conn === "open" ? "bg-jade-400 shadow-[0_0_8px_#4fbf7f]" : "bg-ink-500"}`} />
          {conn === "open"
            ? `${lobby?.online ?? 1} online · ${open} open table${open === 1 ? "" : "s"}`
            : "Connecting to the game server…"}
        </p>
      </div>
      <div className="h-px bg-gradient-to-r from-transparent via-gold-400/70 to-transparent" />
      <JoinDialog open={join} onClose={() => setJoin(false)} />
    </section>
  );
}

function Sunburst() {
  return (
    <svg className="pointer-events-none absolute left-1/2 top-[-140px] -z-10 h-[900px] w-[900px] -translate-x-1/2 opacity-[0.16]" viewBox="-450 -450 900 900" aria-hidden>
      {Array.from({ length: 48 }, (_, i) => (
        <line key={i} x1="0" y1="0" x2="0" y2="-450" stroke="#e5c67e" strokeWidth={i % 2 ? 0.6 : 1.4} transform={`rotate(${i * 7.5})`} />
      ))}
      {[120, 200, 300, 420].map((r) => (
        <circle key={r} r={r} fill="none" stroke="#e5c67e" strokeWidth="0.8" />
      ))}
    </svg>
  );
}

function Floaters() {
  const items = [
    { x: "8%", y: "22%", r: -14, d: 0, el: <CardGlyph label="7" /> },
    { x: "84%", y: "18%", r: 12, d: -2, el: <DieGlyph /> },
    { x: "13%", y: "70%", r: 8, d: -4, el: <ChipGlyph /> },
    { x: "80%", y: "66%", r: -8, d: -6, el: <CardGlyph label="?" /> },
    { x: "92%", y: "42%", r: 18, d: -3, el: <ChipGlyph small /> },
    { x: "3%", y: "46%", r: -20, d: -5, el: <DieGlyph small /> },
  ];
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 hidden md:block" aria-hidden>
      {items.map((it, i) => (
        <div
          key={i}
          className="absolute animate-float opacity-70"
          style={{ left: it.x, top: it.y, ["--r" as string]: `${it.r}deg`, animationDelay: `${it.d}s` }}
        >
          {it.el}
        </div>
      ))}
    </div>
  );
}

function CardGlyph({ label }: { label: string }) {
  return (
    <svg width="64" height="88" viewBox="0 0 64 88">
      <rect x="2" y="2" width="60" height="84" rx="8" fill="#f6efe3" stroke="#b98e3e" strokeWidth="2" />
      <rect x="7" y="7" width="50" height="74" rx="5" fill="none" stroke="#b98e3e" strokeOpacity=".5" />
      <text x="32" y="56" textAnchor="middle" fontFamily="var(--font-display)" fontWeight="800" fontSize="34" fill="#7e1426">
        {label}
      </text>
    </svg>
  );
}

function DieGlyph({ small = false }: { small?: boolean }) {
  const s = small ? 40 : 56;
  return (
    <svg width={s} height={s} viewBox="0 0 56 56">
      <rect x="3" y="3" width="50" height="50" rx="11" fill="#fbf0d2" stroke="#957030" strokeWidth="2" />
      {[
        [17, 17],
        [39, 17],
        [28, 28],
        [17, 39],
        [39, 39],
      ].map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="4.5" fill="#7e1426" />
      ))}
    </svg>
  );
}

function ChipGlyph({ small = false }: { small?: boolean }) {
  const s = small ? 36 : 54;
  return (
    <svg width={s} height={s} viewBox="0 0 54 54">
      <circle cx="27" cy="27" r="25" fill="#9b1b30" stroke="#e5c67e" strokeWidth="2.5" />
      <circle cx="27" cy="27" r="16" fill="none" stroke="#f2dfaa" strokeWidth="2.5" strokeDasharray="6 4" />
      <circle cx="27" cy="27" r="9" fill="#7e1426" stroke="#e5c67e" strokeWidth="1.5" />
    </svg>
  );
}
