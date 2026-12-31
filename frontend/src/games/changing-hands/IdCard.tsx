export const KIND: Record<string, { label: string; icon: string; face: string; text: string }> = {
  commoner: { label: "Commoner", icon: "⚒️", face: "linear-gradient(160deg,#f6ecd8,#dcc9a6)", text: "#4a3a28" },
  noble: { label: "Noble", icon: "👑", face: "linear-gradient(160deg,#fbe7a6,#d9a840 70%,#a8741c)", text: "#3b2606" },
  convict: { label: "Convict", icon: "⛓️", face: "linear-gradient(160deg,#4a1820,#1d0a0e)", text: "#f3c7c7" },
};

export function IdCard({ kind, size = "md" }: { kind: string | null; size?: "sm" | "md" }) {
  const k = kind ? KIND[kind] : null;
  const dims = size === "sm" ? "w-10 h-14 text-lg rounded-md" : "w-28 h-40 text-5xl rounded-2xl";
  return (
    <div
      className={`relative flex shrink-0 flex-col items-center justify-center gap-1 shadow-[0_10px_20px_-10px_rgb(0_0_0/.8)] ring-1 ring-black/30 ${dims}`}
      style={{ background: k?.face ?? "repeating-linear-gradient(45deg,#5b1d27 0 6px,#4a1620 6px 12px)", color: k?.text ?? "#e7c98a" }}
    >
      <span>{k ? k.icon : "?"}</span>
      {size === "md" && <span className="font-display text-xs font-bold uppercase tracking-[0.12em]">{k ? k.label : "Unknown"}</span>}
      {size === "md" && <span className="absolute inset-2 rounded-xl border border-current opacity-25" />}
    </div>
  );
}
