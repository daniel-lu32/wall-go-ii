// Hedgerow rules engine. Pure functions over plain JSON state, shared by the
// browser, the Node server and the Cloudflare Worker.
//
// Board: 7x7 plots, rows 1-7 top to bottom, columns A-G left to right.
// Cell index = row * 7 + col. The 84 inner edges are numbered:
//   0..41  horizontal hedges, between (r,c) and (r+1,c): r*7 + c
//   42..83 vertical hedges,   between (r,c) and (r,c+1): 42 + r*6 + c
// walls[e] holds the player who planted hedge e, or -1 when the edge is open.
// Pieces: kind 'S' (square, the hare) and 'R' (round, the hedgehog).

export const SIZE = 7;
export const CELLS = SIZE * SIZE;
export const EDGES = 2 * SIZE * (SIZE - 1);
const H_EDGES = SIZE * (SIZE - 1);
const DR = [-1, 0, 1, 0]; // directions: 0 north, 1 east, 2 south, 3 west
const DC = [0, 1, 0, -1];

export const rowOf = (i) => Math.floor(i / SIZE);
export const colOf = (i) => i % SIZE;
export const cellAt = (r, c) => r * SIZE + c;
export const cellName = (i) => 'ABCDEFG'[colOf(i)] + (rowOf(i) + 1);

// Neighbouring cell in direction d, or -1 off the board.
export function step(cell, d) {
  const r = rowOf(cell) + DR[d], c = colOf(cell) + DC[d];
  return r >= 0 && r < SIZE && c >= 0 && c < SIZE ? cellAt(r, c) : -1;
}

// Edge on side d of a cell, or -1 when that side is the board's border.
export function edgeOf(cell, d) {
  const r = rowOf(cell), c = colOf(cell);
  if (d === 0) return r > 0 ? (r - 1) * SIZE + c : -1;
  if (d === 2) return r < SIZE - 1 ? r * SIZE + c : -1;
  if (d === 3) return c > 0 ? H_EDGES + r * (SIZE - 1) + c - 1 : -1;
  return c < SIZE - 1 ? H_EDGES + r * (SIZE - 1) + c : -1;
}

export function edgeBetween(a, b) {
  for (let d = 0; d < 4; d++) if (step(a, d) === b) return edgeOf(a, d);
  return -1;
}

// The two cells an edge separates.
export function edgeCells(e) {
  if (e < H_EDGES) return [e, e + SIZE];
  const k = e - H_EDGES, r = Math.floor(k / (SIZE - 1)), c = k % (SIZE - 1);
  return [cellAt(r, c), cellAt(r, c + 1)];
}

export const isHorizontal = (e) => e < H_EDGES;

// Side (0-3) of `cell` that edge e lies on, or -1.
export function sideOf(cell, e) {
  for (let d = 0; d < 4; d++) if (edgeOf(cell, d) === e) return d;
  return -1;
}

const clone = (s) => JSON.parse(JSON.stringify(s));

// Fixed hedgehog squares in the 2-player game: B2 + F6 for the first player,
// F2 + B6 for the second.
export const TWO_PLAYER_ROUNDS = [[cellAt(1, 1), cellAt(5, 5)], [cellAt(1, 5), cellAt(5, 1)]];

// order: the players (0..n-1) in turn order. Player numbers double as seat
// colours, so order decides who goes first without changing anyone's colour.
export function newGame(n, order) {
  if (n !== 2 && n !== 3) throw new Error('2 or 3 players');
  order = order ? order.slice() : [...Array(n).keys()];
  if (order.length !== n || [...order].sort().some((p, i) => p !== i)) throw new Error('bad order');
  const pieces = [];
  let seq;
  if (n === 3) {
    for (let p = 0; p < 3; p++) pieces.push({ p, k: 'S', c: -1 }, { p, k: 'R', c: -1 });
    seq = [order[0], order[1], order[2], order[2], order[1], order[0]];
  } else {
    order.forEach((p, i) => {
      for (const c of TWO_PLAYER_ROUNDS[i]) pieces.push({ p, k: 'R', c });
    });
    for (const p of order) pieces.push({ p, k: 'S', c: -1 }, { p, k: 'S', c: -1 });
    seq = [order[0], order[1], order[1], order[0]];
  }
  return {
    n, order, seq,
    walls: Array(EDGES).fill(-1),
    cuts: [],                       // edges whose hedge was cut with shears
    pieces,
    shears: Array(n).fill(n === 3 ? 1 : 0),
    phase: 'place',                 // place -> move -> over
    step: 0,                        // index into seq while placing
    turn: seq[0],                   // player to act
    moves: 0,
    last: null,
    skipped: [],
    end: null,
  };
}

export function occupancy(s) {
  const occ = Array(CELLS).fill(-1);
  s.pieces.forEach((pc, i) => { if (pc.c >= 0) occ[pc.c] = i; });
  return occ;
}

// Kinds still waiting to be placed by player p.
export function handOf(s, p) {
  const kinds = [];
  for (const pc of s.pieces) if (pc.p === p && pc.c < 0 && !kinds.includes(pc.k)) kinds.push(pc.k);
  return kinds;
}

export function emptyCells(s) {
  const occ = occupancy(s);
  return occ.map((v, i) => (v < 0 ? i : -1)).filter((i) => i >= 0);
}

export function place(s, p, kind, cell) {
  if (s.phase !== 'place') throw new Error('Not the placing phase');
  if (s.turn !== p) throw new Error('Not your turn');
  if (!Number.isInteger(cell) || cell < 0 || cell >= CELLS) throw new Error('No such plot');
  if (occupancy(s)[cell] >= 0) throw new Error('That plot is taken');
  const i = s.pieces.findIndex((pc) => pc.p === p && pc.k === kind && pc.c < 0);
  if (i < 0) throw new Error('No such piece in hand');
  const n = clone(s);
  n.pieces[i].c = cell;
  n.last = { type: 'place', p, piece: i, to: cell };
  n.skipped = [];
  n.step++;
  if (n.step < n.seq.length) n.turn = n.seq[n.step];
  else {
    n.phase = 'move';
    n.turn = n.order[0];
    advance(n, true);
  }
  return n;
}

// Every path a piece may try from `from`, as cell lists including the start.
// Square: 1 or 2 straight. Round: 1, or 1 then a quarter turn for 1 more.
function pathsFrom(kind, from) {
  const out = [];
  for (let d = 0; d < 4; d++) {
    const a = step(from, d);
    if (a < 0) continue;
    out.push([from, a]);
    if (kind === 'S') {
      const b = step(a, d);
      if (b >= 0) out.push([from, a, b]);
    } else {
      for (const d2 of [(d + 1) % 4, (d + 3) % 4]) {
        const b = step(a, d2);
        if (b >= 0) out.push([from, a, b]);
      }
    }
  }
  return out;
}

// Legal destinations for piece i: [{to, path, cuts}]. A destination reachable
// without crossing a hedge has a path and no cuts. One reachable only by
// cutting a single hedge (3-player shears) has path null and cuts: [{edge, path}].
export function movesOf(s, i, occ = occupancy(s)) {
  const pc = s.pieces[i];
  if (!pc || pc.c < 0 || s.phase !== 'move') return [];
  const canCut = s.shears[pc.p] > 0;
  const by = new Map();
  for (const path of pathsFrom(pc.k, pc.c)) {
    let cut = -1, ok = true;
    for (let j = 1; j < path.length && ok; j++) {
      if (occ[path[j]] >= 0) ok = false;
      else if (s.walls[edgeBetween(path[j - 1], path[j])] >= 0) {
        if (cut >= 0 || !canCut) ok = false;
        else cut = edgeBetween(path[j - 1], path[j]);
      }
    }
    if (!ok) continue;
    const to = path[path.length - 1];
    let m = by.get(to);
    if (!m) by.set(to, (m = { to, path: null, cuts: [] }));
    if (cut < 0) { if (!m.path) m.path = path; }
    else if (!m.cuts.some((x) => x.edge === cut)) m.cuts.push({ edge: cut, path });
  }
  return [...by.values()].map((m) => (m.path ? { to: m.to, path: m.path, cuts: [] } : m));
}

export function hasMoves(s, p) {
  const occ = occupancy(s);
  return s.pieces.some((pc, i) => pc.p === p && movesOf(s, i, occ).length > 0);
}

// Open sides of `to` where a hedge may be planted after arriving there.
// The hedge cut on the way (if any) counts as open again.
export function wallSlots(s, to, cut = -1) {
  const out = [];
  for (let d = 0; d < 4; d++) {
    const e = edgeOf(to, d);
    if (e >= 0 && (s.walls[e] < 0 || e === cut)) out.push(e);
  }
  return out;
}

// A full turn: move piece to `to` (cutting `cut` if needed), then plant `wall`.
export function play(s, p, a) {
  if (s.phase !== 'move') throw new Error('Not the moving phase');
  if (s.turn !== p) throw new Error('Not your turn');
  const { piece, to } = a;
  const cut = Number.isInteger(a.cut) ? a.cut : -1;
  const pc = s.pieces[piece];
  if (!pc || pc.p !== p) throw new Error('Not your piece');
  const mv = movesOf(s, piece).find((m) => m.to === to);
  if (!mv) throw new Error('That piece cannot reach there');
  let path;
  if (mv.path) {
    if (cut >= 0) throw new Error('No hedge needs cutting');
    path = mv.path;
  } else {
    const opt = mv.cuts.find((o) => o.edge === cut);
    if (!opt) throw new Error('Choose a hedge to cut');
    path = opt.path;
  }
  if (!wallSlots(s, to, cut).includes(a.wall)) throw new Error('Plant the hedge on an open side of the moved piece');
  const n = clone(s);
  n.pieces[piece].c = to;
  if (cut >= 0) {
    n.walls[cut] = -1;
    n.shears[p]--;
    n.cuts.push(cut);
  }
  n.walls[a.wall] = p;
  n.moves++;
  n.last = { type: 'move', p, piece, from: pc.c, to, path, cut, wall: a.wall };
  n.skipped = [];
  const reg = regions(n);
  if (separated(reg)) finish(n, 'separated', reg);
  else advance(n, false);
  return n;
}

// Hand the turn to the next player in order who can move, skipping stuck
// players. If nobody can move the game ends.
function advance(s, includeCurrent) {
  const k = s.order.indexOf(s.turn);
  for (let i = includeCurrent ? 0 : 1; i <= s.n; i++) {
    const p = s.order[(k + i) % s.n];
    if (hasMoves(s, p)) { s.turn = p; return; }
    if (!s.skipped.includes(p)) s.skipped.push(p);
  }
  finish(s, 'stalemate', regions(s));
}

// Connected areas of plots, joined wherever no hedge stands between them.
export function regions(s) {
  const id = Array(CELLS).fill(-1);
  const list = [];
  for (let c0 = 0; c0 < CELLS; c0++) {
    if (id[c0] >= 0) continue;
    const reg = { cells: [], players: [], pieces: [] };
    const stack = [c0];
    id[c0] = list.length;
    while (stack.length) {
      const c = stack.pop();
      reg.cells.push(c);
      for (let d = 0; d < 4; d++) {
        const nb = step(c, d);
        if (nb < 0 || id[nb] >= 0 || s.walls[edgeOf(c, d)] >= 0) continue;
        id[nb] = list.length;
        stack.push(nb);
      }
    }
    list.push(reg);
  }
  s.pieces.forEach((pc, i) => {
    if (pc.c < 0) return;
    const reg = list[id[pc.c]];
    reg.pieces.push(i);
    if (!reg.players.includes(pc.p)) reg.players.push(pc.p);
  });
  return { id, list };
}

// True when no area holds pieces of more than one player.
export function separated(reg) {
  return reg.list.every((r) => r.players.length <= 1);
}

// Areas each player holds alone. With final=true (a game that ended because
// nobody could move), each locked piece in a shared area scores its own plot.
export function scores(s, reg = regions(s), final = false) {
  const out = Array.from({ length: s.n }, (_, p) => ({ p, total: 0, largest: 0, areas: [] }));
  for (const r of reg.list) {
    if (r.players.length === 1) {
      const x = out[r.players[0]];
      x.total += r.cells.length;
      x.largest = Math.max(x.largest, r.cells.length);
      x.areas.push(r.cells.length);
    } else if (r.players.length > 1 && final) {
      for (const i of r.pieces) {
        const x = out[s.pieces[i].p];
        x.total += 1;
        x.largest = Math.max(x.largest, 1);
        x.areas.push(1);
      }
    }
  }
  for (const x of out) x.areas.sort((a, b) => b - a);
  return out;
}

// Highest total wins; a tie goes to the larger single area; then it's shared.
export function rank(list) {
  const sorted = list.slice().sort((a, b) => b.total - a.total || b.largest - a.largest);
  const top = sorted[0];
  const winners = sorted.filter((x) => x.total === top.total && x.largest === top.largest).map((x) => x.p);
  return { sorted, winners };
}

function finish(s, reason, reg) {
  s.phase = 'over';
  const sc = scores(s, reg, reason === 'stalemate');
  s.end = { reason, scores: sc, winners: rank(sc).winners };
}

// Every full turn available to the current player. Each move's wall choices
// are expanded, so the list can be long (up to ~130 in the 2-player game).
export function allTurns(s) {
  const p = s.turn, occ = occupancy(s), out = [];
  s.pieces.forEach((pc, i) => {
    if (pc.p !== p) return;
    for (const m of movesOf(s, i, occ)) {
      const opts = m.path ? [-1] : m.cuts.map((o) => o.edge);
      for (const cut of opts) for (const wall of wallSlots(s, m.to, cut)) out.push({ piece: i, to: m.to, cut, wall });
    }
  });
  return out;
}

const pick = (arr, rnd) => arr[Math.floor(rnd() * arr.length)];

// What a timed-out player gets: a random move that needs no shears if there is
// one, then a random hedge. During placement, a random piece on a random plot.
export function randomAction(s, rnd = Math.random) {
  const p = s.turn;
  if (s.phase === 'place') return { kind: pick(handOf(s, p), rnd), cell: pick(emptyCells(s), rnd) };
  const occ = occupancy(s), plain = [], cutting = [];
  s.pieces.forEach((pc, i) => {
    if (pc.p !== p) return;
    for (const m of movesOf(s, i, occ)) {
      if (m.path) plain.push({ piece: i, to: m.to, cut: -1 });
      else for (const o of m.cuts) cutting.push({ piece: i, to: m.to, cut: o.edge });
    }
  });
  const a = pick(plain.length ? plain : cutting, rnd);
  a.wall = pick(wallSlots(s, a.to, a.cut), rnd);
  return a;
}

// Apply either kind of action for the current player.
export function apply(s, p, a) {
  return s.phase === 'place' ? place(s, p, a.kind, a.cell) : play(s, p, a);
}
