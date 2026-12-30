export default function InTheRedArt() {
  const lots = [
    { x: 64, y: 86, v: "−21", r: -10 },
    { x: 160, y: 70, v: "−35", r: 0, big: true },
    { x: 256, y: 86, v: "−4", r: 9 },
  ];
  return (
    <svg viewBox="0 0 320 160" className="h-full w-full" aria-hidden>
      <defs>
        <linearGradient id="itrCube" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbf6ec" />
          <stop offset="1" stopColor="#d9c9ae" />
        </linearGradient>
        <linearGradient id="itrChip" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f2d58f" />
          <stop offset="1" stopColor="#a57e35" />
        </linearGradient>
      </defs>
      {lots.map((l, i) => {
        const s = l.big ? 64 : 46;
        return (
          <g key={i} transform={`translate(${l.x} ${l.y}) rotate(${l.r})`}>
            <g className="animate-bob" style={{ animationDelay: `${i * -1.9}s` }}>
              <rect x={-s / 2} y={-s / 2} width={s} height={s} rx="9" fill="url(#itrCube)" stroke="#9b1b30" strokeOpacity=".5" />
              <text x="0" y={l.big ? 9 : 6} textAnchor="middle" fontFamily="var(--font-display)" fontWeight="800" fontSize={l.big ? 24 : 16} fill="#9b1b30">
                {l.v}
              </text>
            </g>
          </g>
        );
      })}
      {[0, 1, 2].map((i) => (
        <ellipse key={i} cx={150 + i * 9} cy={136 - i * 4} rx="13" ry="4.5" fill="url(#itrChip)" stroke="#6f5223" strokeOpacity=".6" />
      ))}
    </svg>
  );
}
