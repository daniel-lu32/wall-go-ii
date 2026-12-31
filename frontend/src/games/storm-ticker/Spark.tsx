export const COLOUR = ["#d9962b", "#3b6fc0", "#2f8f6a", "#c03349"];

export function Spark({ values, colour, days }: { values: number[]; colour: string; days: number }) {
  const max = Math.max(10, ...values);
  const w = 120;
  const h = 36;
  const x = (i: number) => (i / Math.max(1, days)) * w;
  const y = (v: number) => h - (v / max) * (h - 4) - 2;
  const pts = values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-9 w-full" aria-hidden>
      <line x1="0" x2={w} y1={h - 2} y2={h - 2} stroke="rgba(255,255,255,.12)" />
      <polyline points={pts} fill="none" stroke={colour} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      {values.length > 0 && <circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r="2.8" fill={colour} />}
    </svg>
  );
}
