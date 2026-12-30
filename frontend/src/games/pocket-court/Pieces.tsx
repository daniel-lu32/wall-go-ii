export type Kind = "K" | "G" | "M" | "P" | "L";

export const NAMES: Record<Kind, string> = { K: "King", G: "General", M: "Minister", P: "Soldier", L: "Lord" };

/** Steps for the side moving up the board; the other side's are mirrored by rotating the tile. */
export const STEPS: Record<Kind, [number, number][]> = {
  K: [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]],
  G: [[-1, 0], [1, 0], [0, -1], [0, 1]],
  M: [[-1, -1], [-1, 1], [1, -1], [1, 1]],
  P: [[-1, 0]],
  L: [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0]],
};

export const SIDE = [
  { tile: "#f4e7c9", edge: "#b08a3e", ink: "#3b2418", dot: "#9b1c31" },
  { tile: "#6e1626", edge: "#d6b062", ink: "#f6dfa4", dot: "#f6dfa4" },
];

const ICON: Record<Kind, string> = {
  K: "M.31 .62 L.28 .37 L.4 .48 L.5 .31 L.6 .48 L.72 .37 L.69 .62 Z M.31 .67 H.69",
  G: "M.5 .3 L.68 .37 V.5 C.68 .6 .6 .67 .5 .71 C.4 .67 .32 .6 .32 .5 V.37 Z",
  M: "M.5 .3 L.69 .5 L.5 .7 L.31 .5 Z M.5 .41 L.59 .5 L.5 .59 L.41 .5 Z",
  P: "M.5 .29 L.6 .47 L.54 .47 L.54 .7 L.46 .7 L.46 .47 L.4 .47 Z",
  L: "M.5 .29 L.555 .44 L.71 .44 L.585 .535 L.63 .69 L.5 .595 L.37 .69 L.415 .535 L.29 .44 L.445 .44 Z",
};

/** A piece tile in a 1×1 box. `up` rotates it to face up the screen. */
export function Tile({ kind, owner, up, lift }: { kind: Kind; owner: number; up: boolean; lift?: boolean }) {
  const s = SIDE[owner];
  return (
    <g transform={up ? undefined : "rotate(180 .5 .5)"}>
      <rect x=".1" y={lift ? ".04" : ".1"} width=".8" height=".8" rx=".14" fill="#000" opacity=".25" transform="translate(.02 .04)" />
      <rect x=".1" y={lift ? ".04" : ".1"} width=".8" height=".8" rx=".14" fill={s.tile} stroke={s.edge} strokeWidth=".035" />
      <g transform={lift ? "translate(0 -.06)" : undefined}>
        <path d={ICON[kind]} fill={kind === "K" ? s.ink : "none"} stroke={s.ink} strokeWidth=".035" strokeLinejoin="round" fillOpacity={kind === "K" ? 0.9 : 0} />
        {STEPS[kind].map(([dr, dc]) => (
          <circle key={`${dr}${dc}`} cx={0.5 + dc * 0.31} cy={0.5 + dr * 0.31} r=".035" fill={s.dot} />
        ))}
      </g>
    </g>
  );
}
