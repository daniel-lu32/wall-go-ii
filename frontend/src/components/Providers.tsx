"use client";

import { useEffect, useState } from "react";
import { boot, useGame } from "@/lib/client";

export function Providers() {
  useEffect(() => {
    boot();
  }, []);
  return <Toaster />;
}

function Toaster() {
  const toast = useGame((s) => s.toast);
  const [shown, setShown] = useState<typeof toast>(null);
  useEffect(() => {
    if (!toast) return;
    setShown(toast);
    const id = setTimeout(() => setShown((t) => (t?.id === toast.id ? null : t)), 4200);
    return () => clearTimeout(id);
  }, [toast]);
  if (!shown) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4">
      <div
        key={shown.id}
        role="status"
        className={`pointer-events-auto animate-rise rounded-full border px-5 py-2.5 text-sm font-medium shadow-lift ${
          shown.tone === "error"
            ? "border-garnet-500/50 bg-garnet-700 text-gold-50"
            : "border-gold-500/50 bg-oxblood-900 text-gold-100"
        }`}
      >
        {shown.text}
      </div>
    </div>
  );
}

export function ConnectionBanner() {
  const conn = useGame((s) => s.conn);
  if (conn === "open" || conn === "idle" || conn === "connecting") return null;
  return (
    <div className="sticky top-16 z-30 flex justify-center px-4 pt-2">
      <div className="flex items-center gap-2 rounded-full border border-gold-500/40 bg-oxblood-900/95 px-4 py-1.5 text-xs text-gold-100 shadow-card">
        <span className="size-2 animate-pulse rounded-full bg-gold-400" />
        {conn === "waking"
          ? "Waking the game server. The first visit after a quiet spell can take up to a minute…"
          : "Reconnecting…"}
      </div>
    </div>
  );
}
