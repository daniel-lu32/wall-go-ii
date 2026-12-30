export const TEAM_COLOURS = ["#b3261e", "#1f6f54"];
export const TEAM_NAMES = ["Team A", "Team B"];

export function Bean({ team, size = 16 }: { team: number; size?: number }) {
  return (
    <svg viewBox="0 0 60 40" width={size} height={(size * 40) / 60} className="inline-block" aria-hidden>
      <path d="M8 22 C6 8 24 2 34 8 C40 12 46 6 52 12 C58 20 52 36 34 36 C20 36 9 32 8 22 Z" fill={TEAM_COLOURS[team]} stroke="#000" strokeOpacity=".25" strokeWidth="2" />
      <path d="M18 14 C24 10 30 12 32 14" stroke="#fff" strokeOpacity=".45" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function Jar({ team, fill, size = 120 }: { team: number; fill: number; size?: number }) {
  const h = 70 * Math.max(0, Math.min(1, fill));
  return (
    <svg viewBox="0 0 100 120" width={size} height={(size * 120) / 100} aria-hidden>
      <rect x="30" y="6" width="40" height="12" rx="4" fill="#b98e3e" />
      <path d="M26 20 H74 C84 26 86 36 86 48 V100 C86 110 80 114 70 114 H30 C20 114 14 110 14 100 V48 C14 36 16 26 26 20 Z" fill="#fff" fillOpacity=".14" stroke="#e5c67e" strokeOpacity=".7" strokeWidth="3" />
      <clipPath id={`jarclip${team}`}>
        <path d="M26 20 H74 C84 26 86 36 86 48 V100 C86 110 80 114 70 114 H30 C20 114 14 110 14 100 V48 C14 36 16 26 26 20 Z" />
      </clipPath>
      <rect x="10" y={114 - h} width="80" height={h} fill={TEAM_COLOURS[team]} opacity=".85" clipPath={`url(#jarclip${team})`} />
    </svg>
  );
}
