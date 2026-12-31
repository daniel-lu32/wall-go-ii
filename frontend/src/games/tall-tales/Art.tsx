import { Die } from "./Die";

export default function TallTalesArt() {
  return (
    <div className="flex h-full w-full items-center justify-center gap-4">
      <Die value={0} size={64} />
      <span className="rounded-2xl bg-paper-50 px-3 py-1 font-display text-lg font-bold text-oxblood-800 shadow">&ldquo;It&apos;s a 5!&rdquo;</span>
    </div>
  );
}
