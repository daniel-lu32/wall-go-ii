export const SRC_TINT: Record<string, string> = {
  standard: "#fbf6ea",
  odd: "#dcebf7",
  even: "#dff0e2",
  low: "#f1dcc3",
  high: "#f5d3d8",
};
export const SRC_LABEL: Record<string, string> = { standard: "standard", odd: "odd die", even: "even die", low: "rented (low)", high: "rented (high)" };

const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[25, 25], [50, 50], [75, 75]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[25, 25], [75, 25], [50, 50], [25, 75], [75, 75]],
  6: [[28, 22], [72, 22], [28, 50], [72, 50], [28, 78], [72, 78]],
};

export function Face({ v, src = "standard", size = 40, selected, hit }: { v: number; src?: string; size?: number; selected?: boolean; hit?: boolean | null }) {
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center rounded-lg shadow ring-1 transition ${selected ? "-translate-y-1 ring-2 ring-gold-300" : "ring-black/25"} ${hit === true ? "ring-2 ring-jade-400" : ""}`}
      style={{ width: size, height: size, background: SRC_TINT[src] ?? SRC_TINT.standard }}
    >
      {v <= 6 ? (
        <svg viewBox="0 0 100 100" className="h-full w-full" aria-label={String(v)}>
          {PIPS[v].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={10} fill={v === 1 ? "#9b1c31" : "#2a1210"} />
          ))}
        </svg>
      ) : (
        <span className="font-display font-black text-ink-900" style={{ fontSize: size * 0.48 }}>
          {v}
        </span>
      )}
    </span>
  );
}
