export type Piece = { x: number; y: number; kind: "laser" | "king" | "tri" | "sq" | "split"; owner: number; dir: number };

export const SIDE = [
  { fill: "#f4e8c9", stroke: "#8a6a2c", beam: "#ffd36b" },
  { fill: "#9b2335", stroke: "#4d0f19", beam: "#ff5a6e" },
];
const MIRROR = "#e8f1f7";

/** One piece in a unit cell at (0,0)-(1,1); the caller translates it. */
export function PieceGlyph({ p }: { p: Pick<Piece, "kind" | "owner" | "dir"> }) {
  const s = SIDE[p.owner];
  const turn = `rotate(${p.dir * 90} .5 .5)`;
  switch (p.kind) {
    case "laser":
      return (
        <g transform={turn}>
          <rect x=".14" y=".3" width=".72" height=".58" rx=".12" fill={s.fill} stroke={s.stroke} strokeWidth=".04" />
          <rect x=".4" y=".08" width=".2" height=".36" rx=".05" fill={s.stroke} />
          <circle cx=".5" cy=".1" r=".07" fill={s.beam} />
          <circle cx=".5" cy=".6" r=".11" fill="none" stroke={s.stroke} strokeWidth=".04" />
        </g>
      );
    case "king":
      return (
        <g>
          <circle cx=".5" cy=".5" r=".36" fill={s.fill} stroke={s.stroke} strokeWidth=".05" />
          <path d="M.3 .62 L.27 .38 L.4 .48 L.5 .32 L.6 .48 L.73 .38 L.7 .62 Z" fill="#d9b25a" stroke="#7a5a22" strokeWidth=".025" strokeLinejoin="round" />
        </g>
      );
    case "tri":
      return (
        <g transform={turn}>
          <polygon points=".12,.12 .12,.88 .88,.88" fill={s.fill} stroke={s.stroke} strokeWidth=".04" strokeLinejoin="round" />
          <line x1=".12" y1=".12" x2=".88" y2=".88" stroke={MIRROR} strokeWidth=".09" strokeLinecap="round" />
          <line x1=".16" y1=".1" x2=".9" y2=".84" stroke="#ffffff" strokeOpacity=".8" strokeWidth=".02" />
        </g>
      );
    case "sq":
      return (
        <g transform={turn}>
          <rect x=".16" y=".16" width=".68" height=".68" rx=".06" fill={s.fill} stroke={s.stroke} strokeWidth=".04" />
          <line x1=".12" y1=".14" x2=".88" y2=".14" stroke={MIRROR} strokeWidth=".1" strokeLinecap="round" />
        </g>
      );
    case "split":
      return (
        <g>
          <rect x=".14" y=".14" width=".72" height=".72" rx=".16" fill={s.fill} fillOpacity=".35" stroke={s.stroke} strokeWidth=".05" />
          {p.dir === 0 ? (
            <line x1=".18" y1=".82" x2=".82" y2=".18" stroke={MIRROR} strokeWidth=".08" strokeLinecap="round" strokeDasharray=".12 .05" />
          ) : (
            <line x1=".18" y1=".18" x2=".82" y2=".82" stroke={MIRROR} strokeWidth=".08" strokeLinecap="round" strokeDasharray=".12 .05" />
          )}
        </g>
      );
  }
}
