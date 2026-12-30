"use client";

// Sign-in. The API tells us which mode it runs in (/api/config):
//  - "supabase": Supabase Auth. Visitors get an anonymous session at once and
//    can later link Google or an email address, keeping their stats.
//  - "guest": the API signs its own guest tokens. Used until Supabase is set
//    up, and as a fallback if anonymous sign-ins are switched off.

import type { SupabaseClient, Session } from "@supabase/supabase-js";
import { apiBase } from "./config";

export type AuthConfig = {
  auth: "supabase" | "guest";
  supabaseUrl: string | null;
  supabaseAnonKey: string | null;
  persistent: boolean;
};

const GUEST_KEY = "gg.guestToken";
let configPromise: Promise<AuthConfig> | null = null;
let supabasePromise: Promise<SupabaseClient | null> | null = null;
const listeners = new Set<() => void>();

export function onAuthChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notify() {
  listeners.forEach((fn) => fn());
}

export async function fetchJSON<T>(path: string, init?: RequestInit & { auth?: boolean }): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.auth) headers.set("Authorization", `Bearer ${await getToken()}`);
  if (init?.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const res = await fetch(apiBase() + path, { ...init, headers });
  if (!res.ok) {
    let message = res.statusText;
    try {
      message = (await res.json()).detail ?? message;
    } catch {}
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export function getConfig(): Promise<AuthConfig> {
  if (!configPromise) {
    configPromise = fetchJSON<AuthConfig>("/api/config").catch((err) => {
      configPromise = null;
      throw err;
    });
  }
  return configPromise;
}

export function getSupabase(): Promise<SupabaseClient | null> {
  if (!supabasePromise) {
    supabasePromise = (async () => {
      const cfg = await getConfig();
      if (cfg.auth !== "supabase" || !cfg.supabaseUrl || !cfg.supabaseAnonKey) return null;
      const { createClient } = await import("@supabase/supabase-js");
      const client = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
      });
      client.auth.onAuthStateChange((event) => {
        if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") notify();
      });
      return client;
    })().catch((err) => {
      supabasePromise = null;
      throw err;
    });
  }
  return supabasePromise;
}

async function guestToken(): Promise<string> {
  const saved = localStorage.getItem(GUEST_KEY);
  if (saved) return saved;
  const res = await fetchJSON<{ token: string }>("/api/guest", { method: "POST" });
  localStorage.setItem(GUEST_KEY, res.token);
  return res.token;
}

async function supabaseSession(client: SupabaseClient): Promise<Session | null> {
  const { data } = await client.auth.getSession();
  if (data.session) return data.session;
  const anon = await client.auth.signInAnonymously();
  if (anon.error) return null;
  return anon.data.session;
}

/** A bearer token for the API, creating a guest identity on first visit. */
export async function getToken(): Promise<string> {
  const client = await getSupabase();
  if (client) {
    const session = await supabaseSession(client);
    if (session) return session.access_token;
  }
  return guestToken();
}

export type AccountState = {
  mode: "supabase" | "guest";
  signedIn: boolean; // a permanent account, not just a guest
  email: string | null;
};

export async function accountState(): Promise<AccountState> {
  const client = await getSupabase();
  if (!client) return { mode: "guest", signedIn: false, email: null };
  const { data } = await client.auth.getSession();
  const user = data.session?.user;
  return { mode: "supabase", signedIn: !!user && !user.is_anonymous, email: user?.email ?? null };
}

function returnUrl(): string {
  return window.location.origin + window.location.pathname + window.location.search;
}

/** Google sign-in. A guest links Google to the same account so stats carry over. */
export async function signInWithGoogle(): Promise<void> {
  const client = await getSupabase();
  if (!client) throw new Error("Accounts are not enabled on this server yet.");
  const { data } = await client.auth.getSession();
  const opts = { provider: "google" as const, options: { redirectTo: returnUrl() } };
  if (data.session?.user?.is_anonymous) {
    const linked = await client.auth.linkIdentity(opts);
    if (!linked.error) return;
  }
  const res = await client.auth.signInWithOAuth(opts);
  if (res.error) throw res.error;
}

/** Email sign-in link. A guest gets the email attached to their current account. */
export async function signInWithEmail(email: string): Promise<"link-sent" | "check-inbox"> {
  const client = await getSupabase();
  if (!client) throw new Error("Accounts are not enabled on this server yet.");
  const { data } = await client.auth.getSession();
  if (data.session?.user?.is_anonymous) {
    const res = await client.auth.updateUser({ email }, { emailRedirectTo: returnUrl() });
    if (!res.error) return "check-inbox";
  }
  const res = await client.auth.signInWithOtp({ email, options: { emailRedirectTo: returnUrl() } });
  if (res.error) throw res.error;
  return "link-sent";
}

export async function signOut(): Promise<void> {
  const client = await getSupabase();
  if (client) await client.auth.signOut();
  localStorage.removeItem(GUEST_KEY);
  notify();
}
