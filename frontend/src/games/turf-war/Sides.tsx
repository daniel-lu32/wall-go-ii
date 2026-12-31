export type Side = "vipers" | "wolves" | "police" | "beggars";

export const SIDES: { id: Side; label: string; icon: string; tone: string; rule: string }[] = [
  { id: "vipers", label: "Vipers", icon: "🐍", tone: "ring-jade-400/70 bg-jade-500/15", rule: "The bigger gang takes the pot" },
  { id: "wolves", label: "Wolves", icon: "🐺", tone: "ring-paper-300/60 bg-paper-100/10", rule: "The bigger gang takes the pot" },
  { id: "police", label: "Police", icon: "🚨", tone: "ring-gold-300/70 bg-gold-300/10", rule: "Win if the gangs are level" },
  { id: "beggars", label: "Beggars", icon: "🥣", tone: "ring-garnet-300/60 bg-garnet-500/15", rule: "Share the coins nobody can split" },
];

export const SIDE: Record<Side, (typeof SIDES)[number]> = Object.fromEntries(SIDES.map((s) => [s.id, s])) as Record<Side, (typeof SIDES)[number]>;
