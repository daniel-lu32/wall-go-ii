type Entry = { digit: number; entrant: number; round: number; rise: number };

export function Ledger({ name, entries, slots, total, limit, hot }: { name: string; entries: Entry[]; slots: number; total: number; limit: number; hot?: boolean }) {
  const pct = Math.min(100, (total / limit) * 100);
  const over = total > limit;
  return (
    <div className={`rounded-2xl bg-[linear-gradient(180deg,#f6ecd6,#e9dab8)] p-3 shadow-inner ring-1 ${hot ? "ring-gold-400" : "ring-black/20"}`}>
      <div className="flex items-baseline justify-between">
        <span className="font-display text-lg font-bold text-oxblood-800">Ledger {name}</span>
        <span className={`font-display text-lg font-bold tabular-nums ${over ? "text-garnet-600" : "text-ink-800"}`}>
          {total} <span className="text-sm font-normal text-ink-500">/ {limit}</span>
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-200/60">
        <div className={`h-full rounded-full transition-all duration-700 ${over ? "bg-garnet-500" : pct > 80 ? "bg-gold-500" : "bg-jade-500"}`} style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        {Array.from({ length: slots }, (_, i) => {
          const e = entries[i];
          return (
            <div
              key={i}
              title={e ? `round ${e.round}, entrant #${e.entrant}` : "empty"}
              className={`flex h-10 w-7 flex-col items-center justify-center rounded-md border font-serif ${
                e ? (e.rise >= 4 ? "border-garnet-400 bg-garnet-500/10 text-garnet-700" : "border-ink-300 bg-paper-50 text-ink-900") : "border-dashed border-ink-300/70"
              } ${i === entries.length - 1 ? "animate-pop" : ""}`}
            >
              {e && (
                <>
                  <span className="text-lg font-bold leading-none">{e.digit}</span>
                  <span className="text-[8px] leading-none text-ink-400">
                    {e.round}·#{e.entrant}
                  </span>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
