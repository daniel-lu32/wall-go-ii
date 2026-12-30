export const SILKS = ["#c0392b", "#f4efe6", "#2f5fa7", "#e8c13a", "#2f8a4f", "#1d1a18", "#e07b28", "#e58fb0"];
export const SILK_TEXT = ["#fff", "#1d1a18", "#fff", "#1d1a18", "#fff", "#f4efe6", "#1d1a18", "#1d1a18"];

export function HorseBadge({ h, size = 26 }: { h: number; size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-md font-display font-black shadow ring-1 ring-black/30"
      style={{ width: size, height: size, background: SILKS[h - 1], color: SILK_TEXT[h - 1], fontSize: size * 0.55 }}
    >
      {h}
    </span>
  );
}

export function HorseToken({ h }: { h: number }) {
  return (
    <svg viewBox="0 0 40 28" width="34" height="24" aria-label={`horse ${h}`}>
      <path d="M6 20 C6 12 12 9 20 9 L28 9 L33 3 L36 6 L33 12 C34 16 32 20 28 20 Z" fill="#6b4a2f" stroke="#2b1a10" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M9 20 L8 27 M14 20 L14 27 M25 20 L26 27 M29 19 L31 26" stroke="#2b1a10" strokeWidth="2" strokeLinecap="round" />
      <rect x="14" y="7" width="10" height="9" rx="2" fill={SILKS[h - 1]} stroke="#2b1a10" strokeWidth="1" />
      <text x="19" y="14.5" textAnchor="middle" fontSize="7.5" fontWeight="800" fill={SILK_TEXT[h - 1]}>
        {h}
      </text>
    </svg>
  );
}
