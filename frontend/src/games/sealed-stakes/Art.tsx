import { Tile } from "../monochrome/Tile";

export default function SealedStakesArt() {
  return (
    <div className="flex h-full w-full items-center justify-center gap-3">
      <div className="flex flex-col items-center gap-1">
        <Tile colour="black" size="md" />
        <span className="rounded-full bg-gold-300 px-2 text-xs font-bold text-ink-950">5</span>
      </div>
      <div className="flex flex-col items-center gap-1 -translate-y-2">
        <Tile colour="white" value={7} size="lg" />
        <span className="rounded-full bg-garnet-500 px-2 text-xs font-bold text-paper-50">9</span>
      </div>
      <div className="flex flex-col items-center gap-1">
        <Tile colour="black" size="md" />
        <span className="rounded-full bg-gold-300 px-2 text-xs font-bold text-ink-950">2</span>
      </div>
    </div>
  );
}
