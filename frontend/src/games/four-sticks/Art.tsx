import { SEAT_COLOURS, SPOTS, Stick } from "./Board";

export default function FourSticksArt() {
  const lines = [
    ["o0", "o5"], ["o5", "o10"], ["o10", "o15"], ["o15", "o0"], ["o5", "o15"], ["o10", "o0"],
  ];
  return (
    <div className="flex h-full w-full items-center justify-center gap-5">
      <svg viewBox="-1 -1 12 12" className="h-32 w-32">
        {lines.map(([a, b], i) => (
          <line key={i} x1={SPOTS[a][0]} y1={SPOTS[a][1]} x2={SPOTS[b][0]} y2={SPOTS[b][1]} stroke="#e5c67e" strokeOpacity=".5" strokeWidth=".18" />
        ))}
        {Object.entries(SPOTS).map(([k, [x, y]]) => (
          <circle key={k} cx={x} cy={y} r={k === "c" || k === "o0" || k === "o5" || k === "o10" || k === "o15" ? 0.75 : 0.45} fill="#3b1d19" stroke="#e5c67e" strokeWidth=".12" />
        ))}
        <circle cx={SPOTS.a2[0]} cy={SPOTS.a2[1]} r=".55" fill={SEAT_COLOURS[0].fill} stroke={SEAT_COLOURS[0].stroke} strokeWidth=".12" className="animate-pulse" />
        <circle cx={SPOTS.o13[0]} cy={SPOTS.o13[1]} r=".55" fill={SEAT_COLOURS[1].fill} stroke={SEAT_COLOURS[1].stroke} strokeWidth=".12" />
      </svg>
      <div className="flex gap-1.5">
        {[true, false, false, true].map((m, i) => (
          <div key={i} className="animate-bob" style={{ animationDelay: `${i * -0.7}s` }}>
            <Stick marked={m} />
          </div>
        ))}
      </div>
    </div>
  );
}
