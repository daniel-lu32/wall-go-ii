import { Flag, RUNNER, Runner } from "./Maze";

export default function GhostWallsArt() {
  const path = [
    [6, 0],
    [5, 0],
    [5, 1],
    [4, 1],
    [4, 2],
  ];
  return (
    <svg viewBox="-0.2 -0.2 7.4 7.4" className="h-full w-full" aria-hidden>
      <rect x="0" y="0" width="7" height="7" rx=".2" fill="#efe1bf" stroke="#b9985a" strokeWidth=".06" />
      {Array.from({ length: 6 }, (_, i) => (
        <g key={i} stroke="#d8c194" strokeWidth=".025">
          <line x1={i + 1} y1="0" x2={i + 1} y2="7" />
          <line x1="0" y1={i + 1} x2="7" y2={i + 1} />
        </g>
      ))}
      <Flag x={6} y={0} colour={RUNNER[0].fill} />
      <Flag x={0} y={0} colour={RUNNER[1].fill} />
      <polyline points={path.map(([r, c]) => `${c + 0.5},${r + 0.5}`).join(" ")} fill="none" stroke={RUNNER[0].fill} strokeWidth=".1" strokeDasharray=".2 .14" strokeLinecap="round" />
      <line x1="3" y1="4" x2="3" y2="5" stroke="#c41e3a" strokeWidth=".16" strokeLinecap="round" className="animate-pulse" />
      <line x1="5" y1="2" x2="6" y2="2" stroke="#c41e3a" strokeWidth=".16" strokeLinecap="round" opacity=".35" />
      <Runner x={2} y={4} seat={0} />
      <Runner x={6} y={5} seat={1} />
    </svg>
  );
}
