import { Coin } from "./Monster";

export default function GraveyardDashArt() {
  const lanes: [string, number][] = [
    ["ghost", 70],
    ["werewolf", 45],
    ["witch", 82],
    ["pumpkin", 30],
    ["skeleton", 58],
  ];
  return (
    <div className="flex h-full w-full flex-col justify-center gap-1.5 px-6">
      {lanes.map(([m, x], i) => (
        <div key={m} className="relative h-6 rounded-full bg-black/20">
          <span className="absolute -top-0.5 right-1 text-xs">⛩️</span>
          <span className={`absolute -top-1 ${i === 2 ? "animate-bob" : ""}`} style={{ left: `${x}%` }}>
            <Coin monster={m} size={26} />
          </span>
        </div>
      ))}
    </div>
  );
}
