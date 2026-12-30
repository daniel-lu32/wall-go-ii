import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[50vh] max-w-xl flex-col items-center justify-center px-6 text-center">
      <p className="font-display text-7xl font-black text-gold">404</p>
      <p className="mt-3 font-serif text-xl italic text-ink-600">This page folded before the showdown.</p>
      <Link href="/" className="mt-6 font-display font-bold tracking-wider text-garnet-600 hover:underline">
        Back to the games
      </Link>
    </main>
  );
}
