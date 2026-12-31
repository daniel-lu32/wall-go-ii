export const MINE = 0;
export const KING = 10;

export function Token({
  value,
  own,
  revealed = false,
  size = 40,
  selected = false,
  dim = false,
}: {
  value: number | null;
  own: boolean;
  revealed?: boolean;
  size?: number;
  selected?: boolean;
  dim?: boolean;
}) {
  const face = value === null ? "?" : value === KING ? "♛" : value === MINE ? "✸" : String(value);
  const tone = own
    ? "bg-[radial-gradient(circle_at_35%_30%,#fffaf0,#efe2c6_60%,#cdb99a)] text-ink-900 ring-gold-600/70"
    : "bg-[radial-gradient(circle_at_35%_30%,#d5485d,#9b1b30_60%,#5f0f1d)] text-gold-50 ring-black/40";
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full font-display font-black shadow-[0_3px_6px_-2px_rgba(0,0,0,.7)] ring-2 transition ${tone} ${selected ? "scale-110 !ring-gold-300 ring-4" : ""} ${dim ? "opacity-40" : ""}`}
      style={{ width: size, height: size, fontSize: size * (value === KING || value === MINE ? 0.5 : 0.46) }}
    >
      <span className={value === MINE ? "text-garnet-600" : ""}>{face}</span>
      {revealed && !own && value !== null && <span className="sr-only">revealed</span>}
    </span>
  );
}
