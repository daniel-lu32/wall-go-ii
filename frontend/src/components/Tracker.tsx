"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { apiBase } from "@/lib/config";

/**
 * Counts page views for the site's statistics: one small anonymous beacon per page,
 * with the referring site on the first page of a visit. No cookies, nothing stored in
 * the browser, and nothing at all when the browser asks not to be tracked.
 */
export function Tracker() {
  const path = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (!path) return;
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (nav.doNotTrack === "1" || nav.globalPrivacyControl) return;
    const ref = first.current && document.referrer && !document.referrer.startsWith(location.origin) ? document.referrer : undefined;
    const body = JSON.stringify({ p: path, r: ref });
    first.current = false;
    const url = `${apiBase()}/api/track`;
    try {
      const sent = navigator.sendBeacon?.(url, new Blob([body], { type: "text/plain" }));
      if (!sent) void fetch(url, { method: "POST", body, keepalive: true, mode: "no-cors", headers: { "Content-Type": "text/plain" } }).catch(() => {});
    } catch {
      // statistics are best-effort; never let them break a page
    }
  }, [path]);
  return null;
}
