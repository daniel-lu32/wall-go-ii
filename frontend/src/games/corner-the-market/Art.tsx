import { GoodCard } from "./Goods";

export default function CornerTheMarketArt() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="relative h-28 w-56">
        {["coal", "oil", "diamonds", "bomb", "rice"].map((g, i) => (
          <div key={g} className="absolute top-2" style={{ left: 10 + i * 38, transform: `rotate(${(i - 2) * 9}deg) translateY(${Math.abs(i - 2) * 6}px)` }}>
            <div className={g === "bomb" ? "animate-bob" : ""}>
              <GoodCard name={g} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
