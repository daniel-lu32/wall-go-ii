export const FRUIT: Record<string, string> = { apples: "🍎", pears: "🍐", grapes: "🍇", peaches: "🍑", oranges: "🍊", lemons: "🍋", cherries: "🍒" };

export const dollars = (cents: number) => `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;

export function Crate({ kind, size = 40 }: { kind: string; size?: number }) {
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-xl bg-[#c99a5b] shadow-inner ring-2 ring-[#8a5a2b]" style={{ width: size, height: size, fontSize: size * 0.58 }}>
      {FRUIT[kind] ?? "🧺"}
    </span>
  );
}
