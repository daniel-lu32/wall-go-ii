/** A two-faced card: the front is big, the back peeks out behind it. */
export function TwoFaceCard({ front, back, side, size = "lg" }: { front: number | null; back: number | null; side?: string | null; size?: "sm" | "lg" }) {
  const big = size === "lg";
  const lit = (face: "front" | "back") => side === face || side === "both";
  return (
    <div className={`relative ${big ? "h-32 w-28" : "h-14 w-12"}`}>
      <div
        className={`absolute right-0 top-0 flex items-start justify-end rounded-xl bg-[linear-gradient(160deg,#2f2a4a,#14122a)] font-display font-bold text-[#c9c2ff] shadow-lg ring-1 ring-black/40 ${big ? "h-28 w-20 p-1.5 text-2xl" : "h-12 w-9 p-0.5 text-xs"} ${lit("back") ? "ring-2 ring-gold-300" : ""}`}
      >
        {back ?? "?"}
      </div>
      <div
        className={`absolute bottom-0 left-0 flex items-center justify-center rounded-xl bg-[linear-gradient(160deg,#fffaf0,#eadcbc)] font-display font-bold text-oxblood-800 shadow-[0_10px_18px_-8px_rgb(0_0_0/.8)] ring-1 ring-black/20 ${big ? "h-28 w-20 text-5xl" : "h-12 w-9 text-lg"} ${lit("front") ? "ring-2 ring-gold-300" : ""}`}
      >
        {front ?? "?"}
      </div>
    </div>
  );
}
