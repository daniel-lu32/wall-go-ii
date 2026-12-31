/** A ten-sided die face: a kite with the number, or BUST. */
export function Die({ value, hidden, size = 88 }: { value: number | null; hidden?: boolean; size?: number }) {
  const bust = value === 0;
  return (
    <svg viewBox="0 0 100 110" width={size} height={size * 1.1} aria-label={hidden ? "hidden roll" : bust ? "Bust" : `rolled ${value}`}>
      <defs>
        <linearGradient id="dieFace" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={bust ? "#7a1a2a" : "#fffaf0"} />
          <stop offset="1" stopColor={bust ? "#3d0a14" : "#e3d2ad"} />
        </linearGradient>
      </defs>
      <path d="M50 4 94 44 50 106 6 44Z" fill="url(#dieFace)" stroke="#2a1a10" strokeOpacity=".35" strokeWidth="2" />
      <path d="M6 44 50 58 94 44M50 58 50 106" fill="none" stroke="#2a1a10" strokeOpacity=".18" strokeWidth="1.5" />
      <text x="50" y={bust ? 50 : 52} textAnchor="middle" fontFamily="var(--font-display, serif)" fontWeight="700" fontSize={hidden ? 34 : bust ? 18 : 38} fill={bust ? "#f6d58b" : "#5b1622"}>
        {hidden ? "?" : bust ? "BUST" : value}
      </text>
    </svg>
  );
}
