import { type Kind, Tile } from "./Pieces";

export default function PocketCourtArt() {
  const pieces: { r: number; c: number; kind: Kind; owner: number }[] = [
    { r: 0, c: 0, kind: "G", owner: 1 },
    { r: 0, c: 1, kind: "K", owner: 1 },
    { r: 1, c: 2, kind: "P", owner: 1 },
    { r: 2, c: 1, kind: "L", owner: 0 },
    { r: 3, c: 1, kind: "K", owner: 0 },
    { r: 3, c: 0, kind: "M", owner: 0 },
  ];
  return (
    <svg viewBox="-0.15 -0.15 3.3 4.3" className="h-full w-full" aria-hidden>
      {Array.from({ length: 12 }, (_, i) => (
        <rect key={i} x={(i % 3) + 0.02} y={Math.floor(i / 3) + 0.02} width=".96" height=".96" rx=".06" fill={Math.floor(i / 3) % 3 === 0 ? "#e2cc9f" : "#ecdcb6"} stroke="#b9985a" strokeWidth=".02" />
      ))}
      {pieces.map((p, i) => (
        <g key={i} transform={`translate(${p.c} ${p.r})`} className={i === 3 ? "animate-bob" : ""}>
          <Tile kind={p.kind} owner={p.owner} up={p.owner === 0} />
        </g>
      ))}
    </svg>
  );
}
