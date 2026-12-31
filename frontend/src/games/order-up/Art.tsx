import { Bowl } from "./Dish";

export default function OrderUpArt() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3">
      <div className="flex gap-3">
        <Bowl dish="noodles" size={58} />
        <span className="animate-bob">
          <Bowl dish="dumplings" size={58} />
        </span>
        <Bowl dish="curry" size={58} />
      </div>
      <div className="flex gap-1.5 text-xs font-bold">
        {["Just me · 5", "2–3 · 3", "4–6 · 2"].map((t, i) => (
          <span key={t} className={`rounded-full px-2 py-0.5 ${i === 1 ? "bg-gold-300 text-ink-950" : "bg-paper-50/80 text-ink-700"}`}>
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}
