import { ANIMAL } from "./Animals";

const TIERS = [["lion"], ["crocodile", "eagle"], ["hyena", "snake"], ["otter", "chameleon", "crow", "egret"], ["deer", "rabbit", "duck", "mouse"]];

export default function ApexArt() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1">
      {TIERS.map((row, i) => (
        <div key={i} className="flex gap-1.5">
          {row.map((a, k) => (
            <span
              key={a}
              className="inline-flex items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#fff8e6,#e2c98f_60%,#a8803a)] shadow ring-1 ring-gold-600/60 animate-bob"
              style={{ width: 30 - i * 2, height: 30 - i * 2, fontSize: 17 - i, animationDelay: `${(i * 4 + k) * -0.45}s` }}
            >
              {ANIMAL[a]}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
