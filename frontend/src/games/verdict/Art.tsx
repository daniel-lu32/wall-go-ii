export default function VerdictArt() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <svg viewBox="0 0 120 80" className="h-full w-full" aria-hidden>
        <g transform="translate(60 44) rotate(-28)" className="origin-center">
          <rect x="-26" y="-10" width="38" height="20" rx="4" fill="#7a4a2a" stroke="#3b2418" strokeWidth="2" />
          <rect x="-30" y="-12" width="8" height="24" rx="2" fill="#5a3420" />
          <rect x="8" y="-12" width="8" height="24" rx="2" fill="#5a3420" />
          <rect x="10" y="-3" width="42" height="6" rx="3" fill="#8a5a33" stroke="#3b2418" strokeWidth="1.5" />
        </g>
        <rect x="22" y="64" width="76" height="8" rx="3" fill="#5a3420" />
        <circle cx="24" cy="18" r="7" fill="#9b1c31" />
        <circle cx="40" cy="18" r="7" fill="#9b1c31" />
        <circle cx="56" cy="18" r="7" fill="rgba(0,0,0,.2)" stroke="#9b1c31" strokeWidth="1.5" />
        <circle cx="80" cy="18" r="7" fill="#2f7d5a" />
        <circle cx="96" cy="18" r="7" fill="rgba(0,0,0,.2)" stroke="#2f7d5a" strokeWidth="1.5" />
      </svg>
    </div>
  );
}
