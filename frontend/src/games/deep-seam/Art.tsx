import { Ore } from "./Ore";

export default function DeepSeamArt() {
  const row = ["gold", "copper", "silver", "bomb", "gold", "copper"];
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2">
      <div className="flex gap-1.5">
        {row.map((k, i) => (
          <Ore key={i} kind={k} size={26} />
        ))}
      </div>
      <span className="text-3xl">⛏️</span>
    </div>
  );
}
