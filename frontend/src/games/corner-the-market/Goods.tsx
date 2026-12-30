export const GOODS: Record<string, { icon: string; tint: string; label: string }> = {
  coal: { icon: "🪨", tint: "#4a4a4a", label: "Coal" },
  steel: { icon: "🔩", tint: "#7d8a96", label: "Steel" },
  timber: { icon: "🪵", tint: "#8a5a2b", label: "Timber" },
  oil: { icon: "🛢️", tint: "#2b2b3d", label: "Oil" },
  rice: { icon: "🌾", tint: "#c9a94f", label: "Rice" },
  gold: { icon: "🪙", tint: "#d4a72c", label: "Gold" },
  diamonds: { icon: "💎", tint: "#5fa8c9", label: "Diamonds" },
  water: { icon: "💧", tint: "#3b82c4", label: "Water" },
  silk: { icon: "🧵", tint: "#b84d8a", label: "Silk" },
  salt: { icon: "🧂", tint: "#a89f8c", label: "Salt" },
  bomb: { icon: "💣", tint: "#b3263a", label: "Bomb" },
};

export function GoodCard({ name, count, of, size = "md", dim }: { name: string; count?: number; of?: number; size?: "sm" | "md"; dim?: boolean }) {
  const g = GOODS[name] ?? GOODS.coal;
  const big = size === "md";
  return (
    <div className={`relative ${dim ? "opacity-40" : ""}`}>
      {big && (count ?? 0) > 1 && (
        <>
          <div className="absolute inset-0 translate-x-1.5 -translate-y-1 rounded-lg bg-paper-200 shadow ring-1 ring-black/15" />
          <div className="absolute inset-0 translate-x-0.5 -translate-y-0.5 rounded-lg bg-paper-100 shadow ring-1 ring-black/15" />
        </>
      )}
      <div
        className={`relative flex flex-col items-center justify-center rounded-lg bg-paper-50 shadow-md ring-1 ring-black/20 ${big ? "h-20 w-14" : "h-10 w-8"}`}
        style={{ boxShadow: `inset 0 -6px 0 ${g.tint}` }}
      >
        <span className={big ? "text-2xl" : "text-base"}>{g.icon}</span>
        {big && <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wider text-ink-600">{g.label}</span>}
      </div>
      {count !== undefined && (
        <span className={`absolute -right-2 -top-2 rounded-full bg-ink-900 font-bold text-gold-200 ring-1 ring-gold-300/60 ${big ? "px-1.5 text-xs" : "px-1 text-[10px]"}`}>
          {count}
          {of !== undefined && <span className="text-gold-200/60">/{of}</span>}
        </span>
      )}
    </div>
  );
}

export function Coins({ n, className = "" }: { n: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      <span className="inline-block size-3.5 rounded-full bg-[radial-gradient(circle_at_35%_35%,#fbe7a1,#c9962c)] ring-1 ring-black/25" />
      {n}
    </span>
  );
}
