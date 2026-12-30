const PIPS: Record<number, string> = { 1: "I", 2: "II", 3: "III" };

export function ValueCard({ v, size = "md", dim = false }: { v: number; size?: "sm" | "md" | "lg"; dim?: boolean }) {
  const dims = { sm: "h-10 w-7 text-base", md: "h-16 w-11 text-2xl", lg: "h-24 w-16 text-4xl" }[size];
  return (
    <span
      className={`relative inline-flex flex-col items-center justify-center rounded-lg bg-[linear-gradient(160deg,#fffdf8,#eadcc2)] font-display font-black text-oxblood-800 shadow-[0_6px_14px_-8px_rgb(0_0_0/.8)] ring-1 ring-black/15 ${dims} ${dim ? "opacity-35" : ""}`}
    >
      {v}
      <span className="absolute bottom-0.5 text-[8px] tracking-widest text-gold-700">{PIPS[v]}</span>
    </span>
  );
}
