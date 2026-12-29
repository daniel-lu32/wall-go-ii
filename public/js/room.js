// A game room: seats, names, turn timers and bots around one game. The same
// class runs on the server (one per room code) and in the browser for games
// on one device. Transport-agnostic: the host calls hello/act/tick and sends
// view(token) to each connection after every change.
import * as G from './engine.js';
import { botAction } from './bot.js';

export const CODE_RE = /^[A-Z0-9]{4,8}$/;
export const TIMERS = [0, 30, 60, 90, 120, 180];
export const BOT_DELAY = 900;
const LOG_MAX = 80;
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function randomId(n = 16, alphabet = 'abcdefghijkmnpqrstuvwxyz23456789') {
  const buf = new Uint8Array(n);
  crypto.getRandomValues(buf);
  let s = '';
  for (const b of buf) s += alphabet[b % alphabet.length];
  return s;
}

export const newCode = () => randomId(5, ALPHABET);

const cleanName = (v) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);

function shuffle(a) {
  const buf = new Uint32Array(a.length);
  crypto.getRandomValues(buf);
  for (let i = a.length - 1; i > 0; i--) {
    const j = buf[i] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export class Room {
  constructor(code, opt = {}) {
    this.code = code;
    this.mode = opt.mode === 2 ? 2 : 3;
    this.timer = TIMERS.includes(opt.timer) ? opt.timer : 90;
    this.local = !!opt.local;
    this.phase = 'lobby'; // lobby -> play -> over
    this.people = {};     // token -> { id, name }
    this.seats = Array.from({ length: this.mode }, () => ({ token: null, bot: false }));
    this.host = null;
    this.game = null;
    this.deadline = null;
    this.botAt = null;
    this.seq = 0;
    this.round = 0;
    this.log = [];
    this.touched = Date.now();
    this.online = new Set(); // tokens with a live connection; set by the host
  }

  static load(d) {
    const r = new Room(d.code);
    Object.assign(r, d);
    r.online = new Set();
    return r;
  }

  dump() {
    const { online, ...d } = this;
    return JSON.parse(JSON.stringify(d));
  }

  seatOf(token) {
    return this.seats.findIndex((s) => s.token === token);
  }

  // Join (or rejoin with a saved token). Returns the token to keep.
  hello(token, name) {
    let me = token && this.people[token];
    if (!me) {
      token = randomId(24);
      me = this.people[token] = { id: randomId(8), name: '' };
    }
    const nm = cleanName(name);
    if (nm) me.name = nm;
    if (!me.name) me.name = 'Player';
    if (!this.host) this.host = token;
    if (this.local) this.seats.forEach((s) => { s.token = token; });
    else if (this.phase === 'lobby' && this.seatOf(token) < 0) {
      const free = this.seats.find((s) => !s.token && !s.bot);
      if (free) free.token = token;
    }
    this.seq++;
    return token;
  }

  // Handle one message from a player. Returns an error string, or null.
  act(token, m, now = Date.now()) {
    if (!this.people[token]) return 'Join the room first';
    if (!m || typeof m.t !== 'string') return 'Bad message';
    let err;
    try {
      err = this.handle(token, m, now);
    } catch (e) {
      err = e.message || 'Something went wrong';
    }
    if (!err) {
      this.seq++;
      this.touched = now;
    }
    return err || null;
  }

  handle(token, m, now) {
    const lobby = this.phase === 'lobby';
    const seated = this.seatOf(token) >= 0;
    switch (m.t) {
      case 'name': {
        const nm = cleanName(m.name);
        if (!nm) return 'Pick a name';
        this.people[token].name = nm;
        return null;
      }
      case 'sit': {
        if (!lobby) return 'The game has started';
        const s = this.seats[m.seat];
        if (!s) return 'No such seat';
        if (s.token && s.token !== token && !this.local) return 'That seat is taken';
        if (!this.local) this.seats.forEach((x) => { if (x.token === token) x.token = null; });
        s.token = token;
        s.bot = false;
        return null;
      }
      case 'stand': {
        if (!lobby) return 'The game has started';
        const i = Number.isInteger(m.seat) ? m.seat : this.seatOf(token);
        const s = this.seats[i];
        if (!s || !s.token) return 'Nobody is in that seat';
        if (s.token !== token && this.online.has(s.token)) return 'Only they can leave that seat';
        s.token = null;
        return null;
      }
      case 'mode': {
        if (!lobby) return 'The game has started';
        const mode = m.mode === 2 ? 2 : 3;
        if (mode === this.mode) return null;
        this.mode = mode;
        if (mode === 2) this.seats.length = 2;
        else this.seats.push({ token: this.local ? this.host : null, bot: false });
        if (!this.local) {
          const free = this.seats.find((s) => !s.token && !s.bot);
          const waiting = Object.keys(this.people).find((t) => this.online.has(t) && this.seatOf(t) < 0);
          if (free && waiting) free.token = waiting;
        }
        return null;
      }
      case 'timer': {
        if (!lobby) return 'The game has started';
        if (!TIMERS.includes(m.timer)) return 'Unknown timer';
        this.timer = m.timer;
        return null;
      }
      case 'bot': {
        const s = this.seats[m.seat];
        if (!s) return 'No such seat';
        if (lobby) {
          if (this.local) { s.bot = !!m.on; return null; }
          if (m.on && s.token) return 'That seat is taken';
          s.bot = !!m.on;
          return null;
        }
        if (this.phase !== 'play') return 'No game in progress';
        if (m.on) {
          if (!this.local && s.token && this.online.has(s.token) && s.token !== token) return 'They are still here';
          if (!this.local && !seated) return 'Only players can do that';
          s.bot = true;
        } else {
          if (!this.local && s.token !== token) return 'Only that player can take the seat back';
          s.bot = false;
        }
        this.arm(now);
        return null;
      }
      case 'start': {
        if (!lobby) return 'Already playing';
        if (this.seats.some((s) => !s.token && !s.bot)) return 'Every seat needs a player or a bot';
        this.begin(now);
        return null;
      }
      case 'rematch': {
        if (this.phase !== 'over') return 'Finish this game first';
        if (!seated && !this.local) return 'Only players can start a rematch';
        if (this.seats.some((s) => !s.token && !s.bot)) return 'Every seat needs a player or a bot';
        this.begin(now);
        return null;
      }
      case 'lobby': {
        if (lobby) return null;
        if (!seated && !this.local) return 'Only players can do that';
        this.phase = 'lobby';
        this.game = null;
        this.log = [];
        this.arm(now);
        return null;
      }
      case 'place':
      case 'turn': {
        if (this.phase !== 'play') return 'No game in progress';
        const p = this.game.turn, s = this.seats[p];
        if (s.token !== token || s.bot) return 'Not your turn';
        if (m.t === 'place' && this.game.phase !== 'place') return 'Placing is over';
        if (m.t === 'turn' && this.game.phase !== 'move') return 'Still placing';
        const a = m.t === 'place'
          ? { kind: m.kind, cell: m.cell }
          : { piece: m.piece, to: m.to, cut: Number.isInteger(m.cut) ? m.cut : -1, wall: m.wall };
        this.apply(p, a, now, 'player');
        return null;
      }
      default:
        return 'Unknown message';
    }
  }

  begin(now) {
    const order = shuffle([...Array(this.mode).keys()]);
    this.game = G.newGame(this.mode, order);
    this.phase = 'play';
    this.round++;
    this.log = [{ type: 'start', order }];
    this.arm(now);
  }

  apply(p, a, now, how) {
    const before = this.game;
    const after = G.apply(before, p, a);
    this.game = after;
    const L = after.last;
    const k = before.pieces[L.piece].k;
    if (L.type === 'place') this.log.push({ type: 'place', p, k, to: L.to, how });
    else this.log.push({ type: 'move', p, k, from: L.from, to: L.to, cut: L.cut, wall: L.wall, how });
    for (const q of after.skipped) this.log.push({ type: 'skip', p: q });
    if (after.phase === 'over') {
      this.phase = 'over';
      this.log.push({ type: 'end', reason: after.end.reason, winners: after.end.winners });
    }
    if (this.log.length > LOG_MAX) this.log.splice(0, this.log.length - LOG_MAX);
    this.arm(now);
  }

  // Start the clock for whoever acts next: a short pause for a bot, the turn
  // timer for a person.
  arm(now) {
    this.deadline = null;
    this.botAt = null;
    if (this.phase !== 'play') return;
    const s = this.seats[this.game.turn];
    if (s.bot) this.botAt = now + BOT_DELAY;
    else if (this.timer) this.deadline = now + this.timer * 1000;
  }

  // Called when wake() comes due. Returns true if something changed.
  tick(now = Date.now()) {
    if (this.phase !== 'play') return false;
    const p = this.game.turn, s = this.seats[p];
    let a, how;
    if (s.bot && this.botAt && now >= this.botAt) {
      a = botAction(this.game);
      how = 'bot';
    } else if (!s.bot && this.deadline && now >= this.deadline) {
      a = G.randomAction(this.game);
      how = 'timeout';
    } else return false;
    this.apply(p, a, now, how);
    this.seq++;
    this.touched = now;
    return true;
  }

  wake() {
    const t = [this.deadline, this.botAt].filter((x) => x);
    return t.length ? Math.min(...t) : null;
  }

  view(token, now = Date.now()) {
    const me = this.people[token];
    const person = (t) => (t && this.people[t]) || null;
    return {
      t: 'state',
      seq: this.seq,
      now,
      code: this.code,
      mode: this.mode,
      timer: this.timer,
      local: this.local,
      phase: this.phase,
      round: this.round,
      seats: this.seats.map((s) => ({
        name: person(s.token)?.name ?? null,
        id: person(s.token)?.id ?? null,
        bot: s.bot,
        online: !!s.token && this.online.has(s.token),
        empty: !s.token && !s.bot,
      })),
      watchers: Object.keys(this.people)
        .filter((t) => this.online.has(t) && this.seatOf(t) < 0)
        .map((t) => this.people[t].name),
      me: me
        ? {
            id: me.id,
            name: me.name,
            host: token === this.host,
            seats: this.seats.map((s, i) => (s.token === token ? i : -1)).filter((i) => i >= 0),
          }
        : null,
      game: this.game,
      deadline: this.deadline,
      log: this.log,
    };
  }
}
