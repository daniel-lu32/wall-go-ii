"use client";

// Shared pieces for game tables, so each game's View stays about the game.

import { useEffect, useRef, type ReactNode } from "react";
import { Avatar, Timer } from "@/components/ui";
import { play, type Sfx } from "@/lib/sound";

export type SeatInfo = { name: string; bot: boolean; id: string };

export function Felt({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`relative overflow-hidden rounded-3xl bg-felt p-4 text-paper-100 frame-gold sm:p-6 ${className}`}>{children}</div>;
}

/** The prompt under the table: what is happening and whether it's on you. */
export function Status({
  text,
  mine = false,
  deadline,
  total,
  className = "",
}: {
  text: ReactNode;
  mine?: boolean;
  deadline?: number | null;
  total?: number;
  className?: string;
}) {
  return (
    <div className={`flex items-center justify-center gap-3 ${className}`}>
      <div
        className={`rounded-full px-4 py-1.5 text-center font-display text-sm tracking-wide ${
          mine ? "bg-gold-300 text-ink-950 animate-pulse-ring" : "bg-oxblood-950/55 text-gold-100"
        }`}
      >
        {text}
      </div>
      {deadline ? <Timer deadline={deadline} total={total} size={40} /> : null}
    </div>
  );
}

/** A row of player plaques. `extra(i)` renders each player's game-specific numbers. */
export function SeatRow({
  seats,
  me,
  active = [],
  extra,
  out = [],
  className = "",
}: {
  seats: SeatInfo[];
  me: number | null;
  active?: number[];
  extra?: (i: number) => ReactNode;
  out?: number[];
  className?: string;
}) {
  return (
    <div className={`flex flex-wrap justify-center gap-2 ${className}`}>
      {seats.map((s, i) => (
        <div
          key={i}
          className={`flex min-w-[8.5rem] items-center gap-2 rounded-2xl border px-2.5 py-1.5 transition ${
            active.includes(i) ? "border-gold-300 bg-gold-300/15 shadow-[0_0_0_2px_rgb(229_198_126/.25)]" : "border-gold-500/20 bg-oxblood-950/35"
          } ${out.includes(i) ? "opacity-45" : ""}`}
        >
          <Avatar name={s.name} bot={s.bot} size={30} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-semibold text-gold-50">{i === me ? "You" : s.name}</div>
            {extra && <div className="text-[11px] text-gold-200/80">{extra(i)}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}

export function PlayingCard({
  value,
  faceDown = false,
  tone = "ivory",
  size = "md",
  selected = false,
  onClick,
  sub,
  className = "",
}: {
  value?: ReactNode;
  faceDown?: boolean;
  tone?: "ivory" | "red" | "blue" | "green" | "yellow" | "grey" | "black";
  size?: "sm" | "md" | "lg";
  selected?: boolean;
  onClick?: () => void;
  sub?: ReactNode;
  className?: string;
}) {
  const dims = { sm: "w-10 h-14 text-lg rounded-md", md: "w-14 h-20 text-2xl rounded-lg", lg: "w-20 h-28 text-4xl rounded-xl" }[size];
  const tones: Record<string, string> = {
    ivory: "text-garnet-700",
    red: "text-[#b3261e]",
    blue: "text-[#1d4e89]",
    green: "text-[#23704a]",
    yellow: "text-[#a8780b]",
    grey: "text-ink-500",
    black: "text-ink-950",
  };
  const Comp = onClick ? "button" : "div";
  if (faceDown) {
    return (
      <Comp
        onClick={onClick}
        className={`relative inline-flex shrink-0 items-center justify-center bg-[repeating-linear-gradient(45deg,#7e1426_0_6px,#6b1020_6px_12px)] ring-2 ring-gold-400/70 shadow-[0_8px_14px_-8px_rgb(0_0_0/.8)] ${dims} ${className}`}
        aria-label="face-down card"
      >
        <span className="size-1/2 rounded-full border-2 border-gold-300/70" />
      </Comp>
    );
  }
  return (
    <Comp
      onClick={onClick}
      className={`relative inline-flex shrink-0 flex-col items-center justify-center bg-[linear-gradient(165deg,#ffffff,#f3ede2_60%,#e4d8c4)] font-display font-black ring-1 ring-ink-900/15 shadow-[0_8px_14px_-8px_rgb(0_0_0/.8)] transition ${dims} ${tones[tone]} ${
        selected ? "-translate-y-2 ring-2 ring-gold-400" : ""
      } ${onClick ? "hover:-translate-y-1" : ""} ${className}`}
    >
      <span className="leading-none">{value}</span>
      {sub && <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wider opacity-70">{sub}</span>}
    </Comp>
  );
}

export function Stepper({ value, min, max, onChange, step = 1 }: { value: number; min: number; max: number; onChange: (v: number) => void; step?: number }) {
  const btn = "size-9 rounded-full border border-gold-400/50 bg-oxblood-950/50 font-display text-lg font-bold text-gold-100 hover:bg-oxblood-900 disabled:opacity-30";
  return (
    <div className="inline-flex items-center gap-2">
      <button className={btn} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))} aria-label="less">
        −
      </button>
      <span className="w-12 text-center font-display text-2xl font-bold text-gold-100 tabular-nums">{value}</span>
      <button className={btn} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))} aria-label="more">
        +
      </button>
    </div>
  );
}

/** Gold or plain action button for use on the felt. */
export function FeltButton({
  children,
  onClick,
  disabled = false,
  tone = "gold",
  className = "",
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  tone?: "gold" | "garnet" | "ghost";
  className?: string;
}) {
  const tones = {
    gold: "bg-[linear-gradient(180deg,#f8e6b0,#e0bd71_45%,#b98e3e)] text-ink-950 border-gold-600/60",
    garnet: "bg-[linear-gradient(180deg,#c8344c,#9b1b30_55%,#7e1426)] text-gold-50 border-garnet-400/40",
    ghost: "bg-oxblood-950/50 text-gold-100 border-gold-500/40 hover:bg-oxblood-900",
  };
  return (
    <button
      disabled={disabled}
      onClick={() => {
        play("click");
        onClick();
      }}
      className={`h-10 rounded-full border px-5 font-display text-sm font-bold tracking-wider shadow-[0_6px_14px_-8px_rgb(0_0_0/.8)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40 ${tones[tone]} ${className}`}
    >
      {children}
    </button>
  );
}

/** Play a sound whenever `key` changes (skips the first render). */
export function useSoundOn(key: unknown, sfx: Sfx, when = true) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (when) play(sfx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

export function Pips({ n, max, className = "" }: { n: number; max: number; className?: string }) {
  return (
    <span className={`inline-flex gap-0.5 ${className}`}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={`size-2 rounded-full ${i < n ? "bg-gold-300" : "bg-oxblood-950/60 ring-1 ring-gold-500/30"}`} />
      ))}
    </span>
  );
}

export function LastEvent({ events }: { events: { id: number; text: string }[] }) {
  const last = [...events].reverse().find((e) => e.text);
  if (!last) return null;
  return (
    <p key={last.id} className="text-center font-serif text-lg italic text-gold-100/90 animate-rise">
      {last.text}
    </p>
  );
}

export function SideList({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  return (
    <aside className={`h-fit rounded-3xl border border-paper-300 bg-ivory p-4 text-ink-800 shadow-card ${className}`}>
      <h3 className="mb-3 text-sm font-bold uppercase tracking-[0.2em] text-ink-700">{title}</h3>
      {children}
    </aside>
  );
}
