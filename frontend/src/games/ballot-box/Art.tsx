import { Chip } from "./Chip";

export default function BallotBoxArt() {
  return (
    <div className="flex h-full w-full items-center justify-center gap-6">
      <svg viewBox="0 0 120 110" className="h-28 w-28" aria-hidden>
        <rect x="14" y="40" width="92" height="62" rx="8" fill="#f4e8c9" stroke="#8a6a2c" strokeWidth="3" />
        <rect x="40" y="36" width="40" height="8" rx="3" fill="#3b1d19" />
        <g className="animate-bob">
          <rect x="46" y="6" width="28" height="36" rx="3" fill="#fffdf8" stroke="#8a6a2c" strokeWidth="2" />
          <path d="M52 22 L58 28 L68 16" fill="none" stroke="#b3263a" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <text x="60" y="80" textAnchor="middle" fontSize="13" fontWeight="800" fill="#7a5a22" letterSpacing="2">VOTE</text>
      </svg>
      <div className="flex flex-col gap-1">
        {[0, 1, 2].map((c, i) => (
          <div key={c} className="flex items-center gap-1" style={{ marginLeft: i * 10 }}>
            {Array.from({ length: 4 - i }, (_, k) => (
              <Chip key={k} colour={c} size={22} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
