export const CHIP: Record<string, string> = { red: "#c0303f", blue: "#2f62b3", green: "#2f8a4f", yellow: "#e2b322" };

export function Chip({ c, size = 24, dim }: { c: string; size?: number; dim?: boolean }) {
  return (
    <span
      className={`inline-block shrink-0 rounded-full shadow ring-1 ring-black/30 ${dim ? "opacity-30" : ""}`}
      style={{ width: size, height: size, background: `radial-gradient(circle at 35% 30%, color-mix(in srgb, ${CHIP[c]} 55%, white), ${CHIP[c]} 60%, color-mix(in srgb, ${CHIP[c]} 70%, black))` }}
      title={c}
    />
  );
}

export function Seal({ size = 26, used }: { size?: number; used?: boolean }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} className={used ? "opacity-30" : ""} aria-label="seal">
      <path d="M20 2 l4 4 5-1 2 5 5 2-1 5 4 4-4 4 1 5-5 2-2 5-5-1-4 4-4-4-5 1-2-5-5-2 1-5-4-4 4-4-1-5 5-2 2-5 5 1z" fill="#9b1c31" />
      <circle cx="20" cy="20" r="10" fill="none" stroke="#f2d9a0" strokeWidth="1.5" />
      <path d="M14 21 l4 4 8-9" fill="none" stroke="#f2d9a0" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
