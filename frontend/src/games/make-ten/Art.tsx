import { Token } from "./Token";

export default function MakeTenArt() {
  return (
    <div className="flex h-full w-full items-center justify-center gap-2">
      <Token value={3} own size={44} />
      <span className="font-display text-2xl font-bold text-gold-200">+</span>
      <Token value={7} own={false} size={44} />
      <span className="font-display text-2xl font-bold text-gold-200">=</span>
      <span className="font-display text-4xl font-black text-gold-200 drop-shadow">10</span>
      <span className="text-2xl">💥</span>
    </div>
  );
}
