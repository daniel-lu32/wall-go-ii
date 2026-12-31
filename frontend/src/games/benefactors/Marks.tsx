export function Crown({ size = 18, dim }: { size?: number; dim?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={dim ? "opacity-25" : ""} aria-label="Top Investor crown">
      <path d="M3 18 L2 7 L8 11 L12 4 L16 11 L22 7 L21 18 Z" fill="#e8b93a" stroke="#7a5512" strokeWidth="1.3" strokeLinejoin="round" />
      <rect x="3" y="18.5" width="18" height="2.5" rx="1" fill="#c99324" />
    </svg>
  );
}

export function MiserMark({ size = 18, dim }: { size?: number; dim?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={dim ? "opacity-25" : ""} aria-label="Miser mark">
      <path d="M7 9 C7 6 9 4 12 4 C15 4 17 6 17 9" fill="none" stroke="#4a3a35" strokeWidth="2" />
      <rect x="4" y="9" width="16" height="12" rx="3" fill="#6d5a52" stroke="#2b1f1b" strokeWidth="1.2" />
      <circle cx="12" cy="14.5" r="1.8" fill="#2b1f1b" />
      <rect x="11.3" y="15" width="1.4" height="3" fill="#2b1f1b" />
    </svg>
  );
}
