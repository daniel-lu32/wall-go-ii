// Sixteen original pictograms for Memory Belt.

const C = ["#d99a1b", "#4a5d9b", "#c98a12", "#c0392b", "#3f8a4c", "#2f7fc1", "#e0b100", "#9a6b1f", "#7a5aa6", "#d45d8c", "#1d8f8a", "#a8431f", "#2c3e50", "#2a86a8", "#2f6b3a", "#8b5e3c"];
export const SYMBOL_NAMES = ["sun", "moon", "star", "heart", "leaf", "drop", "bolt", "crown", "bell", "flower", "diamond", "cross", "eye", "fish", "tree", "hourglass"];

function Shape({ s }: { s: number }) {
  const f = C[s];
  switch (s) {
    case 0:
      return (
        <g stroke={f} strokeWidth="6" strokeLinecap="round">
          <circle cx="50" cy="50" r="16" fill={f} />
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i * Math.PI) / 4;
            return <line key={i} x1={50 + Math.cos(a) * 25} y1={50 + Math.sin(a) * 25} x2={50 + Math.cos(a) * 35} y2={50 + Math.sin(a) * 35} />;
          })}
        </g>
      );
    case 1:
      return <path d="M51.5 18.2 A32 32 0 1 0 77.2 63.1 A26 26 0 1 1 51.5 18.2 Z" fill={f} />;
    case 2:
      return <polygon points="50,14 59,39 86,39 64,55 72,82 50,66 28,82 36,55 14,39 41,39" fill={f} />;
    case 3:
      return <path d="M50 82 C18 60 16 36 31 27 C42 21 50 29 50 36 C50 29 58 21 69 27 C84 36 82 60 50 82 Z" fill={f} />;
    case 4:
      return (
        <g>
          <path d="M22 78 C22 42 44 20 80 20 C80 56 58 78 22 78 Z" fill={f} />
          <path d="M26 74 L66 34" stroke="#fff" strokeOpacity=".6" strokeWidth="3" />
        </g>
      );
    case 5:
      return <path d="M50 14 C63 36 73 50 73 62 A23 23 0 0 1 27 62 C27 50 37 36 50 14 Z" fill={f} />;
    case 6:
      return <polygon points="58,12 26,56 46,56 38,88 74,40 54,40 64,12" fill={f} />;
    case 7:
      return <path d="M20 72 L24 32 L39 50 L50 24 L61 50 L76 32 L80 72 Z" fill={f} />;
    case 8:
      return (
        <g fill={f}>
          <path d="M50 18 C65 18 71 31 71 45 L71 60 L80 70 L20 70 L29 60 L29 45 C29 31 35 18 50 18 Z" />
          <circle cx="50" cy="78" r="6" />
        </g>
      );
    case 9:
      return (
        <g fill={f}>
          {Array.from({ length: 5 }, (_, i) => {
            const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
            return <circle key={i} cx={50 + Math.cos(a) * 20} cy={50 + Math.sin(a) * 20} r="14" />;
          })}
          <circle cx="50" cy="50" r="10" fill="#f6d36b" />
        </g>
      );
    case 10:
      return <polygon points="50,12 82,50 50,88 18,50" fill={f} />;
    case 11:
      return <path d="M40 16 H60 V40 H84 V60 H60 V84 H40 V60 H16 V40 H40 Z" fill={f} />;
    case 12:
      return (
        <g>
          <path d="M14 50 C30 26 70 26 86 50 C70 74 30 74 14 50 Z" fill="none" stroke={f} strokeWidth="6" />
          <circle cx="50" cy="50" r="11" fill={f} />
        </g>
      );
    case 13:
      return (
        <g fill={f}>
          <path d="M16 50 C30 28 56 28 68 50 C56 72 30 72 16 50 Z" />
          <polygon points="66,50 86,34 86,66" />
        </g>
      );
    case 14:
      return (
        <g fill={f}>
          <polygon points="50,12 80,62 20,62" />
          <rect x="43" y="60" width="14" height="22" rx="2" fill="#7a4b2a" />
        </g>
      );
    default:
      return <path d="M26 16 H74 L55 50 L74 84 H26 L45 50 Z" fill={f} />;
  }
}

export function Pictogram({ s, size = 56 }: { s: number; size?: number }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-label={SYMBOL_NAMES[s]} className="block">
      <Shape s={s} />
    </svg>
  );
}
