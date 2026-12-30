import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BY_ID, CATALOG, KIND_LABEL, playersLabel } from "@/games/catalog";
import { GameArt, GameActions, GameBoard, OpenTables } from "@/components/GamePage";
import { Divider, Tag } from "@/components/ui";

export function generateStaticParams() {
  return CATALOG.map((g) => ({ id: g.id }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const g = BY_ID[id];
  return g ? { title: g.name, description: g.blurb } : {};
}

export default async function GamePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const game = BY_ID[id];
  if (!game) notFound();
  return (
    <main>
      <section className="relative overflow-hidden bg-leather">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.1fr_1fr] md:py-14">
          <div>
            <Link href="/#games" className="text-xs font-semibold uppercase tracking-[0.25em] text-gold-300/70 hover:text-gold-200">
              ← All games
            </Link>
            <div className="mt-4 flex flex-wrap gap-2">
              <Tag tone={game.kind === "death" ? "garnet" : "gold"} className={game.kind === "death" ? "!bg-garnet-600 !text-gold-50 !border-garnet-400" : ""}>
                {KIND_LABEL[game.kind]}
              </Tag>
              <Tag tone="ink">{playersLabel(game.id)}</Tag>
              <Tag tone="ink">{game.minutes}</Tag>
              {game.skills.map((s) => (
                <Tag key={s} tone="ink">
                  {s}
                </Tag>
              ))}
            </div>
            <h1 className="mt-4 font-display text-5xl font-black tracking-wide text-gold sm:text-6xl">{game.name}</h1>
            <p className="mt-3 font-serif text-2xl italic text-paper-200/90">{game.tagline}</p>
            <p className="mt-4 max-w-xl leading-relaxed text-paper-200/80">{game.blurb}</p>
            <GameActions id={game.id} />
          </div>
          <GameArt id={game.id} />
        </div>
        <div className="h-px bg-gradient-to-r from-transparent via-gold-400/70 to-transparent" />
      </section>

      <div className="mx-auto grid max-w-6xl gap-10 px-4 pt-12 sm:px-6 lg:grid-cols-[1fr_340px]">
        <article>
          <Divider>How to play</Divider>
          <div className="mt-8 space-y-8">
            {game.rules.map((sec, i) => (
              <section key={sec.title} className="grid gap-3 sm:grid-cols-[3rem_1fr]">
                <div className="font-display text-3xl font-black text-gold-deep">{["I", "II", "III", "IV", "V", "VI", "VII", "VIII"][i]}</div>
                <div>
                  <h2 className="text-xl font-bold text-ink-900">{sec.title}</h2>
                  <div className="mt-2 space-y-2.5 font-serif text-[19px] leading-relaxed text-ink-700">
                    {sec.body.map((p, j) => (
                      <p key={j}>{p}</p>
                    ))}
                  </div>
                </div>
              </section>
            ))}
          </div>
          {game.tips && (
            <div className="mt-10 rounded-2xl border border-gold-400/60 bg-gold-50 p-6">
              <h2 className="text-sm font-bold uppercase tracking-[0.25em] text-gold-700">From the regulars</h2>
              <ul className="mt-3 space-y-2 font-serif text-lg italic text-ink-700">
                {game.tips.map((t) => (
                  <li key={t} className="flex gap-2">
                    <span className="text-gold-600">◆</span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </article>
        <aside className="space-y-6">
          <OpenTables id={game.id} />
          <GameBoard id={game.id} />
        </aside>
      </div>
    </main>
  );
}
