export function Square({
  label,
  value,
  state = "idle",
  order,
  onClick,
  small,
}: {
  label: string;
  value: string | null;
  state?: "idle" | "picked" | "right" | "wrong" | "shown";
  order?: number;
  onClick?: () => void;
  small?: boolean;
}) {
  const up = value !== null;
  const ring =
    state === "picked" ? "ring-4 ring-gold-300" : state === "right" ? "ring-4 ring-jade-400" : state === "wrong" ? "ring-4 ring-garnet-400" : "ring-1 ring-black/30";
  const isOp = up && !/\d/.test(value!);
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={`relative flex aspect-square items-center justify-center rounded-xl font-display font-bold shadow-[0_6px_12px_-6px_rgb(0_0_0/.7)] transition duration-300 ${ring} ${
        up ? "bg-[linear-gradient(160deg,#fffaf0,#efe3c8)] text-ink-900" : "bg-[linear-gradient(160deg,#6b1f2a,#3a0f16)] text-gold-200"
      } ${onClick ? "cursor-pointer hover:-translate-y-0.5 hover:brightness-110" : "cursor-default"} ${small ? "text-xl" : "text-3xl sm:text-4xl"}`}
      aria-label={up ? `${label}: ${value}` : `square ${label}`}
    >
      {up ? <span className={isOp ? "text-oxblood-700" : ""}>{value}</span> : <span className="opacity-80">{label}</span>}
      {up && <span className="absolute left-1.5 top-1 text-[10px] font-sans font-semibold text-ink-400">{label}</span>}
      {order !== undefined && (
        <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-gold-300 text-[11px] font-sans font-bold text-ink-950 shadow">{order + 1}</span>
      )}
    </button>
  );
}
