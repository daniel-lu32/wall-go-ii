// Cloudflare host: static files from public/ plus one Durable Object per room.
// Same protocol as server/node.js. Deploy with: npx wrangler login, then
// npm run cf:deploy.
import { DurableObject } from 'cloudflare:workers';
import { Room, CODE_RE } from '../public/js/room.js';

// A room nobody has touched for this long, with nobody connected, is deleted.
const IDLE_MS = 3 * 24 * 3600 * 1000;

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const m = url.pathname.match(/^\/ws\/([^/]+)$/);
    if (!m) return env.ASSETS.fetch(req);
    if (!CODE_RE.test(m[1])) return new Response('Bad room code', { status: 400 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
  },
};

export class GameRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.room = undefined; // undefined: not loaded yet; null: no such room
    // Keepalive pings are answered without waking the object.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async load() {
    if (this.room === undefined) {
      const d = await this.ctx.storage.get('room');
      this.room = d ? Room.load(d) : null;
    }
    return this.room;
  }

  async save() {
    await this.ctx.storage.put('room', this.room.dump());
  }

  sockets(except) {
    return this.ctx.getWebSockets().filter((ws) => ws !== except && ws.readyState === WebSocket.OPEN);
  }

  online(except) {
    return new Set(this.sockets(except).map((ws) => ws.deserializeAttachment()?.token).filter(Boolean));
  }

  broadcast(except) {
    const room = this.room, now = Date.now();
    room.online = this.online(except);
    for (const ws of this.sockets(except)) {
      const token = ws.deserializeAttachment()?.token;
      if (!token) continue;
      try { ws.send(JSON.stringify(room.view(token, now))); } catch { /* closing */ }
    }
  }

  // Wake for the next bot move or turn timeout, or later to tidy up.
  async schedule() {
    const at = this.room?.wake();
    await this.ctx.storage.setAlarm(at ? at + 15 : Date.now() + IDLE_MS);
  }

  async fetch(req) {
    const code = new URL(req.url).pathname.split('/').pop();
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ code, token: null });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, data) {
    if (typeof data !== 'string' || data.length > 4096) return;
    if (data === 'ping') return ws.send('pong');
    let msg;
    try { msg = JSON.parse(data); } catch { return; }
    if (!msg || typeof msg !== 'object') return;
    const att = ws.deserializeAttachment() || {};
    let room = await this.load();
    if (msg.t === 'hello') {
      if (!room) {
        if (!msg.create) return ws.send(JSON.stringify({ t: 'error', code: 'noroom', msg: 'No room with that code' }));
        // Only the mode and timer come from the client.
        room = this.room = new Room(att.code, { mode: msg.create.mode, timer: msg.create.timer });
      }
      room.online = this.online();
      const token = room.hello(msg.token, msg.name);
      ws.serializeAttachment({ ...att, token });
      ws.send(JSON.stringify({ t: 'welcome', token, code: att.code }));
      await this.save();
      this.broadcast();
      await this.schedule();
      return;
    }
    if (!room || !att.token) return;
    room.online = this.online();
    const err = room.act(att.token, msg, Date.now());
    if (err) return ws.send(JSON.stringify({ t: 'error', msg: err }));
    await this.save();
    this.broadcast();
    await this.schedule();
  }

  async webSocketClose(ws, code) {
    try { ws.close(code === 1005 || code === 1006 ? 1000 : code, 'bye'); } catch { /* already closed */ }
    const room = await this.load();
    if (room) this.broadcast(ws);
  }

  async webSocketError(ws) {
    const room = await this.load();
    if (room) this.broadcast(ws);
  }

  async alarm() {
    const room = await this.load();
    if (!room) return;
    const now = Date.now();
    room.online = this.online();
    if (room.tick(now)) {
      await this.save();
      this.broadcast();
    } else if (!room.wake() && !this.sockets().length && now - room.touched >= IDLE_MS) {
      await this.ctx.storage.deleteAll();
      this.room = null;
      return;
    }
    await this.schedule();
  }
}
