import { Pictogram } from "./Symbol";

export default function MemoryBeltArt() {
  const belt = [3, 9, 0, 12, 6];
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3">
      <div className="grid grid-cols-4 gap-1.5 rotate-[-3deg]">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className={`flex size-9 items-center justify-center rounded-md ${i === 5 ? "bg-[#fbf6ec]" : "bg-oxblood-800 ring-1 ring-gold-400/50"}`}>
            {i === 5 ? <Pictogram s={12} size={26} /> : <span className="font-display text-xs font-bold text-gold-300">{"ABCDEFGH"[i]}</span>}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-1 rounded-lg bg-black/30 px-2 py-1">
        <span className="size-4 rounded-full bg-gold-300 ring-2 ring-gold-100 animate-bob" />
        {belt.map((s, i) => (
          <div key={i} className="rounded bg-[#fbf6ec] p-0.5">
            <Pictogram s={s} size={20} />
          </div>
        ))}
      </div>
    </div>
  );
}
