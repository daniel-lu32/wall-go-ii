export const CREW_TINT = ["#d4a72c", "#9b1c31"];
export const OWNER_TINT = ["#2f5fa7", "#2f8a4f", "#b3263a", "#6b3fa0", "#e07b28", "#1f8a8a", "#b84d8a", "#5b6b2f", "#8a5a2b", "#3d3d8f"];
const COLS = 6;

export function cell(f: number, rows: number): [number, number] {
  if (f <= 0) return [50, rows * 100 + 35];
  const r = Math.floor((f - 1) / COLS);
  let c = (f - 1) % COLS;
  if (r % 2) c = COLS - 1 - c;
  return [c * 100 + 50, rows * 100 - (r * 100 + 50)];
}

type Tip = { floor: number; owner: number; value: number };

export function Tower({
  top,
  shafts,
  cars,
  tips,
  onFloor,
  me,
  pulse,
}: {
  top: number;
  shafts: number[][];
  cars: number[];
  tips: Tip[];
  onFloor?: (f: number) => void;
  me: number | null;
  pulse?: number[];
}) {
  const shaftFloors = new Set(shafts.map((s) => s[0]));
  const rows = Math.ceil(top / COLS);
  const H = rows * 100 + 60;
  const byFloor = new Map<number, Tip[]>();
  for (const t of tips) byFloor.set(t.floor, [...(byFloor.get(t.floor) ?? []), t]);
  return (
    <svg viewBox={`0 0 600 ${H}`} className="w-full select-none" aria-label="The tower">
      <defs>
        <marker id="el-up" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M0 0 L10 5 L0 10 z" fill="#e5c67e" />
        </marker>
        <marker id="el-down" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M0 0 L10 5 L0 10 z" fill="#e0526a" />
        </marker>
      </defs>
      {Array.from({ length: top }, (_, i) => i + 1).map((f) => {
        const [x, y] = cell(f, rows);
        const shaft = shaftFloors.has(f);
        const clickable = !!onFloor && !shaft && f < top;
        const r = Math.floor((f - 1) / COLS);
        return (
          <g key={f} onClick={clickable ? () => onFloor!(f) : undefined} className={clickable ? "cursor-pointer" : ""}>
            <rect
              x={x - 48}
              y={y - 48}
              width={96}
              height={96}
              rx={10}
              fill={f === top ? "#e5c67e" : shaft ? "#3a1814" : (f + r) % 2 ? "#f6ecd6" : "#efe2c4"}
              stroke={pulse?.includes(f) ? "#fff" : "#00000022"}
              strokeWidth={pulse?.includes(f) ? 4 : 1}
              className={clickable ? "transition hover:opacity-80" : ""}
            />
            <text x={x - 40} y={y - 30} fontSize="15" fontWeight="700" fill={shaft ? "#e5c67e99" : "#7a5a2299"}>
              {f}
            </text>
            {f === top && (
              <text x={x} y={y + 8} textAnchor="middle" fontSize="18" fontWeight="800" fill="#3b1d19">
                TOP
              </text>
            )}
            {(byFloor.get(f) ?? []).map((t, k) => (
              <g key={k} transform={`translate(${x - 30 + (k % 4) * 20}, ${y + 6 + Math.floor(k / 4) * 20})`}>
                <circle r={t.value === 2 ? 9 : 7} fill={OWNER_TINT[t.owner % OWNER_TINT.length]} stroke={t.owner === me ? "#fff" : "#0005"} strokeWidth={t.owner === me ? 2 : 1} />
                <text y={3.5} textAnchor="middle" fontSize="10" fontWeight="800" fill="#fff">
                  {t.value}
                </text>
              </g>
            ))}
          </g>
        );
      })}
      {shafts.map(([a, b]) => {
        const [x1, y1] = cell(a, rows);
        const [x2, y2] = cell(b, rows);
        const up = b > a;
        return (
          <line
            key={a}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={up ? "#e5c67e" : "#e0526a"}
            strokeWidth={up ? 6 : 4}
            strokeDasharray={up ? undefined : "10 7"}
            strokeLinecap="round"
            markerEnd={`url(#${up ? "el-up" : "el-down"})`}
            opacity={0.6}
          />
        );
      })}
      <rect x={2} y={H - 52} width={596} height={50} rx={10} fill="#2a1210" />
      <text x={300} y={H - 20} textAnchor="middle" fontSize="16" letterSpacing="6" fill="#e5c67e99" fontWeight="700">
        LOBBY
      </text>
      {cars.map((f, c) => {
        const [x, y] = cell(f, rows);
        const dx = f <= 0 ? c * 60 : c ? 22 : -22;
        return (
          <g key={c} style={{ transform: `translate(${x + dx}px, ${y - (f <= 0 ? 0 : 14)}px)`, transition: "transform 900ms cubic-bezier(.3,.7,.3,1)" }}>
            <rect x={-16} y={-18} width={32} height={34} rx={5} fill={CREW_TINT[c]} stroke="#000a" strokeWidth={1.5} />
            <line x1={0} y1={-14} x2={0} y2={12} stroke="#0006" strokeWidth={1.5} />
            <rect x={-12} y={-24} width={24} height={6} rx={2} fill="#3b1d19" />
          </g>
        );
      })}
    </svg>
  );
}
