import { RailTile } from "./Rail";

export default function LoopLineArt() {
  const tiles: [number, number, string[], number][] = [
    [1, 1, ["S", "E"], 0],
    [1, 2, ["W", "E"], 1],
    [1, 3, ["W", "S"], 0],
    [2, 1, ["N", "S"], 1],
    [2, 3, ["N", "S"], -1],
    [3, 1, ["N", "E"], 0],
    [3, 2, ["W", "E"], -1],
  ];
  return (
    <svg viewBox="0.6 0.6 3.8 3.8" className="h-full w-full" aria-hidden>
      {tiles.map(([r, c, s, by], i) => (
        <g key={i} transform={`translate(${c} ${r})`}>
          <RailTile sides={s} by={by} />
        </g>
      ))}
      <g transform="translate(3 3)" className="animate-pulse">
        <rect x=".05" y=".05" width=".9" height=".9" rx=".12" fill="none" stroke="#9b1c31" strokeWidth=".05" strokeDasharray=".12 .08" />
      </g>
    </svg>
  );
}
