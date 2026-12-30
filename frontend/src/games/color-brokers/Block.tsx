export const TINT: Record<string, string> = {
  red: "#c0303f",
  blue: "#2f62b3",
  green: "#2f8a4f",
  yellow: "#e2b322",
  white: "#f4efe4",
};

export function Block({ c, size = 26, dim, ring }: { c: string; size?: number; dim?: boolean; ring?: boolean }) {
  return (
    <span
      className={`inline-block shrink-0 rounded-md shadow ring-1 ring-black/30 ${dim ? "opacity-35" : ""} ${ring ? "outline outline-2 outline-offset-2 outline-gold-300" : ""}`}
      style={{ width: size, height: size, background: `linear-gradient(150deg, color-mix(in srgb, ${TINT[c]} 80%, white), ${TINT[c]} 55%, color-mix(in srgb, ${TINT[c]} 75%, black))` }}
      title={c}
    />
  );
}
