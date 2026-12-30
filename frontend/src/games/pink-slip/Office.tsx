export const BADGE: Record<string, string> = {
  ceo: "🎩",
  head_sales: "📈",
  cfo: "💼",
  manager: "🧗",
  auditor: "🔍",
  assistant: "📋",
  union: "✊",
  mole: "🕶️",
  deputy: "🤝",
  clerk: "🗂️",
  researcher: "🔬",
  temp: "⏳",
  whistleblower: "📣",
};

export const DEPT: Record<string, { name: string; icon: string; bg: string }> = {
  sales: { name: "Sales", icon: "📞", bg: "linear-gradient(160deg,#b8862a,#7a5418)" },
  accounts: { name: "Accounts", icon: "🧾", bg: "linear-gradient(160deg,#3f7a5a,#1f4430)" },
  research: { name: "Research", icon: "🧪", bg: "linear-gradient(160deg,#4a6a96,#243a5c)" },
};

export function IdBadge({ role, size = 48, dim = false }: { role: string; size?: number; dim?: boolean }) {
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center rounded-xl bg-[linear-gradient(170deg,#fffaf0,#e9dcc0)] shadow-[0_6px_14px_-6px_rgb(0_0_0/.7)] ring-2 ring-gold-500/60 ${dim ? "opacity-40 grayscale" : ""}`}
      style={{ width: size, height: size * 1.15, fontSize: size * 0.5 }}
      aria-label={role}
    >
      <span className="absolute top-[7%] h-[6%] w-[28%] rounded-full bg-ink-900/40" />
      <span className="mt-[12%] leading-none">{BADGE[role] ?? "?"}</span>
    </span>
  );
}
