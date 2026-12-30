import { Coin, Crown } from "./Coin";

export default function OddOneOutArt() {
  const a = ["gold", "silver", "silver"] as const;
  const b = ["silver", "gold", "gold", "gold"] as const;
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2">
      <div className="animate-bob">
        <Crown size={34} />
      </div>
      <div className="flex items-center gap-6">
        {[a, b].map((g, k) => (
          <div key={k} className="flex gap-1 rounded-2xl border border-gold-400/40 bg-black/20 p-2">
            {g.map((c, i) => (
              <div key={i} className={i === (k === 0 ? 0 : 0) ? "rounded-full ring-2 ring-gold-200" : ""}>
                <Coin kind={c} size={30} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
