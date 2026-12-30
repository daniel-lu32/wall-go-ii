export const DECK_TINT = ["#6b231c", "#9a5b27", "#7f8b97", "#b8862a"];
const SIGNS = ["+", "−", "×", "÷"];

export function FaceCard({ t, size = "md", dim, mark }: { t: string; size?: "xs" | "sm" | "md"; dim?: boolean; mark?: "up" | "down" | null }) {
  const sign = SIGNS.includes(t);
  const box = size === "md" ? "h-16 w-11 text-2xl" : size === "sm" ? "h-12 w-8 text-lg" : "h-9 w-6 text-sm";
  return (
    <span className={`relative inline-flex shrink-0 items-center justify-center rounded-md bg-paper-50 font-display font-black shadow ring-1 ring-black/20 ${box} ${dim ? "opacity-35" : ""} ${sign ? "text-garnet-700" : "text-ink-900"}`}>
      {t}
      {mark && <span className={`absolute -right-1.5 -top-1.5 rounded-full px-1 text-[9px] leading-4 text-paper-50 ${mark === "up" ? "bg-ink-800" : "bg-garnet-700"}`}>{mark === "up" ? "▲" : "▼"}</span>}
    </span>
  );
}

export function BackCard({ deck, flip, size = "md" }: { deck: number; flip: number; size?: "xs" | "sm" | "md" }) {
  const box = size === "md" ? "h-16 w-11" : size === "sm" ? "h-12 w-8" : "h-9 w-6";
  const tint = DECK_TINT[deck] ?? DECK_TINT[0];
  return (
    <span className={`relative inline-block shrink-0 overflow-hidden rounded-md shadow ring-1 ring-black/30 ${box}`} style={{ background: `repeating-linear-gradient(45deg, ${tint}, ${tint} 4px, color-mix(in srgb, ${tint} 75%, white) 4px, color-mix(in srgb, ${tint} 75%, white) 6px)` }}>
      <svg viewBox="0 0 20 30" className={`absolute inset-0 h-full w-full ${flip ? "rotate-180" : ""}`} aria-hidden>
        <rect x="2" y="2" width="16" height="26" rx="2" fill="none" stroke="#fff8" strokeWidth="1" />
        <circle cx="6.5" cy="7" r="3" fill="#fffd" />
        <path d="M10 22 L14 26 L6 26 Z" fill="#fff6" />
      </svg>
    </span>
  );
}
