import { Block } from "./Block";

export default function ColorBrokersArt() {
  return (
    <div className="flex h-full w-full items-center justify-center gap-5">
      <div className="flex gap-1.5">
        {["red", "green", "yellow"].map((c, i) => (
          <span key={c} className="animate-bob" style={{ animationDelay: `${i * -0.5}s` }}>
            <Block c={c} size={34} />
          </span>
        ))}
      </div>
      <span className="font-display text-3xl text-gold-300">=</span>
      <span className="rounded-full bg-gold-300 px-3 py-1 font-display text-lg font-black text-ink-950 shadow">15</span>
    </div>
  );
}
