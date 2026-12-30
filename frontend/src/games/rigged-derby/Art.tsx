import { HorseToken } from "./Horse";

export default function RiggedDerbyArt() {
  const lanes = [
    [3, 62],
    [5, 78],
    [1, 48],
    [8, 70],
  ];
  return (
    <div className="flex h-full w-full flex-col justify-center gap-1.5 px-6">
      {lanes.map(([h, x], i) => (
        <div key={h} className="relative h-7 rounded-full bg-[linear-gradient(90deg,#3f6b45,#2e5133)] shadow-inner">
          <div className="absolute inset-y-0 right-3 w-1 bg-[repeating-linear-gradient(0deg,#fff_0_3px,#1d1a18_3px_6px)]" />
          <div className="absolute top-0.5 animate-bob" style={{ left: `${x}%`, animationDelay: `${i * -0.8}s` }}>
            <HorseToken h={h} />
          </div>
        </div>
      ))}
    </div>
  );
}
