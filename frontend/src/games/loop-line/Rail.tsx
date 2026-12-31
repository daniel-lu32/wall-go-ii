export const DIRS: Record<string, [number, number]> = { N: [-1, 0], E: [0, 1], S: [1, 0], W: [0, -1] };
export const OPP: Record<string, string> = { N: "S", S: "N", E: "W", W: "E" };
const MID: Record<string, [number, number]> = { N: [0.5, 0], E: [1, 0.5], S: [0.5, 1], W: [0, 0.5] };

export const BASE = ["#e6c77a", "#c9566a"];
export const STATION = "#9aa3a8";

/** One rail tile in a unit box: the beam runs between the two sides it connects. */
export function RailTile({ sides, by, ghost, hot }: { sides: string[]; by: number; ghost?: boolean; hot?: boolean }) {
  const [a, b] = sides.map((s) => MID[s]);
  const d = `M${a[0]} ${a[1]} Q.5 .5 ${b[0]} ${b[1]}`;
  return (
    <g opacity={ghost ? 0.6 : 1}>
      <rect x=".05" y=".05" width=".9" height=".9" rx=".12" fill={by < 0 ? STATION : BASE[by]} stroke={hot ? "#fff3c4" : "rgba(0,0,0,.3)"} strokeWidth={hot ? 0.06 : 0.025} />
      <path d={d} fill="none" stroke="#2b1a14" strokeWidth=".3" strokeLinecap="butt" />
      <path d={d} fill="none" stroke="#e9e2d0" strokeWidth=".09" strokeLinecap="butt" />
    </g>
  );
}

/** A chevron pointing out of an open end, drawn in the next square. */
export function EndArrow({ d, active }: { d: string; active?: boolean }) {
  const rot = { N: -90, E: 0, S: 90, W: 180 }[d] ?? 0;
  return (
    <g transform={`rotate(${rot} .5 .5)`}>
      <path d="M.3 .3 L.55 .5 L.3 .7" fill="none" stroke={active ? "#9b1c31" : "#b08a3e"} strokeWidth=".09" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M.5 .3 L.75 .5 L.5 .7" fill="none" stroke={active ? "#9b1c31" : "#b08a3e"} strokeWidth=".09" strokeLinecap="round" strokeLinejoin="round" opacity=".55" />
    </g>
  );
}
