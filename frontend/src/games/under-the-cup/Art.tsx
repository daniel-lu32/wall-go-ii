import { CupIcon, SymbolIcon } from "./Cup";

export default function UnderTheCupArt() {
  return (
    <div className="flex h-full w-full items-end justify-center gap-4 pb-6">
      {["sun", "moon", "star"].map((s, i) => (
        <div key={s} className="relative flex flex-col items-center">
          <div className={i === 1 ? "animate-bob" : ""}>
            <CupIcon size={i === 1 ? 74 : 58} lifted={i === 1} glow={i === 1} />
          </div>
          {i === 1 && (
            <div className="absolute bottom-1 rounded-full bg-[#fbf6ec] p-1 shadow">
              <SymbolIcon symbol={s} size={26} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
