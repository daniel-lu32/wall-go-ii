export const SPOTS: Record<string, [number, number]> = (() => {
  const s: Record<string, [number, number]> = {};
  const outer: [number, number][] = [
    [10, 10], [10, 8], [10, 6], [10, 4], [10, 2], [10, 0], [8, 0], [6, 0], [4, 0], [2, 0],
    [0, 0], [0, 2], [0, 4], [0, 6], [0, 8], [0, 10], [2, 10], [4, 10], [6, 10], [8, 10],
  ];
  outer.forEach((p, i) => (s[`o${i}`] = p));
  s.a1 = [8.33, 1.67];
  s.a2 = [6.67, 3.33];
  s.c = [5, 5];
  s.a3 = [3.33, 6.67];
  s.a4 = [1.67, 8.33];
  s.b1 = [1.67, 1.67];
  s.b2 = [3.33, 3.33];
  s.b3 = [6.67, 6.67];
  s.b4 = [8.33, 8.33];
  return s;
})();

export const BIG = new Set(["o0", "o5", "o10", "o15", "c"]);

export const SEAT_COLOURS = [
  { fill: "#e5c67e", stroke: "#7a5a22" },
  { fill: "#b3263a", stroke: "#4d0f19" },
  { fill: "#f6efdc", stroke: "#a8803a" },
  { fill: "#e7a0aa", stroke: "#7a1f2c" },
];

export function spotName(s: string | null): string {
  if (s === null) return "the start";
  if (s === "home") return "home";
  if (s === "c") return "the centre";
  if (s === "o5") return "the first corner";
  if (s === "o10") return "the second corner";
  if (s === "o15") return "the third corner";
  if (s.startsWith("o")) return `square ${s.slice(1)}`;
  return "the diagonal";
}

export function Stick({ marked, size = 1 }: { marked: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 20 80" width={14 * size} height={56 * size} aria-label={marked ? "marked stick" : "blank stick"}>
      <rect x="2" y="2" width="16" height="76" rx="8" fill={marked ? "#6b3b1f" : "#e9d3a6"} stroke="#4a2a14" strokeWidth="2" />
      {marked && (
        <g stroke="#f3d27a" strokeWidth="2.6" strokeLinecap="round">
          <path d="M6 18 L14 28 M14 18 L6 28" />
          <path d="M6 36 L14 46 M14 36 L6 46" />
          <path d="M6 54 L14 64 M14 54 L6 64" />
        </g>
      )}
    </svg>
  );
}
