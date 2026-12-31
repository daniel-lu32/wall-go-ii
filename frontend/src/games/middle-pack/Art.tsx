export default function MiddlePackArt() {
  const lanes = [88, 70, 56, 40, 20];
  return (
    <div className="flex h-full w-full flex-col justify-center gap-1.5 px-6">
      {lanes.map((x, i) => (
        <div key={i} className="relative h-5 rounded-full bg-black/20">
          <span className="absolute right-1 top-0 text-xs">🏁</span>
          <span
            className={`absolute top-0.5 size-4 rounded-full ring-2 ${i === 2 ? "bg-gold-300 ring-gold-100" : "bg-paper-200/70 ring-black/20"}`}
            style={{ left: `${x}%` }}
          />
        </div>
      ))}
    </div>
  );
}
