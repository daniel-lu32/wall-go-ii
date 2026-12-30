import { useId } from "react";

/** The Genius Games seal: a gold medallion with an eight-point star and a garnet. */
export function Seal({ size = 40, className = "" }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label="Genius Games seal"
    >
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor="#fff3cf" />
          <stop offset="0.42" stopColor="#d9b46c" />
          <stop offset="0.55" stopColor="#8a6524" />
          <stop offset="0.8" stopColor="#e5c67e" />
          <stop offset="1" stopColor="#f6e2a8" />
        </linearGradient>
        <radialGradient id={`f${id}`} cx="0.45" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#8a3424" />
          <stop offset="0.6" stopColor="#4a1510" />
          <stop offset="1" stopColor="#230907" />
        </radialGradient>
        <radialGradient id={`r${id}`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#f08a98" />
          <stop offset="0.35" stopColor="#c42742" />
          <stop offset="1" stopColor="#5f0f1d" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="31" fill={`url(#g${id})`} />
      {Array.from({ length: 32 }, (_, i) => (
        <rect
          key={i}
          x="31.4"
          y="1.6"
          width="1.2"
          height="3"
          rx="0.4"
          fill="#6f5223"
          opacity="0.55"
          transform={`rotate(${(i * 360) / 32} 32 32)`}
        />
      ))}
      <circle cx="32" cy="32" r="26" fill={`url(#f${id})`} stroke="#2b0d0a" strokeWidth="1.2" />
      <circle cx="32" cy="32" r="23.5" fill="none" stroke={`url(#g${id})`} strokeWidth="0.8" opacity="0.7" />
      <g fill="none" stroke={`url(#g${id})`} strokeWidth="1.9" strokeLinejoin="round">
        <rect x="19.5" y="19.5" width="25" height="25" />
        <rect x="19.5" y="19.5" width="25" height="25" transform="rotate(45 32 32)" />
      </g>
      <circle cx="32" cy="32" r="6.2" fill={`url(#r${id})`} stroke={`url(#g${id})`} strokeWidth="1.4" />
      <ellipse cx="30" cy="29.8" rx="2.2" ry="1.4" fill="#fff" opacity="0.65" />
    </svg>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-display font-bold tracking-[0.14em] text-gold ${className}`}>GENIUS GAMES</span>
  );
}
