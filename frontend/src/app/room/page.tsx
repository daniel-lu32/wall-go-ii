import type { Metadata } from "next";
import { Suspense } from "react";
import { RoomScreen } from "@/components/Room";

export const metadata: Metadata = { title: "Table" };

export default function RoomPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-ink-500">Loading table…</div>}>
      <RoomScreen />
    </Suspense>
  );
}
