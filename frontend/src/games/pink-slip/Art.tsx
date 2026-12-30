import { IdBadge } from "./Office";

export default function PinkSlipArt() {
  return (
    <div className="flex h-full w-full items-center justify-center gap-3">
      <span className="rotate-[-10deg]">
        <IdBadge role="ceo" size={46} />
      </span>
      <span className="animate-bob">
        <span className="flex h-16 w-24 rotate-[4deg] items-center justify-center rounded-md bg-[#f6c9d0] font-display text-sm font-black tracking-widest text-garnet-700 shadow-lg ring-1 ring-garnet-700/30">
          YOU&apos;RE
          <br />
          FIRED
        </span>
      </span>
      <span className="rotate-[8deg]">
        <IdBadge role="whistleblower" size={40} />
      </span>
    </div>
  );
}
