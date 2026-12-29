// A casual computer player. It scores each candidate turn with a fast
// territory estimate (which plots each player can reach first), then checks
// the most promising few against the next player's best reply.
import { CELLS, step, edgeOf, allTurns, emptyCells, handOf } from './engine.js';

const NB = new Int8Array(CELLS * 4);
const ED = new Int8Array(CELLS * 4);
for (let c = 0; c < CELLS; c++) {
  for (let d = 0; d < 4; d++) {
    NB[c * 4 + d] = step(c, d);
    ED[c * 4 + d] = edgeOf(c, d);
  }
}

const INF = 99;
const dist = new Uint8Array(3 * CELLS);
const queue = new Int8Array(CELLS);
const label = new Int8Array(CELLS);
const regPlayers = new Uint8Array(CELLS); // bitmask of players per region
const regSize = new Uint8Array(CELLS);
const regPieces = new Uint8Array(CELLS);

// Territory estimate for every player. Returns { sep, doom, val, tot, big }:
// sep = the game would be over (no shared area), tot/big = final totals then.
// doom = some shared area is packed full, so no hedge can ever split it: the
// game can then only end when nobody can move, by which time every area has
// worn down to a plot or two and the scores come out level.
function evaluate(walls, cells, owners, n, shears) {
  dist.fill(INF);
  for (let p = 0; p < n; p++) {
    const base = p * CELLS;
    let h = 0, t = 0;
    for (let i = 0; i < cells.length; i++) {
      if (owners[i] === p && cells[i] >= 0 && dist[base + cells[i]] === INF) {
        dist[base + cells[i]] = 0;
        queue[t++] = cells[i];
      }
    }
    while (h < t) {
      const c = queue[h++], nd = dist[base + c] + 1;
      for (let d = 0; d < 4; d++) {
        const nb = NB[c * 4 + d];
        if (nb < 0 || walls[ED[c * 4 + d]] >= 0 || dist[base + nb] <= nd) continue;
        dist[base + nb] = nd;
        queue[t++] = nb;
      }
    }
  }
  // Areas: label connected plots, note which players stand in each.
  label.fill(-1);
  let regions = 0;
  for (let c0 = 0; c0 < CELLS; c0++) {
    if (label[c0] >= 0) continue;
    let h = 0, t = 0;
    label[c0] = regions;
    queue[t++] = c0;
    while (h < t) {
      const c = queue[h++];
      for (let d = 0; d < 4; d++) {
        const nb = NB[c * 4 + d];
        if (nb < 0 || label[nb] >= 0 || walls[ED[c * 4 + d]] >= 0) continue;
        label[nb] = regions;
        queue[t++] = nb;
      }
    }
    regSize[regions] = t;
    regPlayers[regions] = 0;
    regPieces[regions] = 0;
    regions++;
  }
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] < 0) continue;
    const r = label[cells[i]];
    regPlayers[r] |= 1 << owners[i];
    regPieces[r]++;
  }
  let sep = true, doom = false;
  for (let r = 0; r < regions; r++) {
    const m = regPlayers[r];
    if (!(m & (m - 1))) continue;
    sep = false;
    if (regPieces[r] === regSize[r]) {
      let canCut = false;
      for (let p = 0; p < n; p++) if (m & (1 << p) && shears[p] > 0) canCut = true;
      if (!canCut) doom = true;
    }
  }
  const val = [0, 0, 0], tot = [0, 0, 0], big = [0, 0, 0];
  if (sep) {
    for (let r = 0; r < regions; r++) {
      const m = regPlayers[r];
      if (!m) continue;
      const p = m === 1 ? 0 : m === 2 ? 1 : 2;
      tot[p] += regSize[r];
      if (regSize[r] > big[p]) big[p] = regSize[r];
    }
    return { sep, doom, val, tot, big };
  }
  if (doom) return { sep, doom, val, tot, big };
  for (let c = 0; c < CELLS; c++) {
    let best = INF, who = -1, tie = false;
    for (let p = 0; p < n; p++) {
      const x = dist[p * CELLS + c];
      if (x < best) { best = x; who = p; tie = false; }
      else if (x === best && x < INF) tie = true;
    }
    if (who < 0) continue;
    if (tie) {
      for (let p = 0; p < n; p++) if (dist[p * CELLS + c] === best) val[p] += 0.4;
      continue;
    }
    const m = regPlayers[label[c]];
    val[who] += m === 1 << who ? 1.3 : 1; // plots already walled in count extra
  }
  return { sep, doom, val, tot, big };
}

// One number from player me's point of view: positive is good for me.
function worth(ev, me, n) {
  let other = -Infinity;
  if (ev.sep) {
    let best = -1, bestBig = -1, winners = 0;
    for (let p = 0; p < n; p++) {
      if (p !== me) other = Math.max(other, ev.tot[p]);
      if (ev.tot[p] > best || (ev.tot[p] === best && ev.big[p] > bestBig)) { best = ev.tot[p]; bestBig = ev.big[p]; }
    }
    for (let p = 0; p < n; p++) if (ev.tot[p] === best && ev.big[p] === bestBig) winners++;
    const won = ev.tot[me] === best && ev.big[me] === bestBig;
    const margin = ev.tot[me] - other;
    return (won ? (winners === 1 ? 1000 : 300) : -1000) + margin * 10;
  }
  if (ev.doom) return 0;
  for (let p = 0; p < n; p++) if (p !== me) other = Math.max(other, ev.val[p]);
  return ev.val[me] - other;
}

function scratch(s) {
  return {
    walls: s.walls.slice(),
    cells: s.pieces.map((pc) => pc.c),
    owners: s.pieces.map((pc) => pc.p),
    shears: s.shears.slice(),
  };
}

function tryTurn(x, a, p, n) {
  const from = x.cells[a.piece];
  x.cells[a.piece] = a.to;
  const oldCut = a.cut >= 0 ? x.walls[a.cut] : -1;
  if (a.cut >= 0) x.walls[a.cut] = -1;
  const oldWall = x.walls[a.wall];
  x.walls[a.wall] = p;
  if (a.cut >= 0) x.shears[p]--;
  const ev = evaluate(x.walls, x.cells, x.owners, n, x.shears);
  return {
    ev,
    undo() {
      if (a.cut >= 0) x.shears[p]++;
      x.walls[a.wall] = oldWall;
      if (a.cut >= 0) x.walls[a.cut] = oldCut;
      x.cells[a.piece] = from;
    },
  };
}

const SHEARS_COST = 2.5;

export function botAction(s, rnd = Math.random) {
  const me = s.turn, n = s.n;
  const x = scratch(s);

  if (s.phase === 'place') {
    let best = null, bestV = -Infinity;
    const kinds = handOf(s, me);
    const pi = s.pieces.findIndex((pc) => pc.p === me && pc.c < 0 && pc.k === kinds[0]);
    for (const cell of emptyCells(s)) {
      x.cells[pi] = cell;
      const v = worth(evaluate(x.walls, x.cells, x.owners, n, x.shears), me, n) + rnd() * 1.5;
      if (v > bestV) { bestV = v; best = cell; }
    }
    // Pick the kind at random when both are still in hand.
    return { kind: kinds[Math.floor(rnd() * kinds.length)], cell: best };
  }

  const turns = allTurns(s);
  if (!turns.length) return null;
  const scored = turns.map((a) => {
    const t = tryTurn(x, a, me, n);
    const v = worth(t.ev, me, n) - (a.cut >= 0 ? SHEARS_COST : 0) + rnd() * 0.35;
    t.undo();
    return { a, v, sep: t.ev.sep };
  });
  scored.sort((a, b) => b.v - a.v);

  // Look one reply ahead for the best few candidates.
  const next = s.order[(s.order.indexOf(me) + 1) % n];
  const K = Math.min(scored.length, n === 2 ? 8 : 6);
  let best = scored[0], bestV = -Infinity;
  for (let k = 0; k < K; k++) {
    const c = scored[k];
    if (c.sep) { if (c.v > bestV) { bestV = c.v; best = c; } continue; }
    const t = tryTurn(x, c.a, me, n);
    const s2 = {
      ...s,
      walls: x.walls.slice(),
      pieces: s.pieces.map((pc, i) => ({ ...pc, c: x.cells[i] })),
      shears: s.shears.map((v, p) => (p === me && c.a.cut >= 0 ? v - 1 : v)),
      turn: next,
    };
    t.undo();
    const replies = allTurns(s2);
    let worst = c.v;
    if (replies.length) {
      const y = scratch(s2);
      let theirBest = -Infinity, mine = c.v;
      for (const r of replies) {
        const u = tryTurn(y, r, next, n);
        const theirs = worth(u.ev, next, n) - (r.cut >= 0 ? SHEARS_COST : 0);
        if (theirs > theirBest) { theirBest = theirs; mine = worth(u.ev, me, n); }
        u.undo();
      }
      worst = mine - (c.a.cut >= 0 ? SHEARS_COST : 0) + rnd() * 0.35;
    }
    if (worst > bestV) { bestV = worst; best = c; }
  }
  return best.a;
}
