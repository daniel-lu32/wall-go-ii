import { Glyph } from "./Glyph";

const SAMPLE = [
  [0, 0, 0], [1, 1, 2], [2, 2, 1],
  [1, 0, 1], [2, 1, 0], [0, 2, 2],
];

export default function TriadArt() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="grid grid-cols-3 gap-2 rotate-[-4deg]">
        {SAMPLE.map((t, i) => (
          <div key={i} className={`rounded-xl shadow-[0_8px_14px_-8px_rgb(0_0_0/.8)] ${i < 3 ? "ring-2 ring-gold-300" : ""}`}>
            <div className="animate-bob" style={{ animationDelay: `${i * -0.9}s` }}>
              <Glyph tile={t} size={46} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
