// Original icons for the three throws.
export function ThrowIcon({ t, size = 40 }: { t: string; size?: number }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-label={t} className="block">
      {t === "rock" && (
        <g>
          <path d="M18 62 C14 40 30 24 50 24 C72 24 86 38 84 58 C82 76 66 82 48 82 C30 82 20 76 18 62 Z" fill="#8d7b6a" stroke="#4a3b30" strokeWidth="4" />
          <path d="M34 44 C40 38 48 38 54 42 M58 60 C64 58 70 60 72 64" stroke="#4a3b30" strokeWidth="3" fill="none" strokeLinecap="round" />
        </g>
      )}
      {t === "paper" && (
        <g>
          <path d="M26 14 H62 L78 30 V86 H26 Z" fill="#fbf6ec" stroke="#6b5a4a" strokeWidth="4" strokeLinejoin="round" />
          <path d="M62 14 V30 H78" fill="none" stroke="#6b5a4a" strokeWidth="4" strokeLinejoin="round" />
          <path d="M36 46 H68 M36 58 H68 M36 70 H58" stroke="#b9a58e" strokeWidth="4" strokeLinecap="round" />
        </g>
      )}
      {t === "scissors" && (
        <g stroke="#3d4a5a" strokeWidth="5" fill="none" strokeLinecap="round">
          <path d="M50 52 L80 18" />
          <path d="M50 52 L20 18" />
          <circle cx="34" cy="74" r="12" fill="#c0392b" stroke="#7a1f15" />
          <circle cx="66" cy="74" r="12" fill="#c0392b" stroke="#7a1f15" />
          <path d="M40 64 L50 52 L60 64" />
        </g>
      )}
    </svg>
  );
}
