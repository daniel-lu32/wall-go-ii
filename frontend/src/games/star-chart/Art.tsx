import { StarShape } from "./Stars";

export default function StarChartArt() {
  const stars: [string, number, number, number][] = [
    ["red", 18, 22, 4],
    ["red", 30, 14, 3.4],
    ["red", 40, 26, 3.8],
    ["yellow", 62, 12, 3.6],
    ["blue", 78, 24, 4.2],
    ["white", 54, 32, 3],
    ["black", 88, 10, 3.2],
  ];
  return (
    <svg viewBox="0 0 100 42" className="h-full w-full" aria-hidden>
      <defs>
        <radialGradient id="sc-art-sky" cx="50%" cy="40%" r="75%">
          <stop offset="0%" stopColor="#3a1f3a" />
          <stop offset="100%" stopColor="#140a12" />
        </radialGradient>
      </defs>
      <rect width="100" height="42" rx="4" fill="url(#sc-art-sky)" />
      {Array.from({ length: 30 }, (_, i) => (
        <circle key={i} cx={(i * 37) % 100} cy={(i * 23) % 42} r=".35" fill="#f6dfa4" opacity={0.25 + ((i * 7) % 5) / 10} />
      ))}
      <polyline points="18,22 30,14 40,26" fill="none" stroke="#f6dfa4" strokeWidth=".4" strokeDasharray="1 1" opacity=".7" />
      {stars.map(([c, x, y, r], i) => (
        <g key={i} className={i === 6 ? "animate-pulse" : ""}>
          <StarShape colour={c} x={x} y={y} r={r} glow />
        </g>
      ))}
    </svg>
  );
}
