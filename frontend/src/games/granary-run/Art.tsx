import { Loaf } from "./Loaf";

export default function GranaryRunArt() {
  return (
    <svg viewBox="0 0 320 160" className="h-full w-full" aria-hidden>
      <path d="M0 120 C60 96 110 110 160 100 C210 90 260 104 320 92 V160 H0 Z" fill="#6e7a2f" opacity=".55" />
      <path d="M0 132 C70 120 120 128 170 124 C230 118 270 128 320 120 V160 H0 Z" fill="#4c5a22" opacity=".7" />
      <path d="M190 96 L240 40 L290 96 Z" fill="#7a5a48" opacity=".7" />
      <foreignObject x="40" y="44" width="120" height="60">
        <div className="flex flex-wrap gap-1">
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} className="animate-bob" style={{ animationDelay: `${i * -0.7}s` }}>
              <Loaf size={30} />
            </span>
          ))}
        </div>
      </foreignObject>
      <foreignObject x="215" y="66" width="70" height="30">
        <div className="flex gap-1">
          {Array.from({ length: 3 }, (_, i) => (
            <Loaf key={i} size={20} />
          ))}
        </div>
      </foreignObject>
    </svg>
  );
}
