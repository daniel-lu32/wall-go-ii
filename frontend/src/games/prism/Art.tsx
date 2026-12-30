import { PrismCard, type PCard } from "./Card";

const HAND: PCard[] = [
  ["red", 9],
  ["blue", 7],
  ["yellow", 10],
  ["green", 8],
];

export default function PrismArt() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="flex -space-x-3">
        {HAND.map((c, i) => (
          <div key={i} style={{ transform: `rotate(${(i - 1.5) * 9}deg) translateY(${Math.abs(i - 1.5) * 6}px)` }}>
            <div className="animate-bob" style={{ animationDelay: `${i * -0.8}s` }}>
              <PrismCard card={c} size="md" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
