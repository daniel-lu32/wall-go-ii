const LOOK: Record<string, { fill: string; label: string }> = {
  gold: { fill: "radial-gradient(circle at 35% 30%,#fff3b0,#e0a81e 55%,#8a5a07)", label: "5" },
  silver: { fill: "radial-gradient(circle at 35% 30%,#ffffff,#b9c2cc 55%,#5e6a75)", label: "3" },
  copper: { fill: "radial-gradient(circle at 35% 30%,#ffd2b0,#c46a32 55%,#6b2f10)", label: "1" },
  bomb: { fill: "radial-gradient(circle at 35% 30%,#666,#1c1c1c 60%,#000)", label: "💣" },
};

export function Ore({ kind, size = 30, fresh }: { kind: string; size?: number; fresh?: boolean }) {
  const l = LOOK[kind];
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-[38%] font-display font-bold text-ink-950/80 shadow-[0_4px_8px_-3px_rgb(0_0_0/.7)] ${fresh ? "animate-pop" : ""}`}
      style={{ width: size, height: size, background: l.fill, fontSize: size * 0.42 }}
      title={kind}
    >
      {kind === "bomb" ? <span style={{ fontSize: size * 0.5 }}>{l.label}</span> : l.label}
    </span>
  );
}
