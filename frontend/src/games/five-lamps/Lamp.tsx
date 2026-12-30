export function Lamp({ lit, size = 26 }: { lit: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 30 30" width={size} height={size} aria-label={lit ? "lit lamp" : "dark lamp"}>
      {lit && <circle cx="15" cy="15" r="14" fill="#f6c453" opacity=".25" />}
      <circle cx="15" cy="15" r="9" fill={lit ? "url(#fl-lit)" : "#2a1a17"} stroke={lit ? "#fff0b8" : "#5b4033"} strokeWidth="1.5" />
      {lit && <circle cx="12" cy="12" r="2.6" fill="#fffbe6" opacity=".8" />}
      <defs>
        <radialGradient id="fl-lit">
          <stop offset="0%" stopColor="#fff3c4" />
          <stop offset="60%" stopColor="#f2b738" />
          <stop offset="100%" stopColor="#b9781a" />
        </radialGradient>
      </defs>
    </svg>
  );
}

export function Lamps({ lit, size }: { lit: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5" title={`${lit} lamp${lit === 1 ? "" : "s"} lit`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Lamp key={i} lit={i < lit} size={size} />
      ))}
    </span>
  );
}

/** A face-down bid card: only its colour shows, plus the number when it's yours. */
export function BidCard({ colour, value, size = "lg", className = "" }: { colour: "white" | "black"; value?: number | null; size?: "xs" | "lg"; className?: string }) {
  const dims = size === "lg" ? "h-24 w-[4.5rem] text-3xl rounded-2xl" : "h-7 w-5 text-[10px] rounded";
  const face = colour === "white" ? "bg-paper-50 text-ink-900 ring-paper-300" : "bg-ink-950 text-gold-100 ring-ink-700";
  return (
    <span className={`inline-flex items-center justify-center font-display font-bold shadow ring-1 ${dims} ${face} ${className}`}>
      {value ?? ""}
    </span>
  );
}
