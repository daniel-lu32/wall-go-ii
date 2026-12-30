// Where the Python game server lives. Set NEXT_PUBLIC_API_URL at build time;
// for testing, `?api=http://host:port` on any page overrides it (remembered
// for the tab in sessionStorage).

const BUILD_API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export function apiBase(): string {
  if (typeof window !== "undefined") {
    const fromQuery = new URLSearchParams(window.location.search).get("api");
    if (fromQuery) sessionStorage.setItem("gg.api", fromQuery);
    const stored = sessionStorage.getItem("gg.api");
    if (stored) return stored.replace(/\/$/, "");
  }
  return BUILD_API.replace(/\/$/, "");
}

export function wsUrl(): string {
  return apiBase().replace(/^http/, "ws") + "/ws";
}

export const SITE_NAME = "Genius Games";
