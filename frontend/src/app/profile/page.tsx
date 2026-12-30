import type { Metadata } from "next";
import { Suspense } from "react";
import { Profile } from "@/components/Stats";

export const metadata: Metadata = { title: "Player" };

export default function ProfilePage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <Suspense fallback={null}>
        <Profile />
      </Suspense>
    </main>
  );
}
