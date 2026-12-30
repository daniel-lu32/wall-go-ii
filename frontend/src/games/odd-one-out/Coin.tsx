export function Coin({ kind, size = 44 }: { kind: "gold" | "silver" | null; size?: number }) {
  const stops = kind === "gold" ? ["#fff1c2", "#e5c67e", "#a57e35"] : kind === "silver" ? ["#ffffff", "#c9ccd3", "#7d828c"] : ["#5a3a35", "#3d2622", "#2a1715"];
  const id = `coin-${kind ?? "none"}`;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className="block" aria-label={kind ?? "hidden"}>
      <defs>
        <radialGradient id={id} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor={stops[0]} />
          <stop offset=".55" stopColor={stops[1]} />
          <stop offset="1" stopColor={stops[2]} />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="44" fill={`url(#${id})`} stroke="#000" strokeOpacity=".2" strokeWidth="2" />
      <circle cx="50" cy="50" r="33" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="2" strokeDasharray="3 4" />
      {kind === null && (
        <text x="50" y="62" textAnchor="middle" fontSize="34" fontWeight="700" fill="#e5c67e" opacity=".8">
          ?
        </text>
      )}
    </svg>
  );
}

export function Crown({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-label="King" className="inline-block">
      <path d="M12 76 L18 30 L38 52 L50 22 L62 52 L82 30 L88 76 Z" fill="#e5c67e" stroke="#8a6524" strokeWidth="5" strokeLinejoin="round" />
    </svg>
  );
}
