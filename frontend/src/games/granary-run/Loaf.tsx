export function Loaf({ size = 28, dim = false }: { size?: number; dim?: boolean }) {
  return (
    <svg viewBox="0 0 100 70" width={size} height={(size * 70) / 100} className={`inline-block ${dim ? "opacity-25" : ""}`} aria-hidden>
      <path d="M8 46 C8 20 30 8 50 8 C70 8 92 20 92 46 C92 58 84 62 76 62 H24 C16 62 8 58 8 46 Z" fill="#c98a3a" stroke="#7a4b1e" strokeWidth="3" />
      <path d="M30 22 L38 36 M48 18 L54 34 M66 22 L70 36" stroke="#f3cf8f" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

export function Ticket({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 100 60" width={size} height={(size * 60) / 100} className="inline-block" aria-hidden>
      <path d="M6 6 H94 V22 A8 8 0 0 0 94 38 V54 H6 V38 A8 8 0 0 0 6 22 Z" fill="#e5c67e" stroke="#8a6524" strokeWidth="3" />
      <line x1="70" y1="8" x2="70" y2="52" stroke="#8a6524" strokeWidth="2" strokeDasharray="4 4" />
    </svg>
  );
}
