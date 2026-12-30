export default function ExpressLiftArt() {
  return (
    <svg viewBox="0 0 200 160" className="h-full w-full" aria-hidden>
      <rect x="60" y="10" width="80" height="145" rx="6" fill="#efe2c4" stroke="#7a5a22" strokeWidth="2" />
      {[0, 1, 2, 3, 4].map((i) => (
        <line key={i} x1="60" x2="140" y1={38 + i * 26} y2={38 + i * 26} stroke="#7a5a2266" />
      ))}
      <line x1="78" y1="130" x2="78" y2="45" stroke="#e5c67e" strokeWidth="5" strokeLinecap="round" />
      <path d="M71 52 L78 40 L85 52" fill="none" stroke="#e5c67e" strokeWidth="4" strokeLinecap="round" />
      <line x1="122" y1="40" x2="122" y2="110" stroke="#e0526a" strokeWidth="3" strokeDasharray="6 5" />
      <g className="animate-bob">
        <rect x="90" y="70" width="22" height="24" rx="3" fill="#d4a72c" stroke="#000a" />
        <rect x="93" y="65" width="16" height="5" rx="2" fill="#3b1d19" />
      </g>
      <circle cx="100" cy="122" r="7" fill="#2f5fa7" />
      <text x="100" y="125.5" textAnchor="middle" fontSize="9" fontWeight="800" fill="#fff">2</text>
      <circle cx="118" cy="140" r="6" fill="#2f8a4f" />
      <text x="118" y="143" textAnchor="middle" fontSize="8" fontWeight="800" fill="#fff">1</text>
    </svg>
  );
}
