export default function OutbreakArt() {
  return (
    <svg viewBox="0 0 320 160" className="h-full w-full" aria-hidden>
      <g className="animate-bob">
        <path d="M70 110 C88 96 108 92 128 96 L152 92 C158 92 160 100 154 102 L132 108" fill="none" stroke="#e8c9a8" strokeWidth="14" strokeLinecap="round" />
        <path d="M250 110 C232 96 212 92 192 96 L168 92 C162 92 160 100 166 102 L188 108" fill="none" stroke="#7d9a6a" strokeWidth="14" strokeLinecap="round" />
      </g>
      <circle cx="160" cy="98" r="30" fill="none" stroke="#e5c67e" strokeOpacity=".35" strokeWidth="2" strokeDasharray="4 6" />
      {[
        [42, 40, "#e8c9a8"],
        [92, 30, "#e8c9a8"],
        [228, 30, "#7d9a6a"],
        [278, 42, "#e8c9a8"],
      ].map(([x, y, c], i) => (
        <circle key={i} cx={x as number} cy={y as number} r="12" fill={c as string} opacity=".85" />
      ))}
    </svg>
  );
}
