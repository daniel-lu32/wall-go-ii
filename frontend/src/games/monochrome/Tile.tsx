export type TileColour = "black" | "white";

export function tileColour(n: number): TileColour {
  return n % 2 === 0 ? "black" : "white";
}

/** A lacquered tile. `value` null means face down (colour only). */
export function Tile({
  colour,
  value = null,
  size = "md",
  selected = false,
  dim = false,
  onClick,
  label,
  className = "",
}: {
  colour: TileColour;
  value?: number | null;
  size?: "xs" | "sm" | "md" | "lg";
  selected?: boolean;
  dim?: boolean;
  onClick?: () => void;
  label?: string;
  className?: string;
}) {
  const dims = { xs: "w-5 h-7 text-[10px] rounded", sm: "w-8 h-11 text-sm rounded-md", md: "w-12 h-16 text-2xl rounded-lg", lg: "w-16 h-[5.5rem] text-4xl rounded-xl" }[size];
  const face =
    colour === "black"
      ? "bg-[linear-gradient(160deg,#3a302c_0%,#121010_55%,#050404_100%)] text-gold-200 ring-1 ring-gold-500/40"
      : "bg-[linear-gradient(160deg,#ffffff_0%,#f3ede2_55%,#d9cfbe_100%)] text-ink-900 ring-1 ring-ink-900/20";
  const Comp = onClick ? "button" : "span";
  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={onClick}
      aria-label={label ?? (value === null ? `${colour} tile` : `${colour} ${value}`)}
      className={`relative inline-flex shrink-0 items-center justify-center font-display font-bold shadow-[0_6px_12px_-6px_rgb(0_0_0/.7),inset_0_1px_0_rgb(255_255_255/.25)] transition duration-200 ${dims} ${face} ${
        selected ? "-translate-y-3 ring-2 ring-gold-300 shadow-[0_0_0_3px_rgb(229_198_126/.35),0_14px_20px_-8px_rgb(0_0_0/.8)]" : ""
      } ${dim ? "opacity-25 saturate-0" : ""} ${onClick ? "hover:-translate-y-1.5 disabled:hover:translate-y-0" : ""} ${className}`}
    >
      {value !== null ? (
        value
      ) : (
        <svg viewBox="0 0 20 20" className="size-1/2 opacity-40" aria-hidden>
          <path d="M10 2 18 10 10 18 2 10Z" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <path d="M10 6 14 10 10 14 6 10Z" fill="currentColor" opacity=".5" />
        </svg>
      )}
    </Comp>
  );
}
