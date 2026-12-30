export const COLOURS = ["#b3263a", "#2f5fa7", "#2f8a4f", "#d9a62b", "#6b3fa0", "#e07b28", "#1f8a8a", "#b84d8a", "#5b6b2f", "#8a5a2b", "#3d3d8f", "#6b6b6b"];

export function Chip({ colour, size = 26, label }: { colour: number; size?: number; label?: string | number }) {
  const c = COLOURS[colour % COLOURS.length];
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white shadow ring-1 ring-black/30"
      style={{ width: size, height: size, background: `repeating-conic-gradient(${c} 0 30deg, #ffffffcc 30deg 40deg)`, fontSize: size * 0.4 }}
    >
      <span className="absolute inset-[18%] rounded-full" style={{ background: c }} />
      {label !== undefined && <span className="relative">{label}</span>}
    </span>
  );
}
