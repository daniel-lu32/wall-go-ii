"use client";

import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { serverNow } from "@/lib/client";
import { play } from "@/lib/sound";

type Variant = "gold" | "garnet" | "ghost" | "ink" | "paper";

const VARIANTS: Record<Variant, string> = {
  gold:
    "text-ink-950 bg-[linear-gradient(180deg,#f8e6b0_0%,#e0bd71_45%,#b98e3e_100%)] shadow-[inset_0_1px_0_rgb(255_255_255/.7),0_6px_16px_-8px_rgb(111_82_35/.9)] hover:brightness-105 active:brightness-95 border border-gold-600/60",
  garnet:
    "text-gold-50 bg-[linear-gradient(180deg,#c8344c_0%,#9b1b30_55%,#7e1426_100%)] shadow-[inset_0_1px_0_rgb(255_255_255/.25),0_6px_16px_-8px_rgb(95_15_29/.9)] hover:brightness-110 active:brightness-95 border border-garnet-800/60",
  ink: "text-gold-100 bg-oxblood-800 hover:bg-oxblood-700 border border-gold-500/40 shadow-[inset_0_1px_0_rgb(255_255_255/.08)]",
  paper:
    "text-ink-800 bg-paper-50 hover:bg-white border border-paper-400 shadow-[inset_0_1px_0_white,0_2px_6px_-3px_rgb(60_25_15/.3)]",
  ghost: "text-ink-700 hover:bg-ink-900/5 border border-transparent",
};

export function Button({
  variant = "paper",
  size = "md",
  className = "",
  children,
  onClick,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg" }) {
  const sizes = { sm: "h-8 px-3 text-xs", md: "h-10 px-4 text-sm", lg: "h-12 px-6 text-base" };
  return (
    <button
      {...rest}
      onClick={(e) => {
        play("click");
        onClick?.(e);
      }}
      className={`inline-flex select-none items-center justify-center gap-2 rounded-full font-display font-semibold tracking-wider transition disabled:cursor-not-allowed disabled:opacity-45 ${sizes[size]} ${VARIANTS[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Tag({ tone = "paper", children, className = "" }: { tone?: "paper" | "garnet" | "gold" | "ink" | "jade"; children: ReactNode; className?: string }) {
  const tones = {
    paper: "border-paper-400 text-ink-600 bg-paper-50/70",
    garnet: "border-garnet-500/50 text-garnet-700 bg-garnet-500/5",
    gold: "border-gold-500/60 text-gold-700 bg-gold-100/60",
    ink: "border-gold-500/30 text-gold-200 bg-oxblood-900/60",
    jade: "border-jade-500/40 text-jade-600 bg-jade-500/5",
  };
  return (
    <span
      className={`inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Panel({ children, className = "", dark = false }: { children: ReactNode; className?: string; dark?: boolean }) {
  return (
    <div
      className={`rounded-2xl ${dark ? "bg-leather frame-gold text-paper-100" : "bg-ivory border border-paper-300 shadow-card"} ${className}`}
    >
      {children}
    </div>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent ${className}`}
      aria-hidden
    />
  );
}

export function Avatar({ name, bot = false, size = 32, online = true, className = "" }: { name: string; bot?: boolean; size?: number; online?: boolean; className?: string }) {
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const hues = ["#8a2d20", "#6f5223", "#23704a", "#4a3b7a", "#1f5c7a", "#7e1426", "#5a4a2a", "#7a3e5c"];
  const bg = bot ? "#3b241b" : hues[hash % hues.length];
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full font-display font-bold text-gold-100 ring-2 ring-gold-400/60 ${online ? "" : "opacity-45 grayscale"} ${className}`}
      style={{ width: size, height: size, background: bg, fontSize: size * 0.36 }}
      title={name}
    >
      {bot ? <BotGlyph size={size * 0.55} /> : initials}
    </span>
  );
}

function BotGlyph({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-label="computer player">
      <rect x="4" y="7" width="16" height="12" rx="3" />
      <path d="M12 3v4M9 12h.01M15 12h.01M9 16h6" strokeLinecap="round" />
    </svg>
  );
}

/** Seconds left until an epoch-seconds deadline, ticking with the server clock. */
export function useCountdown(deadline: number | null | undefined): number | null {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (!deadline) {
      setLeft(null);
      return;
    }
    const tick = () => setLeft(Math.max(0, deadline * 1000 - serverNow()) / 1000);
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [deadline]);
  return left;
}

export function Timer({ deadline, total, className = "", size = 44 }: { deadline: number | null | undefined; total?: number; className?: string; size?: number }) {
  const left = useCountdown(deadline);
  const lastTick = useRef<number | null>(null);
  useEffect(() => {
    if (left === null) return;
    const s = Math.ceil(left);
    if (s <= 5 && s > 0 && s !== lastTick.current) play("tick");
    lastTick.current = s;
  }, [left]);
  if (left === null) return null;
  const frac = total ? Math.max(0, Math.min(1, left / total)) : 1;
  const r = 18;
  const c = 2 * Math.PI * r;
  const urgent = left <= 5;
  return (
    <span className={`relative inline-flex items-center justify-center ${className}`} style={{ width: size, height: size }} role="timer" aria-label={`${Math.ceil(left)} seconds left`}>
      <svg viewBox="0 0 44 44" width={size} height={size} className="-rotate-90">
        <circle cx="22" cy="22" r={r} fill="rgb(28 8 7 / .65)" stroke="rgb(229 198 126 / .25)" strokeWidth="3" />
        <circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          stroke={urgent ? "#d5485d" : "#e5c67e"}
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          style={{ transition: "stroke-dashoffset .25s linear" }}
        />
      </svg>
      <span className={`absolute font-display text-sm font-bold ${urgent ? "text-garnet-300" : "text-gold-100"}`}>{Math.ceil(left)}</span>
    </span>
  );
}

export function Modal({ open, onClose, title, children, wide = false }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={`m-auto w-[min(94vw,${wide ? "760px" : "460px"})] max-h-[90dvh] overflow-hidden rounded-2xl border border-gold-500/40 bg-ivory p-0 text-ink-900 shadow-lift backdrop:bg-oxblood-950/60 backdrop:backdrop-blur-[2px]`}
      style={{ width: `min(94vw, ${wide ? 760 : 460}px)` }}
    >
      {open && (
        <div className="flex max-h-[90dvh] flex-col">
          {title && (
            <div className="flex items-center justify-between border-b border-paper-300 bg-paper-100/60 px-5 py-3">
              <h2 className="text-lg font-bold text-ink-800">{title}</h2>
              <button onClick={onClose} className="rounded-full p-1 text-ink-500 hover:bg-ink-900/5" aria-label="Close">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" /></svg>
              </button>
            </div>
          )}
          <div className="overflow-y-auto p-5 scrollbar-thin">{children}</div>
        </div>
      )}
    </dialog>
  );
}

export function Chip({ value, className = "" }: { value: number | string; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 font-display font-bold tabular-nums ${className}`}>
      <svg width="14" height="14" viewBox="0 0 20 20" aria-hidden>
        <circle cx="10" cy="10" r="9" fill="#9b1b30" stroke="#e5c67e" strokeWidth="1.5" />
        <circle cx="10" cy="10" r="5.5" fill="none" stroke="#f2dfaa" strokeWidth="1.2" strokeDasharray="2.2 1.6" />
      </svg>
      {value}
    </span>
  );
}

export function Divider({ children }: { children?: ReactNode }) {
  return (
    <div className="flex items-center gap-3 text-gold-600">
      <span className="h-px flex-1 bg-gradient-to-r from-transparent via-gold-500/60 to-gold-500/60" />
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden><path d="M6 0 12 6 6 12 0 6Z" fill="currentColor" /></svg>
      {children && <span className="font-display text-xs font-semibold uppercase tracking-[0.25em] text-ink-600">{children}</span>}
      {children && <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden><path d="M6 0 12 6 6 12 0 6Z" fill="currentColor" /></svg>}
      <span className="h-px flex-1 bg-gradient-to-l from-transparent via-gold-500/60 to-gold-500/60" />
    </div>
  );
}
