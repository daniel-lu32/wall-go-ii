export default function BlindHoldemArt() {
  const cards = [
    { x: 118, v: "7", tone: "#1d4e89" },
    { x: 160, v: "8", tone: "#1d4e89" },
  ];
  return (
    <svg viewBox="0 0 320 160" className="h-full w-full" aria-hidden>
      <defs>
        <linearGradient id="bhCard" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fffdf8" />
          <stop offset="1" stopColor="#e6d9c3" />
        </linearGradient>
      </defs>
      {[
        { x: 52, v: "?", r: -8 },
        { x: 268, v: "9", r: 8 },
      ].map((p, i) => (
        <g key={i} transform={`translate(${p.x} 0)`}>
          <ellipse cx="0" cy="170" rx="40" ry="38" fill="#2a0c0a" opacity=".85" />
          <circle cx="0" cy="110" r="22" fill="#2a0c0a" opacity=".9" />
          <g transform={`translate(0 66) rotate(${p.r})`}>
            <g className="animate-bob" style={{ animationDelay: `${i * -2.1}s` }}>
              <rect x="-15" y="-21" width="30" height="42" rx="5" fill={p.v === "?" ? "#7e1426" : "url(#bhCard)"} stroke="#e5c67e" strokeOpacity=".8" />
              <text x="0" y="8" textAnchor="middle" fontFamily="var(--font-display)" fontWeight="800" fontSize="20" fill={p.v === "?" ? "#e5c67e" : "#9b1b30"}>
                {p.v}
              </text>
            </g>
          </g>
        </g>
      ))}
      {cards.map((c, i) => (
        <g key={i} transform={`translate(${c.x} 58)`}>
          <rect width="38" height="54" rx="6" fill="url(#bhCard)" stroke="#e5c67e" strokeOpacity=".9" />
          <text x="19" y="36" textAnchor="middle" fontFamily="var(--font-display)" fontWeight="800" fontSize="26" fill={c.tone}>
            {c.v}
          </text>
        </g>
      ))}
    </svg>
  );
}
