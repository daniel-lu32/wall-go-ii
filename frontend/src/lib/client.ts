"use client";

// One WebSocket to the game server, shared by every page, wrapped in a small
// zustand store. Reconnects with backoff and restores the lobby subscription
// and the current room, so a dropped connection is invisible to players.

import { create } from "zustand";
import { getToken, onAuthChange } from "./auth";
import { wsUrl, apiBase } from "./config";
import { play } from "./sound";

export type Me = {
  id: string;
  name: string;
  guest: boolean;
  avatar?: string | null;
  rating?: number;
  games?: number;
  wins?: number;
};

export type Member = { id: string; name: string; bot: boolean; online: boolean; autopilot: boolean };

export type Result = { seat: number; rank: number; score: number; won: boolean; label?: string };

export type RoomMeta = {
  code: string;
  game: string;
  status: "lobby" | "playing" | "finished";
  host: string | null;
  public: boolean;
  opts: Record<string, unknown>;
  match: number;
  min: number;
  max: number;
  members: Member[];
  watchers: { id: string; name: string }[];
  results: Result[] | null;
  rating: Record<string, { before: number; after: number }>;
  /** "Skip ahead": whether the current timed wait can be cut short, and who has asked. */
  hurry?: { ok: boolean; ids: string[] };
};

export type GameEvent = { id: number; kind: string; text: string; [k: string]: unknown };

export type BaseView = {
  events: GameEvent[];
  deadline: number | null;
  finished: boolean;
  seats: { name: string; bot: boolean; id: string }[];
  error?: boolean;
};

export type ChatMessage = {
  id: number;
  from?: string;
  name?: string;
  text: string;
  ts: number;
  system?: boolean;
  to?: string;
  toName?: string;
};

export type Lobby = {
  online: number;
  games: Record<string, { players: number; rooms: number }>;
  rooms: { code: string; game: string; host: string | null; players: number; max: number; status: string }[];
};

type ConnState = "idle" | "connecting" | "open" | "waking" | "down";

type State = {
  conn: ConnState;
  me: Me | null;
  lobby: Lobby | null;
  room: RoomMeta | null;
  you: { seat: number | null; id: string } | null;
  view: (BaseView & Record<string, unknown>) | null;
  version: number;
  chat: ChatMessage[];
  unread: number;
  offset: number; // server clock minus local clock, in ms
  toast: { id: number; text: string; tone: "error" | "info" } | null;
  wantRoom: string | null;
  lobbyWanted: number;
};

export const useGame = create<State>(() => ({
  conn: "idle",
  me: null,
  lobby: null,
  room: null,
  you: null,
  view: null,
  version: 0,
  chat: [],
  unread: 0,
  offset: 0,
  toast: null,
  wantRoom: null,
  lobbyWanted: 0,
}));

const set = useGame.setState;
const get = useGame.getState;

let ws: WebSocket | null = null;
let ready = false;
let started = false;
let attempts = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let pingTimer: ReturnType<typeof setInterval> | null = null;
let queue: string[] = [];
let toastId = 0;
let authRetried = false;

export function toast(text: string, tone: "error" | "info" = "info") {
  set({ toast: { id: ++toastId, text, tone } });
}

export function serverNow(): number {
  return Date.now() + get().offset;
}

export function send(msg: Record<string, unknown>) {
  const data = JSON.stringify(msg);
  if (ws && ready && ws.readyState === WebSocket.OPEN) ws.send(data);
  else queue.push(data);
}

async function serverAwake(): Promise<boolean> {
  try {
    const res = await fetch(apiBase() + "/api/health", { cache: "no-store" });
    return res.ok;
  } catch {
    return false;
  }
}

function scheduleReconnect() {
  if (retryTimer) return;
  attempts += 1;
  const delay = Math.min(15000, 500 * 2 ** Math.min(attempts, 5)) * (0.75 + Math.random() * 0.5);
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void open();
  }, delay);
}

async function open() {
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
  set({ conn: attempts > 1 ? "waking" : "connecting" });
  if (attempts > 0 && !(await serverAwake())) {
    // Free hosting tiers sleep when idle; keep knocking while it boots.
    set({ conn: "waking" });
    scheduleReconnect();
    return;
  }
  let token: string;
  try {
    token = await getToken();
  } catch {
    set({ conn: "waking" });
    scheduleReconnect();
    return;
  }
  const sock = new WebSocket(wsUrl());
  ws = sock;
  ready = false;
  sock.onopen = () => sock.send(JSON.stringify({ t: "auth", token }));
  sock.onmessage = (ev) => {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(ev.data);
    } catch {
      return;
    }
    handle(msg);
  };
  sock.onclose = () => {
    if (ws !== sock) return;
    ws = null;
    ready = false;
    if (pingTimer) clearInterval(pingTimer);
    set({ conn: "down" });
    scheduleReconnect();
  };
  sock.onerror = () => sock.close();
}

function handle(msg: Record<string, unknown>) {
  if (typeof msg.now === "number") {
    const offset = (msg.now as number) * 1000 - Date.now();
    // Smooth out jitter; trust the first reading fully.
    set((s) => ({ offset: s.conn === "open" ? s.offset * 0.8 + offset * 0.2 : offset }));
  }
  switch (msg.t) {
    case "welcome": {
      ready = true;
      attempts = 0;
      authRetried = false;
      set({ conn: "open", me: msg.me as Me });
      const pending = queue;
      queue = [];
      if (get().lobbyWanted > 0) ws?.send(JSON.stringify({ t: "lobby" }));
      const code = get().wantRoom;
      if (code) ws?.send(JSON.stringify({ t: "join", code }));
      pending.forEach((d) => ws?.send(d));
      if (pingTimer) clearInterval(pingTimer);
      pingTimer = setInterval(() => send({ t: "ping" }), 25000);
      break;
    }
    case "autherror": {
      // A stale guest token (for example after the server's key changed): start fresh once.
      if (!authRetried) {
        authRetried = true;
        localStorage.removeItem("gg.guestToken");
      }
      break;
    }
    case "me":
      set({ me: { ...get().me, ...(msg.me as Me) } });
      break;
    case "lobby":
      set({ lobby: msg as unknown as Lobby });
      break;
    case "room": {
      const prev = get();
      const room = msg.room as RoomMeta;
      const view = msg.view as State["view"];
      const you = msg.you as State["you"];
      const v = msg.v as number;
      if (prev.room?.code === room.code && v < prev.version) break;
      if (prev.room?.code !== room.code) set({ chat: [], unread: 0 });
      set({ room, view, you, version: v, wantRoom: room.code });
      if (prev.room?.status === "playing" && room.status === "finished" && you) {
        const mine = room.results?.find((r) => r.seat === you.seat);
        play(mine?.won ? "win" : "lose");
      } else if (prev.room?.status === "lobby" && room.status === "playing") {
        play("turn");
      }
      break;
    }
    case "chatlog":
      set({ chat: msg.messages as ChatMessage[] });
      break;
    case "chat": {
      const m = msg.message as ChatMessage;
      set((s) => ({ chat: [...s.chat.slice(-150), m], unread: s.unread + 1 }));
      break;
    }
    case "left":
      set({ room: null, view: null, you: null, chat: [], wantRoom: null });
      break;
    case "error":
      play("error");
      toast(String(msg.message ?? "Something went wrong."), "error");
      if (msg.req === "join") set({ wantRoom: null });
      break;
  }
}

/** Start the connection once per page load. */
export function boot() {
  if (started || typeof window === "undefined") return;
  started = true;
  onAuthChange(() => {
    // New identity: reconnect so the server sees who we are now.
    ws?.close();
  });
  void open();
}

// ---- actions -------------------------------------------------------------------------
export function subscribeLobby(): () => void {
  set((s) => ({ lobbyWanted: s.lobbyWanted + 1 }));
  if (get().lobbyWanted === 1) send({ t: "lobby" });
  return () => {
    set((s) => ({ lobbyWanted: Math.max(0, s.lobbyWanted - 1) }));
    if (get().lobbyWanted === 0) send({ t: "unlobby" });
  };
}

export function joinRoom(code: string) {
  const c = code.trim().toUpperCase();
  if (get().room?.code === c && get().wantRoom === c) return;
  set({ wantRoom: c });
  send({ t: "join", code: c });
}

export function createRoom(game: string, opts: Record<string, unknown>, isPublic: boolean) {
  send({ t: "create", game, opts, public: isPublic });
}

export function leaveRoom() {
  send({ t: "leave" });
  set({ room: null, view: null, you: null, wantRoom: null, chat: [] });
}

export function act(a: Record<string, unknown>) {
  send({ t: "act", a });
}

export function chat(text: string, to?: string) {
  send({ t: "chat", text, to });
}

export function rename(name: string) {
  send({ t: "name", name });
}
