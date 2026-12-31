import { SIDES } from "./Sides";

export default function TurfWarArt() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="relative grid grid-cols-2 gap-2.5">
        {SIDES.map((s) => (
          <span key={s.id} className={`grid size-12 place-items-center rounded-2xl text-2xl ring-1 ${s.tone}`}>
            {s.icon}
          </span>
        ))}
        <span className="absolute left-1/2 top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#f8e6b0,#d2aa5a_55%,#957030)] font-display text-sm font-black text-ink-950 shadow-lg ring-2 ring-black/30">
          4
        </span>
      </div>
    </div>
  );
}
