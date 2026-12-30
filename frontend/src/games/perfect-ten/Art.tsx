import { ExprTile } from "./Tile";

export default function PerfectTenArt() {
  const expr = ["2", "+", "4", "×", "2"];
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3">
      <div className="flex items-center gap-1.5">
        {expr.map((t, i) => (
          <div key={i} className="animate-bob" style={{ animationDelay: `${i * -0.6}s` }}>
            <ExprTile t={t} />
          </div>
        ))}
        <span className="mx-1 font-display text-2xl font-black text-gold-200">=</span>
        <span className="font-display text-4xl font-black text-gold-shine">10</span>
      </div>
    </div>
  );
}
