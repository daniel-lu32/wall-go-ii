export default function KingsLedgerArt() {
  const a = [0, 1, 1, 3, 4];
  const b = [1, 2, 7, 9];
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2">
      {[a, b].map((row, r) => (
        <div key={r} className="flex gap-1 rounded-lg bg-[#efe3c6] p-1.5 shadow">
          {row.map((d, i) => (
            <span key={i} className={`flex h-8 w-6 items-center justify-center rounded border font-serif text-lg font-bold ${d >= 7 ? "border-garnet-400 text-garnet-700" : "border-ink-300 text-ink-900"} bg-paper-50`}>
              {d}
            </span>
          ))}
          <span className="h-8 w-6 rounded border border-dashed border-ink-300" />
        </div>
      ))}
      <span className="text-2xl">👑</span>
    </div>
  );
}
