export default function BlindBluffArt() {
  return (
    <svg viewBox="0 0 320 160" className="h-full w-full" aria-hidden>
      <defs>
        <linearGradient id="bbCard" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fffdf8" />
          <stop offset="1" stopColor="#e6d9c3" />
        </linearGradient>
        <linearGradient id="bbChip" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c8344c" />
          <stop offset="1" stopColor="#7e1426" />
        </linearGradient>
      </defs>
      {/* two silhouettes, each with a card on the forehead */}
      {[
        { x: 92, v: "?", r: -6 },
        { x: 228, v: "9", r: 6 },
      ].map((p, i) => (
        <g key={i} transform={`translate(${p.x} 0)`}>
          <ellipse cx="0" cy="168" rx="46" ry="40" fill="#2a0c0a" opacity=".85" />
          <circle cx="0" cy="104" r="26" fill="#2a0c0a" opacity=".9" />
          <g transform={`translate(0 58) rotate(${p.r})`}>
            <g className="animate-bob" style={{ animationDelay: `${i * -2.4}s` }}>
              <rect x="-17" y="-24" width="34" height="48" rx="5" fill={p.v === "?" ? "#7e1426" : "url(#bbCard)"} stroke="#e5c67e" strokeOpacity=".8" />
              <text x="0" y="9" textAnchor="middle" fontFamily="var(--font-display)" fontWeight="800" fontSize="24" fill={p.v === "?" ? "#e5c67e" : "#9b1b30"}>
                {p.v}
              </text>
            </g>
          </g>
        </g>
      ))}
      {[0, 1, 2, 3].map((i) => (
        <ellipse key={i} cx="160" cy={138 - i * 5} rx="16" ry="5" fill="url(#bbChip)" stroke="#e5c67e" strokeOpacity=".7" />
      ))}
    </svg>
  );
}
