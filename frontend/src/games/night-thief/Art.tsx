export default function NightThiefArt() {
  return (
    <svg viewBox="0 0 320 160" className="h-full w-full" aria-hidden>
      <circle cx="262" cy="36" r="18" fill="#f3e3b5" opacity=".9" />
      <circle cx="270" cy="30" r="16" fill="#3d130f" />
      {[
        { x: 40, w: 46, h: 40 },
        { x: 96, w: 40, h: 52 },
        { x: 190, w: 44, h: 44 },
        { x: 244, w: 40, h: 36 },
      ].map((b, i) => (
        <g key={i}>
          <rect x={b.x} y={140 - b.h} width={b.w} height={b.h} fill="#2a0c0a" opacity=".85" />
          <path d={`M${b.x - 4} ${140 - b.h} L${b.x + b.w / 2} ${140 - b.h - 20} L${b.x + b.w + 4} ${140 - b.h} Z`} fill="#2a0c0a" opacity=".9" />
          <rect x={b.x + b.w / 2 - 6} y={140 - b.h + 12} width="12" height="12" fill="#e5c67e" opacity={i % 2 ? 0.9 : 0.35} />
        </g>
      ))}
      <g className="animate-bob">
        <circle cx="160" cy="92" r="11" fill="#140806" />
        <path d="M144 140 C144 112 176 112 176 140 Z" fill="#140806" />
        <rect x="149" y="88" width="22" height="6" rx="3" fill="#9b1b30" />
        <circle cx="154" cy="91" r="1.6" fill="#f3e3b5" />
        <circle cx="166" cy="91" r="1.6" fill="#f3e3b5" />
      </g>
      {[0, 1, 2].map((i) => (
        <circle key={i} cx={186 + i * 8} cy={132 - i * 3} r="4.5" fill="#e5c67e" stroke="#8a6524" />
      ))}
    </svg>
  );
}
