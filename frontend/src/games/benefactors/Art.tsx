import { Crown, MiserMark } from "./Marks";

export default function BenefactorsArt() {
  return (
    <div className="flex h-full w-full items-center justify-center gap-6">
      <span className="animate-bob">
        <Crown size={72} />
      </span>
      <MiserMark size={56} />
    </div>
  );
}
