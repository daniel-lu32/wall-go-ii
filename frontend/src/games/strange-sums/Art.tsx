export default function StrangeSumsArt() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1 font-display text-gold-100">
      <div className="flex items-baseline gap-2 text-2xl font-bold">
        3 <span className="text-3xl text-gold-300 drop-shadow-[0_0_8px_rgba(229,198,126,.6)]">✦</span> 4 <span className="text-gold-200/70">=</span> 25
      </div>
      <div className="flex items-baseline gap-2 text-2xl font-bold">
        7 <span className="text-3xl text-gold-300 drop-shadow-[0_0_8px_rgba(229,198,126,.6)]">✦</span> 12 <span className="text-gold-200/70">=</span>
        <span className="rounded-lg bg-black/30 px-2 text-gold-300">?</span>
      </div>
    </div>
  );
}
