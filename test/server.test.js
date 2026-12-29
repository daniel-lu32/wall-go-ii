// End to end: start the Node server and play a full game over WebSockets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as G from '../public/js/engine.js';

const PORT = 18000 + Math.floor(Math.random() * 1000);
const server = fileURLToPath(new URL('../server/node.js', import.meta.url));
// Set HEDGEROW_URL to test a server that is already running (wrangler dev, say).
const EXTERNAL = process.env.HEDGEROW_URL?.replace(/\/$/, '');
const BASE = EXTERNAL || `http://localhost:${PORT}`;

function client(code) {
  const ws = new WebSocket(`${BASE.replace(/^http/, 'ws')}/ws/${code}`);
  const c = { ws, state: null, token: null, errors: [], waiters: [] };
  ws.onmessage = (e) => {
    if (e.data === 'pong') return;
    const m = JSON.parse(e.data);
    if (m.t === 'state') c.state = m;
    if (m.t === 'welcome') c.token = m.token;
    if (m.t === 'error') c.errors.push(m);
    c.waiters = c.waiters.filter((w) => !w());
  };
  c.send = (m) => ws.send(JSON.stringify(m));
  c.until = (fn, ms = 4000) => new Promise((res, rej) => {
    if (fn()) return res();
    const t = setTimeout(() => rej(new Error('timed out waiting')), ms);
    c.waiters.push(() => (fn() ? (clearTimeout(t), res(), true) : false));
  });
  c.open = new Promise((res) => { ws.onopen = res; });
  return c;
}

test('a full 3-player game over WebSockets', async (t) => {
  if (!EXTERNAL) {
    const proc = spawn(process.execPath, [server], { env: { ...process.env, PORT: String(PORT) }, stdio: 'pipe' });
    t.after(() => proc.kill());
    await new Promise((res, rej) => {
      proc.stdout.on('data', (d) => String(d).includes('running') && res());
      proc.on('exit', () => rej(new Error('server exited')));
    });
  }

  // Static files are served.
  const page = await fetch(`${BASE}/`);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /<!DOCTYPE html>/i);
  const js = await fetch(`${BASE}/js/engine.js`);
  assert.match(js.headers.get('content-type'), /javascript/);
  assert.equal((await fetch(`${BASE}/../package.json`)).status, 404);

  // Joining a room that does not exist is refused.
  const lost = client('ZZZZZ');
  await lost.open;
  lost.send({ t: 'hello', name: 'Lost' });
  await lost.until(() => lost.errors.length);
  assert.equal(lost.errors[0].code, 'noroom');
  lost.ws.close();

  const code = 'TEST' + Math.floor(Math.random() * 10);
  const a = client(code), b = client(code), c = client(code);
  await Promise.all([a.open, b.open, c.open]);
  a.send({ t: 'hello', name: 'Ana', create: { mode: 3, timer: 0 } });
  await a.until(() => a.state);
  b.send({ t: 'hello', name: 'Ben' });
  await b.until(() => b.state);
  c.send({ t: 'hello', name: 'Cy' });
  await a.until(() => a.state.seats.every((s) => s.name && s.online));
  assert.deepEqual(a.state.seats.map((s) => s.name), ['Ana', 'Ben', 'Cy']);

  a.send({ t: 'start' });
  await a.until(() => a.state.phase === 'play');
  const byId = { [a.state.me.id]: a };
  await b.until(() => b.state.me); byId[b.state.me.id] = b;
  await c.until(() => c.state.me); byId[c.state.me.id] = c;

  let guard = 0;
  while (a.state.phase === 'play') {
    const s = a.state;
    const actor = byId[s.seats[s.game.turn].id];
    const act = G.randomAction(s.game);
    actor.send(s.game.phase === 'place' ? { t: 'place', ...act } : { t: 'turn', ...act });
    await a.until(() => a.state.seq > s.seq);
    if (++guard > 200) throw new Error('game did not end');
  }
  assert.equal(a.state.phase, 'over');
  assert.ok(a.state.game.end.winners.length >= 1);
  assert.deepEqual(a.errors, []);

  // Reconnecting with the saved token returns you to your seat.
  const seat = a.state.me.seats[0];
  a.ws.close();
  await b.until(() => !b.state.seats[seat].online);
  const again = client(code);
  await again.open;
  again.send({ t: 'hello', token: a.token });
  await again.until(() => again.state);
  assert.deepEqual(again.state.me.seats, [seat]);
  await b.until(() => b.state.seats[seat].online);
  for (const x of [b, c, again]) x.ws.close();
});
