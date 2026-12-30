import type { Metadata } from "next";
import { Suspense } from "react";
import { Leaderboard } from "@/components/Stats";

export const metadata: Metadata = { title: "Leaderboard" };

export default function LeaderboardPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="text-center font-display text-4xl font-black text-ink-900 sm:text-5xl">Leaderboard</h1>
      <p className="mt-2 text-center font-serif text-lg italic text-ink-600">
        Ratings move only in games with two or more people. Everyone starts at 1000.
      </p>
      <Suspense fallback={null}>
        <Leaderboard />
      </Suspense>
    </main>
  );
}
