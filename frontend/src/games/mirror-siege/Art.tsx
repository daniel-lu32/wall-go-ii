import { PieceGlyph, SIDE } from "./Pieces";

export default function MirrorSiegeArt() {
  const cells = [
    { x: 0, y: 2, kind: "laser" as const, owner: 0, dir: 1 },
    { x: 3, y: 2, kind: "tri" as const, owner: 1, dir: 3 },
    { x: 3, y: 0, kind: "king" as const, owner: 1, dir: 0 },
    { x: 5, y: 1, kind: "split" as const, owner: 0, dir: 1 },
    { x: 6, y: 3, kind: "sq" as const, owner: 1, dir: 3 },
  ];
  return (
    <svg viewBox="-0.2 -0.4 7.4 4.6" className="h-full w-full" aria-hidden>
      <defs>
        <filter id="ms-art-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation=".08" />
        </filter>
      </defs>
      {Array.from({ length: 28 }, (_, i) => (
        <rect key={i} x={i % 7} y={Math.floor(i / 7)} width=".96" height=".96" rx=".08" fill={(i + Math.floor(i / 7)) % 2 ? "#3a1d1a" : "#4a2621"} />
      ))}
      <g className="animate-pulse">
        <polyline points="0.5,2.5 3.5,2.5 3.5,0.9" fill="none" stroke={SIDE[0].beam} strokeWidth=".14" filter="url(#ms-art-glow)" />
        <polyline points="0.5,2.5 3.5,2.5 3.5,0.9" fill="none" stroke="#fff6d8" strokeWidth=".04" />
      </g>
      {cells.map((c, i) => (
        <g key={i} transform={`translate(${c.x} ${c.y})`}>
          <PieceGlyph p={c} />
        </g>
      ))}
    </svg>
  );
}
