// Node server: serves the game from public/ and runs rooms over WebSockets at
// /ws/<CODE>. Rooms live in memory. Usage: npm start (PORT defaults to 8787).
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Room, CODE_RE } from '../public/js/room.js';

const PORT = Number(process.env.PORT) || 8787;
const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const IDLE_MS = 6 * 3600 * 1000;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
};

const server = http.createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(ROOT, path));
    if (!file.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep)) throw new Error('outside');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('Not found');
  }
});

const rooms = new Map(); // code -> { room, sockets:Set, timer, idleSince }
const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });

function online(entry) {
  return new Set([...entry.sockets].map((ws) => ws.token).filter(Boolean));
}

function broadcast(entry) {
  entry.room.online = online(entry);
  const now = Date.now();
  for (const ws of entry.sockets) {
    if (ws.token && ws.readyState === ws.OPEN) ws.send(JSON.stringify(entry.room.view(ws.token, now)));
  }
}

function schedule(entry) {
  clearTimeout(entry.timer);
  const at = entry.room.wake();
  if (!at) return;
  entry.timer = setTimeout(() => {
    entry.room.online = online(entry);
    if (entry.room.tick(Date.now())) broadcast(entry);
    schedule(entry);
  }, Math.max(0, at - Date.now()) + 15);
}

server.on('upgrade', (req, socket, head) => {
  const m = new URL(req.url, 'http://x').pathname.match(/^\/ws\/([^/]+)$/);
  if (!m || !CODE_RE.test(m[1])) return socket.destroy();
  wss.handleUpgrade(req, socket, head, (ws) => connect(ws, m[1]));
});

function connect(ws, code) {
  ws.token = null;
  ws.on('message', (data, isBinary) => {
    if (isBinary) return;
    const text = data.toString();
    if (text === 'ping') return ws.send('pong');
    let msg;
    try { msg = JSON.parse(text); } catch { return; }
    let entry = rooms.get(code);
    if (msg.t === 'hello') {
      if (!entry) {
        if (!msg.create) return ws.send(JSON.stringify({ t: 'error', code: 'noroom', msg: 'No room with that code' }));
        // Only the mode and timer come from the client.
        const opt = { mode: msg.create.mode, timer: msg.create.timer };
        entry = { room: new Room(code, opt), sockets: new Set(), timer: null, idleSince: 0 };
        rooms.set(code, entry);
      }
      entry.room.online = online(entry);
      ws.token = entry.room.hello(msg.token, msg.name);
      entry.sockets.add(ws);
      ws.send(JSON.stringify({ t: 'welcome', token: ws.token, code }));
      broadcast(entry);
      return;
    }
    if (!entry || !ws.token) return;
    entry.room.online = online(entry);
    const err = entry.room.act(ws.token, msg, Date.now());
    if (err) ws.send(JSON.stringify({ t: 'error', msg: err }));
    else {
      broadcast(entry);
      schedule(entry);
    }
  });
  ws.on('close', () => {
    const entry = rooms.get(code);
    if (!entry || !entry.sockets.delete(ws)) return;
    broadcast(entry);
    if (!entry.sockets.size) entry.idleSince = Date.now();
  });
}

setInterval(() => {
  const now = Date.now();
  for (const [code, e] of rooms) {
    if (!e.sockets.size && now - e.idleSince > IDLE_MS) {
      clearTimeout(e.timer);
      rooms.delete(code);
    }
  }
}, 10 * 60 * 1000).unref();

server.listen(PORT, () => {
  console.log(`Hedgerow is running at http://localhost:${PORT}`);
});
