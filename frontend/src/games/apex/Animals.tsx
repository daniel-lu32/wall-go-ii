export const ANIMAL: Record<string, string> = {
  lion: "🦁",
  crocodile: "🐊",
  eagle: "🦅",
  hyena: "🐺",
  snake: "🐍",
  crow: "🐦‍⬛",
  otter: "🦦",
  chameleon: "🦎",
  egret: "🦢",
  deer: "🦌",
  rabbit: "🐇",
  duck: "🦆",
  mouse: "🐁",
};

export const HABITAT: Record<string, { name: string; icon: string; bg: string }> = {
  plains: { name: "Plains", icon: "🌾", bg: "linear-gradient(160deg,#b89148,#7a5a22)" },
  river: { name: "River", icon: "🌊", bg: "linear-gradient(160deg,#3d7194,#1f455e)" },
  sky: { name: "Sky", icon: "☁️", bg: "linear-gradient(160deg,#86a9c2,#4f7088)" },
  forest: { name: "Forest", icon: "🌲", bg: "linear-gradient(160deg,#477a4d,#22422a)" },
};

export function Medallion({ role, size = 48, dim = false }: { role: string; size?: number; dim?: boolean }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#fff8e6,#e2c98f_60%,#a8803a)] shadow-[0_6px_14px_-6px_rgb(0_0_0/.7)] ring-2 ring-gold-500/60 ${dim ? "opacity-40 grayscale" : ""}`}
      style={{ width: size, height: size, fontSize: size * 0.55 }}
      aria-label={role}
    >
      <span className="leading-none">{ANIMAL[role] ?? "?"}</span>
    </span>
  );
}
