export const MONSTER: Record<string, { icon: string; colour: string }> = {
  ghost: { icon: "👻", colour: "#cfd6e6" },
  werewolf: { icon: "🐺", colour: "#8a7a6a" },
  witch: { icon: "🧙", colour: "#7c5ba6" },
  pumpkin: { icon: "🎃", colour: "#e07a2e" },
  skeleton: { icon: "💀", colour: "#e8e2d4" },
};

export function Coin({ monster, size = 34, dim }: { monster: string; size?: number; dim?: boolean }) {
  const m = MONSTER[monster];
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full shadow ring-2 ring-gold-400 ${dim ? "opacity-40" : ""}`}
      style={{ width: size, height: size, fontSize: size * 0.55, background: `radial-gradient(circle at 35% 30%, #fff8e0, ${m?.colour ?? "#ccc"})` }}
      title={monster}
    >
      {m?.icon}
    </span>
  );
}
