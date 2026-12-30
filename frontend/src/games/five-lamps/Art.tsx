import { BidCard, Lamps } from "./Lamp";

export default function FiveLampsArt() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-4">
      <Lamps lit={4} size={30} />
      <div className="flex gap-3">
        <BidCard colour="white" className="rotate-[-6deg]" />
        <BidCard colour="black" className="rotate-[5deg] animate-bob" />
      </div>
      <Lamps lit={2} size={30} />
    </div>
  );
}
