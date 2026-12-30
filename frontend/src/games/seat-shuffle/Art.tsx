export default function SeatShuffleArt() {
  const nums = ["3", "4", "5", "X", "1", "2", "8", "6", "7"];
  return (
    <svg viewBox="0 0 200 160" className="h-full w-full" aria-hidden>
      <circle cx="100" cy="80" r="52" fill="none" stroke="#e5c67e" strokeOpacity=".35" strokeWidth="2" strokeDasharray="3 5" />
      {nums.map((n, i) => {
        const a = (-90 + (360 * i) / nums.length) * (Math.PI / 180);
        const x = 100 + 52 * Math.cos(a);
        const y = 80 + 52 * Math.sin(a);
        const hot = i < 3;
        return (
          <g key={i} className={hot ? "animate-bob" : ""} style={{ animationDelay: `${i * -0.5}s` }}>
            <circle cx={x} cy={y} r="13" fill={n === "X" ? "#3b1d19" : hot ? "#e5c67e" : "#f4e8c9"} stroke="#7a5a22" strokeWidth="1.5" />
            <text x={x} y={y + 4.5} textAnchor="middle" fontSize="13" fontWeight="800" fill={n === "X" ? "#e5c67e" : "#3b1d19"}>
              {n}
            </text>
          </g>
        );
      })}
      <path d="M150 40 A 66 66 0 0 1 166 70" fill="none" stroke="#e5c67e" strokeWidth="2.5" markerEnd="url(#ss-arrow)" />
      <defs>
        <marker id="ss-arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M0 0 L10 5 L0 10 z" fill="#e5c67e" />
        </marker>
      </defs>
    </svg>
  );
}
