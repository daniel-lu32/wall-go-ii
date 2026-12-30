import { Chip, Seal } from "./Bits";

export default function ParliamentArt() {
  return (
    <div className="flex h-full w-full items-center justify-center gap-4">
      <div className="relative h-28 w-24 rotate-[-4deg] rounded-md bg-paper-50 p-2 shadow-lg ring-1 ring-black/15">
        <div className="h-1.5 w-14 rounded bg-ink-300/60" />
        <div className="mt-1.5 h-1.5 w-16 rounded bg-ink-300/40" />
        <div className="mt-1.5 h-1.5 w-12 rounded bg-ink-300/40" />
        <div className="mt-1.5 h-1.5 w-16 rounded bg-ink-300/40" />
        <span className="absolute -bottom-3 -right-3 animate-bob">
          <Seal size={40} />
        </span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {["red", "blue", "green", "yellow"].map((c) => (
          <Chip key={c} c={c} size={26} />
        ))}
      </div>
    </div>
  );
}
