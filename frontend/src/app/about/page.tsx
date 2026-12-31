import type { Metadata } from "next";
import Link from "next/link";
import { Divider } from "@/components/ui";

export const metadata: Metadata = { title: "About" };

export default function About() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-center font-display text-4xl font-black text-ink-900 sm:text-5xl">About the salon</h1>
      <p className="mt-4 text-center font-serif text-xl italic text-ink-600">
        Games where the cleverest plan, the best bluff or the right alliance wins, rather than the luckiest roll.
      </p>
      <div className="mt-10 space-y-8 font-serif text-[19px] leading-relaxed text-ink-700">
        <section>
          <Divider>Playing with friends</Divider>
          <p className="mt-5">
            Open any game and choose <em>Open a table</em>. You get a four-letter code and an invite link. Anyone with the
            link joins your table, and any seat left empty can be filled with a computer player. Main Matches suit bigger
            groups; Death Matches are tense duels for two.
          </p>
        </section>
        <section>
          <Divider>Fair play</Divider>
          <p className="mt-5">
            Hands, hidden tiles, votes and secret roles live only on the game server, which sends each player exactly what they
            are allowed to see. Private whispers in table talk are delivered only to the person you choose.
          </p>
        </section>
        <section>
          <Divider>Ratings</Divider>
          <p className="mt-5">
            Every finished game with two or more people updates a skill rating for that game and an overall one. The number
            shown is a cautious estimate: it starts at 1000 and rises as you win and as the system grows more certain about
            you. Games against computer players count as practice.
          </p>
        </section>
        <section>
          <Divider>Privacy</Divider>
          <p className="mt-5">
            The site counts visits and games anonymously so we can see what people enjoy: which pages are opened, which games
            are played and for how long. Visitors are counted with a code that changes every day, so no visit can be linked to
            the next one. No cookies are used for this, and no addresses are stored. If your browser sends Do Not Track or
            Global Privacy Control, page visits aren&apos;t counted at all.
          </p>
        </section>
        <section>
          <Divider>Credits</Divider>
          <p className="mt-5">
            The rules of these games are adapted from matches played on Korean strategy game shows of the 2010s. Names, art
            and presentation here are original. This is an unofficial fan project with no connection to any broadcaster.
          </p>
        </section>
      </div>
      <div className="mt-12 text-center">
        <Link href="/#games" className="font-display font-bold tracking-wider text-garnet-600 hover:underline">
          Choose a game →
        </Link>
      </div>
    </main>
  );
}
