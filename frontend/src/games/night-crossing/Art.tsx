export default function NightCrossingArt() {
  return (
    <svg viewBox="0 0 320 160" className="h-full w-full" aria-hidden>
      <defs>
        <radialGradient id="nc-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#f6d77f" stopOpacity=".55" />
          <stop offset="1" stopColor="#f6d77f" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="160" cy="86" rx="26" ry="70" fill="url(#nc-glow)" />
      <line x1="160" y1="18" x2="160" y2="150" stroke="#f1cf73" strokeWidth="3" strokeDasharray="7 6" />
      {/* the defender in a chair */}
      <g opacity=".9">
        <rect x="58" y="92" width="34" height="8" rx="3" fill="#5b3a26" />
        <rect x="86" y="66" width="7" height="34" rx="3" fill="#5b3a26" />
        <rect x="62" y="100" width="5" height="26" fill="#5b3a26" />
        <rect x="84" y="100" width="5" height="26" fill="#5b3a26" />
        <circle cx="74" cy="58" r="10" fill="#e7d6bd" />
        <rect x="64" y="70" width="20" height="24" rx="8" fill="#e7d6bd" />
      </g>
      {/* attackers creeping */}
      {[
        [212, 0],
        [252, -1.3],
      ].map(([x, d], i) => (
        <g key={i} className="animate-bob" style={{ animationDelay: `${d}s` }}>
          <circle cx={x} cy="62" r="10" fill="#b9aca3" />
          <rect x={x - 10} y="74" width="20" height="30" rx="8" fill="#b9aca3" />
          <rect x={x - 9} y="102" width="7" height="24" rx="3" fill="#b9aca3" />
          <rect x={x + 2} y="102" width="7" height="24" rx="3" fill="#b9aca3" transform={`rotate(-14 ${x + 5} 102)`} />
        </g>
      ))}
      <g className="animate-bob" style={{ animationDelay: "-2.2s" }}>
        <circle cx="138" cy="62" r="10" fill="#b9aca3" opacity=".75" />
        <rect x="128" y="74" width="20" height="30" rx="8" fill="#b9aca3" opacity=".75" />
      </g>
    </svg>
  );
}
