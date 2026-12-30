const SIGNS = new Set(["+", "−", "×", "÷"]);

export function ExprTile({ t, size = "md" }: { t: string; size?: "sm" | "md" | "lg" }) {
  const sign = SIGNS.has(t);
  const dims = { sm: "h-7 min-w-7 text-sm", md: "h-10 min-w-10 text-xl", lg: "h-14 min-w-14 text-3xl" }[size];
  return (
    <span
      className={`inline-flex items-center justify-center rounded-lg px-1.5 font-display font-black shadow-[0_6px_12px_-6px_rgb(0_0_0/.7)] ${dims} ${
        t === "?" ? "bg-ink-800 text-gold-300 ring-1 ring-gold-400/60" : sign ? "bg-oxblood-700 text-gold-200 ring-1 ring-gold-400/50" : "bg-[linear-gradient(160deg,#fffdf8,#e7dac3)] text-ink-900 ring-1 ring-black/10"
      }`}
    >
      {t}
    </span>
  );
}

export function Cube({ n, onClick, disabled = false, spent = false }: { n: number; onClick?: () => void; disabled?: boolean; spent?: boolean }) {
  const Comp = onClick ? "button" : "span";
  return (
    <Comp
      onClick={onClick}
      disabled={onClick ? disabled : undefined}
      className={`inline-flex size-10 items-center justify-center rounded-md font-display text-lg font-black transition ${
        spent ? "bg-black/20 text-gold-200/25 line-through" : "bg-[linear-gradient(145deg,#e5c67e,#a57e35)] text-ink-950 shadow ring-1 ring-gold-700/50"
      } ${onClick && !disabled ? "hover:-translate-y-1 hover:ring-2 hover:ring-gold-100" : ""} ${onClick && disabled ? "opacity-35" : ""}`}
    >
      {n}
    </Comp>
  );
}
