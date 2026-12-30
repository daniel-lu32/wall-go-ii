import { ThrowIcon } from "./Hands";

export default function HotHandArt() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3">
      <div className="flex items-center gap-4">
        {["rock", "paper", "scissors"].map((t, i) => (
          <div key={t} className="rounded-2xl bg-[#fbf6ec] p-2 shadow-lg animate-bob" style={{ animationDelay: `${i * -1.4}s` }}>
            <ThrowIcon t={t} size={44} />
          </div>
        ))}
      </div>
      <div className="flex gap-1">
        {["W", "W", "W", "L", "W"].map((r, i) => (
          <span key={i} className={`flex size-6 items-center justify-center rounded-md text-xs font-bold ${r === "W" ? "bg-gold-300 text-ink-950" : "bg-garnet-700 text-gold-100"}`}>
            {r}
          </span>
        ))}
      </div>
    </div>
  );
}
