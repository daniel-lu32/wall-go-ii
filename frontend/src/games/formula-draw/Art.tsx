import { BackCard, FaceCard } from "./Cards";

export default function FormulaDrawArt() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3">
      <div className="flex items-end gap-1.5">
        {["9", "×", "8", "+", "10"].map((t, i) => (
          <span key={i} className="animate-bob" style={{ animationDelay: `${i * -0.4}s` }}>
            <FaceCard t={t} size="sm" />
          </span>
        ))}
      </div>
      <div className="flex gap-1">
        {[3, 3, 0, 2, 3, 0].map((d, i) => (
          <BackCard key={i} deck={d} flip={i % 2} size="xs" />
        ))}
      </div>
    </div>
  );
}
