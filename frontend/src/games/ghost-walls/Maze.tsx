export const RUNNER = [
  { fill: "#d9a93a", ring: "#7a5512", name: "gold" },
  { fill: "#b3263d", ring: "#f3d18b", name: "garnet" },
];

/** The board edge between two neighbouring squares [r1, c1, r2, c2], as a line. */
export function wallLine(w: number[]) {
  const [r1, c1, r2, c2] = w;
  if (c1 === c2) {
    const y = Math.max(r1, r2);
    return { x1: c1, y1: y, x2: c1 + 1, y2: y };
  }
  const x = Math.max(c1, c2);
  return { x1: x, y1: r1, x2: x, y2: r1 + 1 };
}

export function Flag({ x, y, colour }: { x: number; y: number; colour: string }) {
  return (
    <g transform={`translate(${x} ${y})`} className="pointer-events-none">
      <line x1=".36" y1=".22" x2=".36" y2=".8" stroke="#3b2418" strokeWidth=".05" strokeLinecap="round" />
      <path d="M.38 .22 L.74 .34 L.38 .48 Z" fill={colour} stroke="#3b2418" strokeWidth=".025" />
    </g>
  );
}

export function Runner({ x, y, seat, active }: { x: number; y: number; seat: number; active?: boolean }) {
  const s = RUNNER[seat];
  return (
    <g style={{ transform: `translate(${x}px, ${y}px)`, transition: "transform 260ms ease-out" }} className="pointer-events-none">
      {active && <circle cx=".5" cy=".5" r=".42" fill="none" stroke={s.fill} strokeWidth=".05" className="animate-pulse" />}
      <circle cx=".52" cy=".56" r=".28" fill="#000" opacity=".25" />
      <circle cx=".5" cy=".5" r=".28" fill={s.fill} stroke={s.ring} strokeWidth=".05" />
      <circle cx=".42" cy=".42" r=".08" fill="#fff" opacity=".55" />
    </g>
  );
}
