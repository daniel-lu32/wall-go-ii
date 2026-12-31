import { Crate } from "./Fruit";

export default function MarketDayArt() {
  return (
    <div className="flex h-full w-full items-center justify-center gap-3">
      <div className="flex flex-col items-center gap-1">
        <Crate kind="apples" size={56} />
        <span className="rounded-full bg-paper-50 px-2 text-sm font-bold text-ink-900 shadow">$5</span>
      </div>
      <div className="flex flex-col items-center gap-1 animate-bob">
        <Crate kind="apples" size={56} />
        <span className="rounded-full bg-garnet-600 px-2 text-sm font-bold text-paper-50 shadow">$4</span>
      </div>
      <div className="flex flex-col items-center gap-1">
        <Crate kind="grapes" size={56} />
        <span className="rounded-full bg-paper-50 px-2 text-sm font-bold text-ink-900 shadow">$?</span>
      </div>
    </div>
  );
}
