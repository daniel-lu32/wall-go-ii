import { Pictogram } from "../memory-belt/Symbol";

export const SYM_INDEX: Record<string, number> = { sun: 0, moon: 1, star: 2 };

export function CupIcon({ size = 56, lifted = false, glow = false }: { size?: number; lifted?: boolean; glow?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={`block transition ${lifted ? "-translate-y-3 opacity-60" : ""}`} aria-hidden>
      <defs>
        <linearGradient id="cupBody" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7e1426" />
          <stop offset=".45" stopColor="#c8344c" />
          <stop offset="1" stopColor="#5f0f1d" />
        </linearGradient>
      </defs>
      {glow && <ellipse cx="50" cy="88" rx="40" ry="8" fill="#e5c67e" opacity=".35" />}
      <path d="M30 16 H70 L82 84 H18 Z" fill="url(#cupBody)" stroke="#e5c67e" strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="14" y="82" width="72" height="8" rx="3" fill="#b98e3e" />
      <rect x="28" y="12" width="44" height="7" rx="3" fill="#b98e3e" />
    </svg>
  );
}

export function SymbolIcon({ symbol, size = 40 }: { symbol: string; size?: number }) {
  return <Pictogram s={SYM_INDEX[symbol] ?? 0} size={size} />;
}
