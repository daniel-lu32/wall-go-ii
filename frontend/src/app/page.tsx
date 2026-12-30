import { GameGrid } from "@/components/GameGrid";
import { Hero } from "@/components/Hero";
import { CATALOG } from "@/games/catalog";

export default function Home() {
  return (
    <main>
      <Hero count={CATALOG.length} />
      <GameGrid />
      <HowItWorks />
    </main>
  );
}

function HowItWorks() {
  const steps = [
    { n: "I", title: "Pick a game", body: "Every game page explains the rules with examples. Most take ten to thirty minutes." },
    { n: "II", title: "Open a table", body: "You get a four-letter code and a link. Send it to friends, or fill empty seats with computer players." },
    { n: "III", title: "Play your hand", body: "Moves, timers and secrets are kept on the server, so nobody can peek. Every result counts toward your rating." },
  ];
  return (
    <section className="mx-auto mt-20 max-w-6xl px-4 sm:px-6">
      <div className="grid gap-5 md:grid-cols-3">
        {steps.map((s) => (
          <div key={s.n} className="rounded-2xl border border-paper-300 bg-paper-50/70 p-6 shadow-card">
            <div className="font-display text-3xl font-black text-gold-deep">{s.n}</div>
            <h3 className="mt-2 text-lg font-bold text-ink-900">{s.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-ink-600">{s.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
