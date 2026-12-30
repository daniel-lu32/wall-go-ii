import { Face } from "./Face";

export default function LuckyDiceArt() {
  return (
    <div className="flex h-full w-full items-center justify-center gap-4">
      <span className="animate-bob rotate-[-12deg]">
        <Face v={5} size={56} />
      </span>
      <span className="animate-bob rotate-[10deg]" style={{ animationDelay: "-1s" }}>
        <Face v={11} src="odd" size={56} />
      </span>
      <span className="flex flex-col gap-1 opacity-80">
        <Face v={4} src="low" size={22} />
        <Face v={6} src="high" size={22} />
      </span>
    </div>
  );
}
