import { ValueCard } from "./Card";

export default function CleanHandsArt() {
  return (
    <div className="flex h-full w-full items-center justify-center gap-6">
      <div className="flex -space-x-4">
        {[1, 2, 3].map((v, i) => (
          <div key={v} className="animate-bob" style={{ transform: `rotate(${(i - 1) * 9}deg)`, animationDelay: `${i * -0.9}s` }}>
            <ValueCard v={v} size="lg" />
          </div>
        ))}
      </div>
      <span className="font-display text-3xl font-black text-gold-shine">vs</span>
      <ValueCard v={2} size="lg" />
    </div>
  );
}
