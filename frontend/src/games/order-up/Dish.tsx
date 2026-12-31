export const DISH: Record<string, string> = { noodles: "🍜", dumplings: "🥟", curry: "🍛" };

export function Bowl({ dish, size = 48 }: { dish: string; size?: number }) {
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-full bg-paper-50 shadow ring-2 ring-gold-300/70" style={{ width: size, height: size, fontSize: size * 0.56 }}>
      {DISH[dish] ?? "🍽️"}
    </span>
  );
}

export const binLabel = (b: { lo: number; hi: number }, n: number) => (b.lo === 1 && b.hi === 1 ? "Just me" : b.lo === n ? `All ${n}` : b.lo === b.hi ? `${b.lo}` : `${b.lo}–${b.hi}`);
