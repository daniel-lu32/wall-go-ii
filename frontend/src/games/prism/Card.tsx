export type PCard = [string, number];

const HUE: Record<string, string> = { red: "#c0392b", green: "#2e8b57", blue: "#1f5fa8", yellow: "#d4a017", grey: "#8d8a86" };

export function PrismCard({
  card,
  size = "md",
  selected = false,
  faceUp = true,
  onClick,
  dim = false,
}: {
  card: PCard | null;
  size?: "sm" | "md" | "lg";
  selected?: boolean;
  faceUp?: boolean;
  onClick?: () => void;
  dim?: boolean;
}) {
  const dims = { sm: "h-12 w-9 text-base", md: "h-20 w-14 text-2xl", lg: "h-24 w-[4.5rem] text-3xl" }[size];
  const Comp = onClick ? "button" : "div";
  if (!card) {
    return (
      <Comp onClick={onClick} className={`${dims} inline-flex items-center justify-center rounded-lg bg-[repeating-linear-gradient(135deg,#5a1a17_0_6px,#4a1512_6px_12px)] ring-1 ring-gold-400/60 shadow`} aria-label="hidden card">
        <span className="size-3 rotate-45 bg-gold-300/70" />
      </Comp>
    );
  }
  const [colour, value] = card;
  const hue = HUE[colour] ?? "#888";
  return (
    <Comp
      onClick={onClick}
      className={`${dims} relative inline-flex flex-col items-center justify-center rounded-lg font-display font-black text-white shadow-[0_8px_14px_-8px_rgb(0_0_0/.8)] transition ${selected ? "-translate-y-2 ring-4 ring-gold-300" : "ring-1 ring-black/20"} ${
        onClick ? "hover:-translate-y-1" : ""
      } ${dim ? "opacity-50" : ""}`}
      style={{ background: `linear-gradient(160deg, ${hue}, ${hue}cc 60%, ${hue}99)` }}
      aria-label={`${colour} ${value}${faceUp ? "" : " (face down)"}`}
    >
      <span className="leading-none drop-shadow">{value}</span>
      {!faceUp && <span className="absolute bottom-1 text-[8px] font-semibold uppercase tracking-wider text-white/80">hidden</span>}
    </Comp>
  );
}

export function isPrism(hand: (PCard | null)[]): boolean {
  if (hand.some((c) => !c)) return false;
  const cs = hand as PCard[];
  return cs.every((c) => c[1] !== 0) && new Set(cs.map((c) => c[0])).size === 4 && new Set(cs.map((c) => c[1])).size === 4;
}
