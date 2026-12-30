export default function Art() {
  return (
    <svg viewBox="0 0 320 150" className="h-full w-full" aria-hidden>
      <defs>
        <linearGradient id="mcBlack" x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#3a302c" />
          <stop offset="1" stopColor="#060505" />
        </linearGradient>
        <linearGradient id="mcWhite" x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d9cfbe" />
        </linearGradient>
      </defs>
      {[
        { x: 70, c: "w", r: -12, v: "" },
        { x: 112, c: "b", r: -5, v: "?" },
        { x: 160, c: "w", r: 3, v: "7" },
        { x: 208, c: "b", r: 10, v: "?" },
      ].map((t, i) => (
        <g key={i} transform={`translate(${t.x} ${72 + Math.abs(t.r)}) rotate(${t.r})`}>
          <g className="animate-bob" style={{ animationDelay: `${i * -1.3}s` }}>
          <rect x="-20" y="-30" width="40" height="58" rx="7" fill={t.c === "b" ? "url(#mcBlack)" : "url(#mcWhite)"} stroke={t.c === "b" ? "#b98e3e" : "#8a6f62"} strokeOpacity=".6" />
          <text x="0" y="9" textAnchor="middle" fontFamily="var(--font-display)" fontWeight="700" fontSize="26" fill={t.c === "b" ? "#e5c67e" : "#26150f"}>
            {t.v}
          </text>
          </g>
        </g>
      ))}
      <text x="250" y="122" fontFamily="var(--font-display)" fontSize="12" fill="#e5c67e" opacity=".55" letterSpacing="3">
        0 – 8
      </text>
    </svg>
  );
}
