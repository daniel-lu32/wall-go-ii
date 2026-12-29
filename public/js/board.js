// The garden board: an SVG drawing of plots, gravel paths, hedges and pieces,
// with the clicks, taps and keys that turn into placements and turns.
import * as G from './engine.js';

const NS = 'http://www.w3.org/2000/svg';
const S = 100;   // plot size
const GAP = 18;  // gravel path between plots (where hedges grow)
const T = 24;    // hedge thickness
const M = 46;    // margin for the stone terrace and coordinates
const INNER = G.SIZE * S + (G.SIZE + 1) * GAP;
export const W = INNER + 2 * M;

const motionOK = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;
const cellX = (c) => M + GAP + c * (S + GAP);
const cellY = (r) => M + GAP + r * (S + GAP);
export const center = (cell) => [cellX(G.colOf(cell)) + S / 2, cellY(G.rowOf(cell)) + S / 2];

function edgeBox(e) {
  const [a] = G.edgeCells(e);
  const r = G.rowOf(a), c = G.colOf(a);
  return G.isHorizontal(e)
    ? { x: cellX(c) - GAP / 2, y: cellY(r) + S + GAP / 2 - T / 2, w: S + GAP, h: T, hz: true }
    : { x: cellX(c) + S + GAP / 2 - T / 2, y: cellY(r) - GAP / 2, w: T, h: S + GAP, hz: false };
}
const edgeMid = (e) => { const b = edgeBox(e); return [b.x + b.w / 2, b.y + b.h / 2]; };

function el(tag, attrs = {}, parent) {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(n);
  return n;
}

// ---------- shared drawing pieces (defs live once per page) ----------

function hogPath() {
  const cx = -4, cy = 8, pts = [], N = 8;
  const a0 = (200 * Math.PI) / 180, a1 = (30 * Math.PI) / 180;
  for (let i = 0; i <= 2 * N; i++) {
    const a = a0 + ((a1 - a0) * i) / (2 * N), r = i % 2 ? 22 : 14.5;
    pts.push([cx + r * Math.cos(a), cy - r * Math.sin(a)]);
  }
  const f = (p) => p.map((v) => v.toFixed(1)).join(' ');
  return `M${pts.map(f).join('L')}Q18 -1 24.5 9.5Q20 16 9 16L-13 16Q-18 16 ${f(pts[0])}Z`;
}

const HARE = `<g class="ico" transform="translate(0 3)">
  <ellipse cx="-8" cy="-14" rx="5.4" ry="13.5" transform="rotate(-11 -8 -14)"/>
  <ellipse cx="8" cy="-14" rx="5.4" ry="13.5" transform="rotate(11 8 -14)"/>
  <ellipse cx="0" cy="6" rx="14.5" ry="12.5"/></g>
  <g class="ico-d" transform="translate(0 3)">
  <ellipse cx="-8" cy="-13" rx="2.2" ry="8.5" transform="rotate(-11 -8 -13)"/>
  <ellipse cx="8" cy="-13" rx="2.2" ry="8.5" transform="rotate(11 8 -13)"/>
  <circle cx="-5.6" cy="4" r="2.2"/><circle cx="5.6" cy="4" r="2.2"/>
  <path d="M-2.6 9.4h5.2l-2.6 2.9z"/></g>`;

const HOG = `<g class="ico" transform="translate(1 -1)"><path d="${hogPath()}"/>
  <ellipse cx="-7" cy="17" rx="3.4" ry="2.4"/><ellipse cx="6" cy="17" rx="3.4" ry="2.4"/></g>
  <g class="ico-d" transform="translate(1 -1)"><circle cx="12.5" cy="5.5" r="2.3"/><circle cx="24" cy="9.4" r="2.5"/></g>`;

export function tokenMarkup(kind, p, extra = '') {
  const body = kind === 'S'
    ? `<rect class="t-body" x="-32" y="-32" width="64" height="64" rx="16" fill="url(#tok-p${p})"/><rect class="t-rim" x="-28.5" y="-28.5" width="57" height="57" rx="13"/>`
    : `<circle class="t-body" r="34" fill="url(#tok-p${p})"/><circle class="t-rim" r="30.5"/>`;
  return `<g class="tok p${p} ${extra}">${body}${kind === 'S' ? HARE : HOG}</g>`;
}

export const SCISSORS = `<g class="scissors"><circle cx="-5.5" cy="7" r="4.2"/><circle cx="5.5" cy="7" r="4.2"/><path d="M-2.8 3.6L7.5 -10M2.8 3.6L-7.5 -10"/></g>`;

export function ensureDefs() {
  if (document.getElementById('hedgerow-defs')) return;
  const svg = el('svg', { id: 'hedgerow-defs', width: 0, height: 0, 'aria-hidden': 'true' });
  svg.style.position = 'absolute';
  const grads = [0, 1, 2].map((p) => `
    <radialGradient id="tok-p${p}" cx="36%" cy="30%" r="78%">
      <stop offset="0" style="stop-color:var(--p${p}-hi)"/><stop offset=".55" style="stop-color:var(--p${p})"/><stop offset="1" style="stop-color:var(--p${p}-lo)"/>
    </radialGradient>`).join('');
  const petals = [0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-4.6" rx="3.3" ry="4.2" transform="rotate(${a})"/>`).join('');
  svg.innerHTML = `<defs>${grads}
    <pattern id="lawn" patternUnits="userSpaceOnUse" width="40" height="40" patternTransform="rotate(45)">
      <rect width="40" height="40" class="lawn-a"/><rect width="20" height="40" class="lawn-b"/></pattern>
    <pattern id="gravel" patternUnits="userSpaceOnUse" width="18" height="18">
      <rect width="18" height="18" class="gravel-a"/><circle cx="4" cy="5" r="1.6" class="gravel-b"/><circle cx="13" cy="11" r="1.3" class="gravel-c"/><circle cx="8" cy="15" r="1.1" class="gravel-b"/><circle cx="15" cy="3" r="1" class="gravel-c"/></pattern>
    <pattern id="leaf" patternUnits="userSpaceOnUse" width="15" height="15">
      <circle cx="3" cy="4" r="3.4" class="leaf-a"/><circle cx="10.5" cy="9.5" r="3.8" class="leaf-a"/><circle cx="12" cy="2" r="2.2" class="leaf-b"/><circle cx="4" cy="12" r="2.4" class="leaf-b"/></pattern>
    <symbol id="flower" viewBox="-10 -10 20 20" overflow="visible"><g class="petals">${petals}</g><circle r="2.7" class="flower-c"/></symbol>
  </defs>`;
  document.body.prepend(svg);
}

function hash(a, b) {
  let x = (a * 374761393 + b * 668265263) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

// Spots on a plot where flowers grow, away from the middle where pieces stand.
function flowerSpots(cell) {
  const base = [[20, 20], [80, 22], [22, 80], [79, 79], [50, 13], [13, 50], [87, 51], [51, 88]];
  const k = Math.floor(hash(cell, 7) * base.length);
  return base.map((_, i) => base[(i + k) % base.length]).map(([x, y], i) => [
    x + (hash(cell, i) - 0.5) * 10, y + (hash(cell, i + 20) - 0.5) * 10, 0.85 + hash(cell, i + 40) * 0.5,
  ]);
}

// ---------- the board ----------

export class Board {
  constructor(svg, opt = {}) {
    ensureDefs();
    this.svg = svg;
    this.interactive = !!opt.interactive;
    this.on = opt; // onPlace(kind, cell), onTurn(turn), onChange(), onSay(text)
    this.game = null;
    this.key = '';
    this.round = null;
    this.mine = [];
    this.pos = [];
    this.wallShown = Array(G.EDGES).fill(-1);
    this.ui = this.freshUi();
    this.cursor = G.cellAt(3, 3);
    this.build();
    if (this.interactive) this.bind();
  }

  freshUi() {
    return { mode: 'idle', sel: -1, dest: -1, cut: -1, path: null, move: null, slots: [], hover: -1, preview: -1, armed: -1, wall: -1, kind: null };
  }

  build() {
    const svg = this.svg;
    svg.setAttribute('viewBox', `0 0 ${W} ${W}`);
    svg.innerHTML = '';
    el('rect', { x: 4, y: 4, width: W - 8, height: W - 8, rx: 30, class: 'terrace' }, svg);
    el('rect', { x: 10, y: 10, width: W - 20, height: W - 20, rx: 25, class: 'terrace-line' }, svg);
    const labels = el('g', { class: 'coords', 'aria-hidden': 'true' }, svg);
    for (let i = 0; i < G.SIZE; i++) {
      const mid = cellX(i) + S / 2;
      for (const y of [M / 2 + 7, W - M / 2 + 7]) el('text', { x: mid, y }, labels).textContent = 'ABCDEFG'[i];
      for (const x of [M / 2, W - M / 2]) el('text', { x, y: cellY(i) + S / 2 + 7 }, labels).textContent = i + 1;
    }
    el('rect', { x: M, y: M, width: INNER, height: INNER, rx: 14, fill: 'url(#gravel)', class: 'gravel' }, svg);
    this.gPlots = el('g', { class: 'plots' }, svg);
    this.plots = [];
    for (let i = 0; i < G.CELLS; i++) {
      const x = cellX(G.colOf(i)), y = cellY(G.rowOf(i));
      const g = el('g', { class: 'plot' }, this.gPlots);
      el('rect', { x, y: y + 3, width: S, height: S, rx: 11, class: 'plot-shadow' }, g);
      el('rect', { x, y, width: S, height: S, rx: 11, fill: 'url(#lawn)', class: 'plot-lawn' }, g);
      el('rect', { x, y, width: S, height: S, rx: 11, class: 'plot-own' }, g);
      el('rect', { x, y, width: S, height: S, rx: 11, class: 'plot-fallow' }, g);
      const fl = el('g', { class: 'flowers' }, g);
      // Each flower grows from its own centre: the CSS scale acts on an inner
      // group whose origin is the flower's middle.
      flowerSpots(i).forEach(([fx, fy, sc], k) => {
        const at = el('g', { transform: `translate(${(x + fx).toFixed(1)} ${(y + fy).toFixed(1)})` }, fl);
        const w = 14 * sc;
        el('use', { href: '#flower', x: -w / 2, y: -w / 2, width: w, height: w }, el('g', { class: 'fl fl' + k }, at));
      });
      this.plots.push(g);
    }
    // The garden's own border hedge.
    const border = el('g', { class: 'hedge border' }, svg);
    const bo = M + GAP / 2, bt = T + 4, len = INNER - GAP;
    for (const [x, y, w, h] of [[bo - bt / 2, bo - bt / 2, len + bt, bt], [bo - bt / 2, bo + len - bt / 2, len + bt, bt],
      [bo - bt / 2, bo - bt / 2, bt, len + bt], [bo + len - bt / 2, bo - bt / 2, bt, len + bt]]) {
      el('rect', { x, y: y + 5, width: w, height: h, rx: bt / 2, class: 'h-shadow' }, border);
    }
    for (const [x, y, w, h, hz] of [[bo - bt / 2, bo - bt / 2, len + bt, bt, 1], [bo - bt / 2, bo + len - bt / 2, len + bt, bt, 1],
      [bo - bt / 2, bo - bt / 2, bt, len + bt, 0], [bo + len - bt / 2, bo - bt / 2, bt, len + bt, 0]]) {
      el('rect', { x, y, width: w, height: h, rx: bt / 2, class: 'h-body' }, border);
      el('rect', { x, y, width: w, height: h, rx: bt / 2, fill: 'url(#leaf)', class: 'h-tex' }, border);
      el('rect', hz ? { x: x + 6, y: y + 3, width: w - 12, height: bt * 0.36, rx: bt * 0.18, class: 'h-hi' }
        : { x: x + 3, y: y + 6, width: bt * 0.36, height: h - 12, rx: bt * 0.18, class: 'h-hi' }, border);
    }
    this.gStumps = el('g', { class: 'stumps' }, svg);
    this.gTrail = el('g', { class: 'trail' }, svg);
    this.gHedges = el('g', { class: 'hedges' }, svg);
    this.hedges = [];
    for (let e = 0; e < G.EDGES; e++) {
      const b = edgeBox(e);
      const g = el('g', { class: `hedge ${b.hz ? 'hz' : 'vt'} off` }, this.gHedges);
      el('rect', { x: b.x, y: b.y + 5, width: b.w, height: b.h, rx: T / 2, class: 'h-shadow' }, g);
      el('rect', { x: b.x, y: b.y, width: b.w, height: b.h, rx: T / 2, class: 'h-body' }, g);
      el('rect', { x: b.x, y: b.y, width: b.w, height: b.h, rx: T / 2, fill: 'url(#leaf)', class: 'h-tex' }, g);
      el('rect', b.hz ? { x: b.x + 6, y: b.y + 3, width: b.w - 12, height: T * 0.36, rx: T * 0.18, class: 'h-hi' }
        : { x: b.x + 3, y: b.y + 6, width: T * 0.36, height: b.h - 12, rx: T * 0.18, class: 'h-hi' }, g);
      const [mx, my] = edgeMid(e);
      el('use', { href: '#flower', x: mx - 7, y: my - 7, width: 14, height: 14, class: 'h-mark' }, g);
      this.hedges.push(g);
    }
    this.gMarks = el('g', { class: 'marks' }, svg);
    this.gPieces = el('g', { class: 'pieces' }, svg);
    this.gTop = el('g', { class: 'top' }, svg);
    this.gFx = el('g', { class: 'fx', 'aria-hidden': 'true' }, svg);
    this.pieceEls = [];
    this.pos = [];
    this.wallShown.fill(-1);
  }

  // ---------- state ----------

  // mine: the players this screen may act for right now.
  setGame(game, { mine = [], round = 0, animate = true } = {}) {
    const prev = this.game;
    const fresh = round !== this.round || !prev || !game;
    this.round = round;
    this.game = game;
    this.mine = mine;
    const key = game ? `${round}:${game.phase}:${game.step}:${game.moves}:${game.turn}` : '';
    const pendingWall = this.ui.mode === 'wait' ? this.ui.wall : -1;
    if (key !== this.key) {
      this.key = key;
      this.ui = this.freshUi();
      if (game && mine.includes(game.turn)) {
        if (game.phase === 'place') {
          this.ui.mode = 'place';
          this.ui.kind = G.handOf(game, game.turn)[0];
        } else if (game.phase === 'move') this.ui.mode = 'pick';
      }
    }
    if (!game) {
      this.pieceEls.forEach((g) => g.remove());
      this.pieceEls = [];
      this.pos = [];
      this.wallShown.fill(-1);
      this.hedges.forEach((h, e) => h.setAttribute('class', `hedge ${G.isHorizontal(e) ? 'hz' : 'vt'} off`));
      this.gStumps.innerHTML = '';
      this.drawTerritory();
      this.drawMarks();
      return;
    }
    if (fresh) {
      this.pieceEls.forEach((g) => g.remove());
      this.pieceEls = [];
      this.pos = [];
    }
    this.drawHedges(animate && !fresh, pendingWall);
    this.drawPieces(animate && !fresh);
    this.drawTerritory();
    this.drawMarks();
    this.on.onChange?.();
  }

  setKind(kind) {
    if (this.ui.mode !== 'place') return;
    this.ui.kind = kind;
    this.ui.armed = -1;
    this.drawMarks();
  }

  // The server refused our move: go back to choosing.
  cancelPending() {
    const u = this.ui;
    if (u.mode !== 'wait') return;
    if (this.game.phase === 'place') u.mode = 'place';
    else if (u.dest >= 0) u.mode = 'wall';
    else u.mode = 'pick';
    u.wall = -1;
    u.armed = -1;
    this.drawMarks();
    this.on.onChange?.();
  }

  // ---------- drawing ----------

  drawHedges(animate, pendingWall = -1) {
    const g = this.game;
    for (let e = 0; e < G.EDGES; e++) {
      const owner = g.walls[e];
      if (owner === this.wallShown[e]) continue;
      const h = this.hedges[e];
      const base = `hedge ${G.isHorizontal(e) ? 'hz' : 'vt'}`;
      if (owner >= 0) {
        h.setAttribute('class', `${base} p${owner}${animate && e !== pendingWall ? ' grow' : ''}`);
        if (animate) this.burst(e, owner);
      } else if (animate && this.wallShown[e] >= 0) {
        h.setAttribute('class', `${base} p${this.wallShown[e]} snip`);
        this.burst(e, this.wallShown[e], true);
        setTimeout(() => { if (this.game.walls[e] < 0) h.setAttribute('class', `${base} off`); }, 420);
      } else h.setAttribute('class', `${base} off`);
      this.wallShown[e] = owner;
    }
    this.gStumps.innerHTML = '';
    for (const e of new Set(g.cuts)) {
      if (g.walls[e] >= 0) continue;
      const b = edgeBox(e), [mx, my] = edgeMid(e);
      const off = b.hz ? [[-34, 0], [-12, 2], [14, -1], [36, 1]] : [[0, -34], [2, -12], [-1, 14], [1, 36]];
      for (const [dx, dy] of off) el('circle', { cx: mx + dx, cy: my + dy, r: 4.2, class: 'stump' }, this.gStumps);
    }
  }

  burst(e, p, cut = false) {
    if (!motionOK()) return;
    const [mx, my] = edgeMid(e);
    const n = cut ? 9 : 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + hash(e, i) * 0.8;
      const d = 26 + hash(i, e) * 26;
      const leaf = el('ellipse', { cx: mx, cy: my, rx: 5, ry: 2.6, class: `leaf-fx${cut ? ' cut' : ''}` }, this.gFx);
      leaf.style.setProperty('--dx', `${Math.cos(a) * d}px`);
      leaf.style.setProperty('--dy', `${Math.sin(a) * d}px`);
      leaf.style.setProperty('--rot', `${Math.round(hash(e, i + 9) * 360)}deg`);
      setTimeout(() => leaf.remove(), 700);
    }
  }

  pieceEl(i) {
    if (this.pieceEls[i]) return this.pieceEls[i];
    const pc = this.game.pieces[i];
    const g = el('g', { class: `pc p${pc.p}` }, this.gPieces);
    g.innerHTML = `<ellipse class="pc-shadow" cx="0" cy="30" rx="28" ry="8"/><circle class="pc-ring" r="46"/>${tokenMarkup(pc.k, pc.p)}`;
    this.pieceEls[i] = g;
    this.pos[i] = -1;
    return g;
  }

  // Where piece i should be drawn right now (a staged move shows it moved).
  targetOf(i) {
    const u = this.ui;
    if (i === u.sel && u.dest >= 0 && (u.mode === 'wall' || u.mode === 'wait')) return u.dest;
    return this.game.pieces[i].c;
  }

  drawPieces(animate) {
    const g = this.game, L = g.last;
    g.pieces.forEach((pc, i) => {
      const node = this.pieceEl(i);
      const to = this.targetOf(i);
      if (to < 0) { node.style.display = 'none'; this.pos[i] = -1; return; }
      node.style.display = '';
      if (this.pos[i] === to) return;
      const from = this.pos[i];
      let path = null;
      if (animate && L && L.type === 'move' && L.piece === i && L.from === from && L.to === to) path = L.path;
      this.movePiece(i, to, path, animate && from < 0);
    });
    this.markPieces();
  }

  markPieces() {
    const u = this.ui, g = this.game;
    const occ = G.occupancy(g);
    this.pieceEls.forEach((node, i) => {
      const can = (u.mode === 'pick' || u.mode === 'dest') && this.movable(i, occ);
      node.classList.toggle('can', can && u.sel !== i);
      node.classList.toggle('sel', u.sel === i && u.mode !== 'idle');
      node.classList.toggle('turn', g.phase !== 'over' && g.pieces[i].p === g.turn);
      node.classList.toggle('stuck', g.phase === 'move' && g.pieces[i].p === g.turn && this.mine.includes(g.turn) && !this.movable(i, occ));
    });
  }

  movable(i, occ = G.occupancy(this.game)) {
    const g = this.game, pc = g.pieces[i];
    return g.phase === 'move' && pc.p === g.turn && this.mine.includes(g.turn) && G.movesOf(g, i, occ).length > 0;
  }

  movePiece(i, to, path, drop) {
    const node = this.pieceEls[i];
    this.pos[i] = to;
    node.parentNode.appendChild(node); // moving piece on top
    const [tx, ty] = center(to);
    cancelAnimationFrame(node._raf);
    if (!path || !motionOK()) {
      node.setAttribute('transform', `translate(${tx} ${ty})`);
      if (drop && motionOK()) {
        const tok = node.querySelector('.tok');
        tok.classList.remove('drop');
        tok.getBoundingClientRect();
        tok.classList.add('drop');
      }
      return;
    }
    const pts = path.map(center), legs = pts.length - 1, per = 170, t0 = performance.now();
    const frame = (now) => {
      const t = Math.max(0, Math.min(1, (now - t0) / (legs * per))); // rAF time can precede t0
      const f = t * legs, k = Math.min(legs - 1, Math.floor(f)), u = f - k;
      const e = u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u);
      const x = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * e;
      const y = pts[k][1] + (pts[k + 1][1] - pts[k][1]) * e - Math.sin(u * Math.PI) * 12;
      node.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      if (t < 1) node._raf = requestAnimationFrame(frame);
    };
    node._raf = requestAnimationFrame(frame);
  }

  drawTerritory() {
    const g = this.game;
    const over = g && g.phase === 'over';
    const owner = Array(G.CELLS).fill(-1), fallow = Array(G.CELLS).fill(false);
    this.badges = [];
    if (g && g.phase !== 'place') {
      const reg = G.regions(g);
      for (const r of reg.list) {
        if (r.players.length === 1) {
          for (const c of r.cells) owner[c] = r.players[0];
          if (over) this.badges.push({ cells: r.cells, p: r.players[0] });
        } else if (!r.players.length) for (const c of r.cells) fallow[c] = true;
      }
    }
    this.plots.forEach((node, i) => {
      node.setAttribute('class', `plot${owner[i] >= 0 ? ` own p${owner[i]}` : ''}${fallow[i] ? ' fallow' : ''}${over && owner[i] >= 0 ? ' bloom' : ''}`);
    });
  }

  drawMarks() {
    const m = this.gMarks, top = this.gTop, u = this.ui, g = this.game;
    m.innerHTML = '';
    top.innerHTML = '';
    this.gTrail.innerHTML = '';
    if (!g) return;
    const occ = G.occupancy(g);
    const turnP = g.turn;
    // The last move, as a faint trail.
    const L = g.last;
    if (L && L.type === 'move' && u.mode !== 'wall' && u.mode !== 'wait') {
      const d = L.path.map((c, k) => (k ? 'L' : 'M') + center(c).join(' ')).join('');
      el('path', { d, class: `trail-line p${L.p}` }, this.gTrail);
      el('circle', { cx: center(L.from)[0], cy: center(L.from)[1], r: 9, class: `trail-dot p${L.p}` }, this.gTrail);
    }
    if (L && L.wall >= 0 && g.walls[L.wall] >= 0) this.hedges.forEach((h, e) => h.classList.toggle('last', e === L.wall));
    else this.hedges.forEach((h) => h.classList.remove('last'));
    this.hedges.forEach((h, e) => h.classList.toggle('cutting', (u.mode === 'wall' || u.mode === 'wait') && e === u.cut));

    if (u.mode === 'place' && u.hover >= 0 && occ[u.hover] < 0) {
      const [x, y] = center(u.hover);
      const ghost = el('g', { class: `ghost${u.armed === u.hover ? ' armed' : ''}`, transform: `translate(${x} ${y})` }, m);
      ghost.innerHTML = tokenMarkup(u.kind, turnP);
    }
    if (u.mode === 'dest') {
      for (const mv of G.movesOf(g, u.sel, occ)) {
        const [x, y] = center(mv.to);
        const k = el('g', { class: `dest p${turnP}${mv.path ? '' : ' cut'}${u.hover === mv.to ? ' on' : ''}`, transform: `translate(${x} ${y})` }, m);
        if (mv.path) k.innerHTML = '<circle class="halo" r="26"/><circle class="dot" r="12"/>';
        else k.innerHTML = `<circle class="halo" r="26"/><circle class="ring" r="17"/><g transform="translate(0 -1) scale(1.1)">${SCISSORS}</g>`;
      }
    }
    if (u.mode === 'cut') {
      const [x, y] = center(u.dest);
      el('g', { class: `dest p${turnP} cut on`, transform: `translate(${x} ${y})` }, m).innerHTML = '<circle class="halo" r="26"/><circle class="ring" r="17"/>';
      for (const o of u.move.cuts) {
        const b = edgeBox(o.edge), [mx, my] = edgeMid(o.edge);
        el('rect', { x: b.x - 3, y: b.y - 3, width: b.w + 6, height: b.h + 6, rx: T / 2 + 3, class: `cut-opt${u.preview === o.edge ? ' on' : ''}` }, top);
        el('g', { transform: `translate(${mx} ${my})`, class: 'cut-ico' }, top).innerHTML = `<circle r="15"/>${SCISSORS}`;
      }
    }
    if (u.mode === 'wall' || u.mode === 'wait') {
      const slots = u.mode === 'wait' ? [u.wall] : u.slots;
      for (const e of slots) {
        const b = edgeBox(e);
        const on = u.mode === 'wait' || u.preview === e;
        const s = el('g', { class: `slot p${turnP}${on ? ' on' : ''}${u.armed === e ? ' armed' : ''}` }, top);
        el('rect', { x: b.x, y: b.y, width: b.w, height: b.h, rx: T / 2, class: 's-body' }, s);
        if (on) el('rect', { x: b.x, y: b.y, width: b.w, height: b.h, rx: T / 2, fill: 'url(#leaf)', class: 's-tex' }, s);
      }
    }
    // Final area sizes.
    if (g.phase === 'over' && this.badges) {
      for (const bd of this.badges) {
        let sx = 0, sy = 0;
        for (const c of bd.cells) { const [x, y] = center(c); sx += x; sy += y; }
        sx /= bd.cells.length; sy /= bd.cells.length;
        // Snap to the plot nearest the middle so the badge sits on the area.
        let best = bd.cells[0], bestD = Infinity;
        for (const c of bd.cells) {
          const [x, y] = center(c), dd = (x - sx) ** 2 + (y - sy) ** 2;
          if (dd < bestD && occ[c] < 0) { bestD = dd; best = c; }
        }
        // A garden with no free plot gets a smaller badge on its piece's corner.
        const free = occ[best] < 0, [cx, cy] = center(best);
        const badge = el('g', { class: `badge p${bd.p}${free ? '' : ' corner'}`, transform: free ? `translate(${cx} ${cy})` : `translate(${cx + 36} ${cy - 36})` }, top);
        el('circle', { r: free ? 26 : 19 }, badge);
        el('text', { y: free ? 9 : 7.5 }, badge).textContent = bd.cells.length;
      }
    }
    // Keyboard cursor.
    if (this.focused && this.interactive) {
      const x = cellX(G.colOf(this.cursor)), y = cellY(G.rowOf(this.cursor));
      el('rect', { x: x - 5, y: y - 5, width: S + 10, height: S + 10, rx: 15, class: 'cursor' }, top);
    }
    this.markPieces();
  }

  // ---------- input ----------

  bind() {
    const svg = this.svg;
    svg.addEventListener('pointerdown', (e) => { this.pointer = e.pointerType; });
    svg.addEventListener('click', (e) => {
      const [x, y] = this.toBoard(e);
      this.activate(x, y, this.pointer === 'touch' || this.pointer === 'pen');
    });
    svg.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const [x, y] = this.toBoard(e);
      this.hover(x, y);
    });
    svg.addEventListener('pointerleave', () => {
      if (this.ui.hover !== -1 || this.ui.preview !== -1) {
        this.ui.hover = this.ui.preview = -1;
        this.drawMarks();
      }
    });
    // Redraw on focus only for keyboard users: rebuilding marks under a mouse
    // press would swallow the click.
    svg.addEventListener('focus', () => { if (this.keyboard) { this.focused = true; this.drawMarks(); } });
    svg.addEventListener('blur', () => { if (this.focused) { this.focused = false; this.drawMarks(); } });
    svg.addEventListener('keydown', (e) => this.key_(e));
    document.addEventListener('keydown', () => { this.keyboard = true; }, true);
    document.addEventListener('pointerdown', () => { this.keyboard = false; }, true);
  }

  toBoard(e) {
    const pt = this.svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(this.svg.getScreenCTM().inverse());
    return [p.x, p.y];
  }

  cellAt(x, y) {
    const c = Math.floor((x - M - GAP / 2) / (S + GAP)), r = Math.floor((y - M - GAP / 2) / (S + GAP));
    return r >= 0 && r < G.SIZE && c >= 0 && c < G.SIZE ? G.cellAt(r, c) : -1;
  }

  // The hedge slot a point is aiming at: by direction from the moved piece.
  slotAt(x, y) {
    const u = this.ui;
    const [cx, cy] = center(u.dest);
    const dx = x - cx, dy = y - cy;
    if (Math.hypot(dx, dy) > (S + GAP) * 1.6) return -1;
    const side = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
    const e = G.edgeOf(u.dest, side);
    if (u.slots.includes(e)) return e;
    // Fall back to the nearest open slot.
    let best = -1, bd = Infinity;
    for (const s of u.slots) {
      const [mx, my] = edgeMid(s), d = Math.hypot(mx - x, my - y);
      if (d < bd) { bd = d; best = s; }
    }
    return bd < S * 0.9 ? best : -1;
  }

  cutAt(x, y) {
    let best = -1, bd = Infinity;
    for (const o of this.ui.move.cuts) {
      const [mx, my] = edgeMid(o.edge), d = Math.hypot(mx - x, my - y);
      if (d < bd) { bd = d; best = o.edge; }
    }
    return bd < S * 0.8 ? best : -1;
  }

  hover(x, y) {
    const u = this.ui;
    let h = -1, p = -1;
    if (u.mode === 'place' || u.mode === 'dest') h = this.cellAt(x, y);
    else if (u.mode === 'wall') p = this.slotAt(x, y);
    else if (u.mode === 'cut') p = this.cutAt(x, y);
    if (h !== u.hover || p !== u.preview) {
      u.hover = h;
      u.preview = p;
      this.drawMarks();
    }
  }

  activate(x, y, touch) {
    const u = this.ui, g = this.game;
    if (!g || u.mode === 'idle' || u.mode === 'wait') return;
    const cell = this.cellAt(x, y);
    const occ = G.occupancy(g);
    if (u.mode === 'place') {
      if (cell < 0 || occ[cell] >= 0) return;
      if (touch && u.armed !== cell) {
        u.armed = u.hover = cell;
        this.drawMarks();
        this.on.onChange?.();
        return;
      }
      u.mode = 'wait';
      u.hover = cell;
      this.drawMarks();
      this.on.onPlace?.(u.kind, cell);
      return;
    }
    if (u.mode === 'pick' || u.mode === 'dest') {
      const pi = cell >= 0 ? occ[cell] : -1;
      if (pi >= 0 && this.movable(pi, occ)) {
        if (u.sel === pi && u.mode === 'dest') { u.sel = -1; u.mode = 'pick'; }
        else { u.sel = pi; u.mode = 'dest'; this.cursor = cell; }
        u.hover = -1;
        this.drawMarks();
        this.on.onChange?.();
        return;
      }
      if (u.mode === 'dest') {
        const mv = G.movesOf(g, u.sel, occ).find((m) => m.to === cell);
        if (mv) this.chooseDest(mv);
        else if (cell >= 0) { u.sel = -1; u.mode = 'pick'; this.drawMarks(); this.on.onChange?.(); }
      }
      return;
    }
    if (u.mode === 'cut') {
      const e = this.cutAt(x, y);
      if (e >= 0) {
        const o = u.move.cuts.find((c) => c.edge === e);
        this.stage(u.move, o.edge, o.path);
      } else this.undo();
      return;
    }
    if (u.mode === 'wall') {
      const [cx, cy] = center(u.dest);
      if (Math.hypot(x - cx, y - cy) < 30) return this.undo();
      const e = this.slotAt(x, y);
      if (e < 0) return;
      if (touch && u.armed !== e) {
        u.armed = u.preview = e;
        this.drawMarks();
        this.on.onChange?.();
        return;
      }
      this.commit(e);
    }
  }

  chooseDest(mv) {
    const u = this.ui;
    if (mv.path) return this.stage(mv, -1, mv.path);
    if (mv.cuts.length === 1) return this.stage(mv, mv.cuts[0].edge, mv.cuts[0].path);
    u.mode = 'cut';
    u.move = mv;
    u.dest = mv.to;
    u.preview = -1;
    this.drawMarks();
    this.on.onChange?.();
  }

  stage(mv, cut, path) {
    const u = this.ui;
    u.move = mv;
    u.dest = mv.to;
    u.cut = cut;
    u.path = path;
    u.mode = 'wall';
    u.slots = G.wallSlots(this.game, mv.to, cut);
    u.preview = u.armed = u.hover = -1;
    this.cursor = mv.to;
    this.movePiece(u.sel, mv.to, path);
    this.drawMarks();
    this.on.onChange?.();
    this.on.onSound?.('move');
  }

  undo() {
    const u = this.ui;
    if (u.mode === 'wall') {
      const back = u.path.slice().reverse();
      this.movePiece(u.sel, back[back.length - 1], back);
      u.mode = 'dest';
      u.dest = u.cut = -1;
      u.path = u.move = null;
    } else if (u.mode === 'cut') {
      u.mode = 'dest';
      u.dest = -1;
      u.move = null;
    } else if (u.mode === 'dest') {
      u.mode = 'pick';
      u.sel = -1;
    } else if (u.mode === 'place') {
      u.armed = -1;
    } else return;
    u.preview = u.armed = u.hover = -1;
    this.drawMarks();
    this.on.onChange?.();
  }

  commit(e) {
    const u = this.ui;
    u.mode = 'wait';
    u.wall = e;
    this.drawMarks();
    this.on.onSound?.('plant');
    this.on.onTurn?.({ piece: u.sel, to: u.dest, cut: u.cut, wall: e });
  }

  key_(e) {
    const u = this.ui;
    const dirs = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 };
    if (e.key in dirs) {
      e.preventDefault();
      const d = dirs[e.key];
      if (u.mode === 'wall') {
        const edge = G.edgeOf(u.dest, d);
        if (u.slots.includes(edge)) { u.preview = edge; this.say(`Hedge on the ${['north', 'east', 'south', 'west'][d]} side. Press Enter to plant.`); }
      } else if (u.mode === 'cut') {
        const o = u.move.cuts[(u.move.cuts.findIndex((c) => c.edge === u.preview) + 1) % u.move.cuts.length];
        u.preview = o.edge;
      } else {
        const nb = G.step(this.cursor, d);
        if (nb >= 0) this.cursor = nb;
        if (u.mode === 'place' || u.mode === 'dest') u.hover = this.cursor;
        this.describe();
      }
      this.focused = true;
      this.drawMarks();
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (u.mode === 'wall') { if (u.preview >= 0) this.commit(u.preview); else this.say('Choose a side with the arrow keys first.'); return; }
      if (u.mode === 'cut') {
        if (u.preview >= 0) { const o = u.move.cuts.find((c) => c.edge === u.preview); this.stage(u.move, o.edge, o.path); }
        return;
      }
      const [x, y] = center(this.cursor);
      this.activate(x, y, false);
      return;
    }
    if (e.key === 'Escape') { this.undo(); }
  }

  describe() {
    const g = this.game;
    if (!g) return;
    const occ = G.occupancy(g), pi = occ[this.cursor];
    let t = G.cellName(this.cursor);
    if (pi >= 0) t += `, ${['Poppy', 'Cornflower', 'Buttercup'][g.pieces[pi].p]} ${g.pieces[pi].k === 'S' ? 'hare' : 'hedgehog'}`;
    if (this.ui.mode === 'dest' && G.movesOf(g, this.ui.sel, occ).some((m) => m.to === this.cursor)) t += ', can move here';
    this.say(t);
  }

  say(t) { this.on.onSay?.(t); }
}

// ---------- small static diagrams for the rules ----------

export function miniBoard(svg, n, { pieces = [], dots = [], hedges = [], owned = [], paths = [], slots = [] }) {
  ensureDefs();
  const size = 300, gap = n === 7 ? 5 : 7;
  const s = (size - gap * (n + 1)) / n;
  const x0 = (c) => gap + c * (s + gap), y0 = x0;
  const k = s / S;
  const cen = (r, c) => [x0(c) + s / 2, y0(r) + s / 2];
  let h = `<rect width="${size}" height="${size}" rx="${gap * 2}" fill="url(#gravel)" class="gravel"/>`;
  const own = {};
  owned.forEach(({ cells, p }) => cells.forEach(([r, c]) => { own[r * n + c] = p; }));
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const p = own[r * n + c];
      h += `<g class="plot${p !== undefined ? ` own bloom p${p}` : ''}"><rect class="plot-lawn" fill="url(#lawn)" x="${x0(c)}" y="${y0(r)}" width="${s}" height="${s}" rx="${6 * k + 2}"/>`
        + `<rect class="plot-own" x="${x0(c)}" y="${y0(r)}" width="${s}" height="${s}" rx="${6 * k + 2}"/></g>`;
    }
  }
  for (const pa of paths) {
    h += `<path class="mini-path" d="${pa.map(([r, c], i) => (i ? 'L' : 'M') + cen(r, c).join(' ')).join('')}"/>`;
  }
  const box = (r1, c1, r2, c2) => {
    const hz = c1 === c2;
    const t = Math.max(7, T * k);
    const x = hz ? x0(c1) - gap / 2 : x0(Math.max(c1, c2)) - gap / 2 - t / 2;
    const y = hz ? y0(Math.max(r1, r2)) - gap / 2 - t / 2 : y0(r1) - gap / 2;
    return `x="${x}" y="${y}" width="${hz ? s + gap : t}" height="${hz ? t : s + gap}" rx="${t / 2}"`;
  };
  for (const [r1, c1, r2, c2, p] of hedges) {
    const b = box(r1, c1, r2, c2);
    h += `<g class="hedge p${p ?? 0}"><rect class="h-body" ${b}/><rect class="h-tex" fill="url(#leaf)" ${b}/></g>`;
  }
  for (const [r1, c1, r2, c2, p] of slots) h += `<g class="slot p${p ?? 0}"><rect class="s-body" ${box(r1, c1, r2, c2)}/></g>`;
  for (const d of dots) {
    const [x, y] = cen(d.r, d.c);
    h += `<g class="dest p${d.p ?? 0}" transform="translate(${x} ${y}) scale(${k * 1.25})"><circle class="halo" r="26"/><circle class="dot" r="12"/></g>`;
  }
  for (const pc of pieces) {
    const [x, y] = cen(pc.r, pc.c);
    h += `<g class="pc p${pc.p}${pc.ghost ? ' ghost' : ''}" transform="translate(${x} ${y}) scale(${k * (n === 7 ? 1.2 : 1.05)})">${tokenMarkup(pc.k, pc.p)}</g>`;
  }
  for (const t of owned.filter((o) => o.label)) {
    const [x, y] = cen(...t.label);
    h += `<g class="badge p${t.p}" transform="translate(${x} ${y}) scale(${k * 1.4})"><circle r="26"/><text y="9">${t.cells.length}</text></g>`;
  }
  svg.innerHTML = h;
}
