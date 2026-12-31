import { PlayingCard } from "../kit";

export default function SeedMoneyArt() {
  return (
    <div className="flex h-full w-full items-center justify-center gap-3">
      <PlayingCard value={3} size="md" className="-rotate-6" />
      <span className="font-display text-2xl font-bold text-gold-200">+</span>
      <PlayingCard value={14} tone="green" size="md" sub={<span className="text-xs">🌱</span>} className="rotate-3" />
      <span className="font-display text-2xl font-bold text-gold-200">=</span>
      <span className="font-display text-4xl font-bold text-gold-200 drop-shadow">17</span>
    </div>
  );
}
