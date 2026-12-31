import { Square } from "./Square";

export default function SnapSumsArt() {
  const cells: (string | null)[] = [null, "7", null, null, "×", null, null, "3", null, null, "+", null];
  return (
    <div className="flex h-full w-full items-center justify-center gap-4 px-4">
      <div className="grid w-28 grid-cols-4 gap-1">
        {cells.map((c, i) => (
          <Square key={i} label={"ABCDEFGHIJKL"[i]} value={c} small state={c === "×" ? "right" : "idle"} />
        ))}
      </div>
      <div className="flex flex-col items-center">
        <span className="text-[10px] uppercase tracking-[0.3em] text-gold-200/80">make</span>
        <span className="font-display text-5xl font-bold text-gold-200">21</span>
      </div>
    </div>
  );
}
