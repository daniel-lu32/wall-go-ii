import { ThrowIcon } from "../hot-hand/Hands";

export default function HandPickedArt() {
  return (
    <div className="flex h-full w-full items-center justify-center gap-3">
      {["rock", "paper", "scissors"].map((t, i) => (
        <span key={t} className={`grid size-14 place-items-center rounded-full bg-paper-50 shadow-lg ring-2 ring-gold-300/60 ${i === 1 ? "-translate-y-2" : ""}`}>
          <ThrowIcon t={t} size={36} />
        </span>
      ))}
      <span className="grid size-14 place-items-center rounded-full bg-oxblood-900 font-display text-2xl font-bold text-gold-200 shadow-lg ring-2 ring-gold-300/60">?</span>
    </div>
  );
}
