import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../public/js/engine.js';
import { botAction } from '../public/js/bot.js';

const at = (name) => G.cellAt(+name.slice(1) - 1, 'ABCDEFG'.indexOf(name[0]));
const names = (cells) => cells.map(G.cellName).sort();
const wall = (s, a, b, p = 0) => { s.walls[G.edgeBetween(at(a), at(b))] = p; };

// A game already in the moving phase with pieces where we want them.
function position(n, pieces, turn = 0) {
  const s = G.newGame(n, [...Array(n).keys()]);
  s.pieces = pieces.map(([p, k, c]) => ({ p, k, c: at(c) }));
  s.phase = 'move';
  s.turn = turn;
  return s;
}
const dests = (s, i) => names(G.movesOf(s, i).map((m) => m.to));

test('edges are numbered consistently', () => {
  const seen = new Set();
  for (let c = 0; c < G.CELLS; c++) {
    for (let d = 0; d < 4; d++) {
      const e = G.edgeOf(c, d), nb = G.step(c, d);
      assert.equal(e < 0, nb < 0);
      if (e < 0) continue;
      seen.add(e);
      assert.deepEqual([...G.edgeCells(e)].sort((a, b) => a - b), [c, nb].sort((a, b) => a - b));
      assert.equal(G.edgeBetween(nb, c), e);
      assert.equal(G.sideOf(c, e), d);
    }
  }
  assert.equal(seen.size, G.EDGES);
  assert.equal(G.EDGES, 84);
  assert.equal(G.cellName(0), 'A1');
  assert.equal(G.cellName(48), 'G7');
});

test('3-player setup: snake placement, one hare and one hedgehog each', () => {
  let s = G.newGame(3, [2, 0, 1]);
  assert.deepEqual(s.seq, [2, 0, 1, 1, 0, 2]);
  assert.deepEqual(s.shears, [1, 1, 1]);
  assert.equal(s.turn, 2);
  assert.deepEqual(G.handOf(s, 2).sort(), ['R', 'S']);
  assert.throws(() => G.place(s, 0, 'S', 0), /Not your turn/);
  s = G.place(s, 2, 'R', at('D4'));
  assert.throws(() => G.place(s, 0, 'S', at('D4')), /taken/);
  s = G.place(s, 0, 'S', at('A1'));
  s = G.place(s, 1, 'S', at('G7'));
  s = G.place(s, 1, 'R', at('G1'));
  assert.throws(() => G.place(s, 1, 'R', at('B1')), /Not your turn/);
  assert.deepEqual(G.handOf(s, 0), ['R']);
  assert.throws(() => G.place(s, 0, 'S', at('B2')), /in hand/);
  s = G.place(s, 0, 'R', at('B2'));
  assert.equal(s.phase, 'place');
  s = G.place(s, 2, 'S', at('C3'));
  assert.equal(s.phase, 'move');
  assert.equal(s.turn, 2, 'first in order moves first');
});

test('2-player setup: fixed hedgehogs, hares placed 1-2-2-1', () => {
  let s = G.newGame(2, [1, 0]);
  assert.deepEqual(s.seq, [1, 0, 0, 1]);
  assert.deepEqual(s.shears, [0, 0]);
  const rounds = (p) => names(s.pieces.filter((pc) => pc.p === p && pc.k === 'R').map((pc) => pc.c));
  assert.deepEqual(rounds(1), ['B2', 'F6']);
  assert.deepEqual(rounds(0), ['B6', 'F2']);
  assert.deepEqual(G.handOf(s, 1), ['S']);
  assert.throws(() => G.place(s, 1, 'R', at('D4')), /in hand/);
  assert.throws(() => G.place(s, 1, 'S', at('B2')), /taken/);
  s = G.place(s, 1, 'S', at('D4'));
  s = G.place(s, 0, 'S', at('D3'));
  s = G.place(s, 0, 'S', at('E4'));
  s = G.place(s, 1, 'S', at('C5'));
  assert.equal(s.phase, 'move');
  assert.equal(s.turn, 1);
});

test('hare moves 1 or 2 in a straight line', () => {
  const s = position(2, [[0, 'S', 'D4'], [1, 'S', 'A1']]);
  assert.deepEqual(dests(s, 0), names(['D2', 'D3', 'D5', 'D6', 'B4', 'C4', 'E4', 'F4'].map(at)));
  const edge = position(2, [[0, 'S', 'A4'], [1, 'S', 'G7']]);
  assert.deepEqual(dests(edge, 0), names(['A2', 'A3', 'A5', 'A6', 'B4', 'C4'].map(at)));
});

test('hare is blocked by hedges and pieces, and cannot jump', () => {
  const s = position(2, [[0, 'S', 'D4'], [1, 'S', 'D3'], [1, 'S', 'F4']]);
  wall(s, 'D4', 'C4');
  wall(s, 'D5', 'D6');
  // north: D3 occupied blocks D3 and D2. west: hedge. south: D5 only. east: E4, F4 taken.
  assert.deepEqual(dests(s, 0), ['D5', 'E4']);
});

test('hedgehog moves 1, or 1 then a quarter turn', () => {
  const s = position(2, [[0, 'R', 'D4'], [1, 'S', 'A1']]);
  assert.deepEqual(dests(s, 0), names(['C3', 'D3', 'E3', 'C4', 'E4', 'C5', 'D5', 'E5'].map(at)));
  const corner = position(2, [[0, 'R', 'A1'], [1, 'S', 'G7']]);
  assert.deepEqual(dests(corner, 0), ['A2', 'B1', 'B2']);
});

test('a diagonal is blocked only when both routes are', () => {
  // Hedge above D4 and a piece to its left: C3 needs D3 (hedge) or C4 (piece).
  const s = position(2, [[0, 'R', 'D4'], [1, 'S', 'C4']]);
  wall(s, 'D4', 'D3');
  const d = dests(s, 0);
  assert.ok(!d.includes('C3'));
  assert.ok(d.includes('E3'), 'E3 is still reachable through E4');
  assert.ok(d.includes('C5'), 'C5 is reachable through D5');
  // One open route is enough.
  const t = position(2, [[0, 'R', 'D4'], [1, 'S', 'G7']]);
  wall(t, 'D4', 'D3');
  assert.ok(dests(t, 0).includes('C3'));
  // A hedge on the second leg of both routes blocks too.
  wall(t, 'C4', 'C3');
  assert.ok(!dests(t, 0).includes('C3'));
});

test('a hedgehog walled into a corridor is stuck in it', () => {
  const s = position(2, [[0, 'R', 'A4'], [1, 'S', 'G7']]);
  wall(s, 'A4', 'B4');
  wall(s, 'A3', 'B3');
  wall(s, 'A5', 'B5');
  wall(s, 'A2', 'A3');
  wall(s, 'A5', 'A6');
  assert.deepEqual(dests(s, 0), ['A3', 'A5']);
});

test('shears: once per game, cut through one hedge on the path', () => {
  const s = position(3, [[0, 'S', 'D4'], [1, 'S', 'A1'], [2, 'S', 'G7']]);
  wall(s, 'D4', 'E4', 1);
  wall(s, 'D3', 'D2', 2);
  const m = G.movesOf(s, 0);
  const byTo = Object.fromEntries(m.map((x) => [G.cellName(x.to), x]));
  assert.equal(byTo.D3.cuts.length, 0, 'normal moves need no shears');
  assert.ok(byTo.D3.path);
  assert.equal(byTo.E4.path, null);
  assert.deepEqual(byTo.E4.cuts.map((c) => c.edge), [G.edgeBetween(at('D4'), at('E4'))]);
  assert.ok(byTo.F4 && byTo.F4.path === null, 'can pass through a cut hedge for 2 squares');
  assert.ok(byTo.D2 && byTo.D2.path === null, 'the hedge can be on the second step');
  // Only one hedge per move.
  wall(s, 'E4', 'F4', 1);
  assert.ok(!G.movesOf(s, 0).some((x) => x.to === at('F4')));
  // Play the cut: hedge removed, shears used, a new hedge planted.
  const cut = G.edgeBetween(at('D4'), at('E4'));
  assert.throws(() => G.play(s, 0, { piece: 0, to: at('E4'), cut: -1, wall: G.edgeOf(at('E4'), 0) }), /cut/);
  const n = G.play(s, 0, { piece: 0, to: at('E4'), cut, wall: G.edgeOf(at('E4'), 0) });
  assert.equal(n.walls[cut], -1);
  assert.deepEqual(n.shears, [0, 1, 1]);
  assert.deepEqual(n.cuts, [cut]);
  assert.equal(n.pieces[0].c, at('E4'));
  // No shears left: hedges block again.
  const again = { ...n, turn: 0 };
  assert.ok(G.movesOf(again, 0).every((x) => x.cuts.length === 0));
});

test('shears do not pass through pieces', () => {
  const s = position(3, [[0, 'S', 'D4'], [1, 'S', 'E4'], [2, 'S', 'G7']]);
  wall(s, 'D4', 'D5');
  const to = names(G.movesOf(s, 0).map((m) => m.to));
  assert.ok(!to.includes('E4') && !to.includes('F4'));
  assert.ok(to.includes('D5') && to.includes('D6'));
});

test('hedgehog diagonal with both routes hedged offers both hedges to cut', () => {
  const s = position(3, [[0, 'R', 'D4'], [1, 'S', 'A1'], [2, 'S', 'G7']]);
  wall(s, 'D4', 'D3');
  wall(s, 'D4', 'E4');
  const m = G.movesOf(s, 0).find((x) => x.to === at('E3'));
  assert.equal(m.path, null);
  assert.deepEqual(m.cuts.map((c) => c.edge).sort((a, b) => a - b),
    [G.edgeBetween(at('D4'), at('D3')), G.edgeBetween(at('D4'), at('E4'))].sort((a, b) => a - b));
});

test('hedges go on an open side of the moved piece', () => {
  const s = position(2, [[0, 'S', 'D4'], [1, 'S', 'A1']]);
  wall(s, 'D2', 'C2');
  const slots = G.wallSlots(s, at('D2'));
  assert.equal(slots.length, 3);
  assert.ok(!slots.includes(G.edgeBetween(at('D2'), at('C2'))));
  assert.deepEqual(G.wallSlots(s, at('A1')).length, 2, 'the border is not a slot');
  assert.throws(() => G.play(s, 0, { piece: 0, to: at('D2'), wall: G.edgeBetween(at('D2'), at('C2')) }), /open side/);
  assert.throws(() => G.play(s, 0, { piece: 0, to: at('D2'), wall: G.edgeBetween(at('E5'), at('E6')) }), /open side/);
  assert.throws(() => G.play(s, 1, { piece: 1, to: at('A2'), wall: G.edgeOf(at('A2'), 1) }), /Not your turn/);
  assert.throws(() => G.play(s, 0, { piece: 1, to: at('A2'), wall: G.edgeOf(at('A2'), 1) }), /Not your piece/);
  assert.throws(() => G.play(s, 0, { piece: 0, to: at('E5'), wall: G.edgeOf(at('E5'), 1) }), /cannot reach/);
  const n = G.play(s, 0, { piece: 0, to: at('D2'), wall: G.edgeBetween(at('D2'), at('D3')) });
  assert.equal(n.walls[G.edgeBetween(at('D2'), at('D3'))], 0);
  assert.equal(n.turn, 1);
  assert.equal(n.moves, 1);
  assert.deepEqual(n.last.path, [at('D4'), at('D3'), at('D2')]);
});

// Wall off the whole of column A from the rest of the board.
function wallColumnA(s) {
  for (let r = 1; r <= 7; r++) wall(s, 'A' + r, 'B' + r);
}

test('the game ends the moment every area holds one player', () => {
  const setup = () => {
    const s = position(2, [[0, 'S', 'A3'], [1, 'S', 'D4']]);
    for (let r = 2; r <= 7; r++) wall(s, 'A' + r, 'B' + r);
    return s; // column A still joins the rest through A1-B1
  };
  const open = G.play(setup(), 0, { piece: 0, to: at('A4'), wall: G.edgeBetween(at('A4'), at('A5')) });
  assert.equal(open.phase, 'move', 'still shared through A1');
  const over = G.play(setup(), 0, { piece: 0, to: at('A1'), wall: G.edgeBetween(at('A1'), at('B1')) });
  assert.equal(over.phase, 'over');
  assert.equal(over.end.reason, 'separated');
  assert.equal(over.end.scores[0].total, 7);
  assert.equal(over.end.scores[1].total, 42);
  assert.deepEqual(over.end.winners, [1]);
});

test('each area counts once even with several of your pieces in it', () => {
  const s = position(2, [[0, 'S', 'A1'], [0, 'R', 'A5'], [1, 'S', 'D4'], [1, 'R', 'G7']]);
  wallColumnA(s);
  const sc = G.scores(s);
  assert.equal(sc[0].total, 7);
  assert.equal(sc[1].total, 42);
  assert.deepEqual(sc[1].areas, [42]);
});

test('ties: total first, then the largest single area, then a shared win', () => {
  const r = (a, b) => G.rank([{ p: 0, ...a }, { p: 1, ...b }]).winners;
  assert.deepEqual(r({ total: 24, largest: 24 }, { total: 24, largest: 16 }), [0]);
  assert.deepEqual(r({ total: 24, largest: 12 }, { total: 24, largest: 12 }), [0, 1]);
  assert.deepEqual(r({ total: 25, largest: 13 }, { total: 24, largest: 24 }), [0]);
  const three = G.rank([{ p: 0, total: 21, largest: 21 }, { p: 1, total: 14, largest: 14 }, { p: 2, total: 14, largest: 9 }]);
  assert.deepEqual(three.sorted.map((x) => x.p), [0, 1, 2]);
  assert.deepEqual(three.winners, [0]);
});

// Players 0 and 1 share a stuck 2-plot pocket at A1-A2 (no shears left).
function pocket(extra, turn = 2) {
  const s = position(3, [[0, 'S', 'A1'], [1, 'S', 'A2'], ...extra], turn);
  s.shears = [0, 0, 0];
  wall(s, 'A1', 'B1');
  wall(s, 'A2', 'B2');
  wall(s, 'A2', 'A3');
  return s;
}

test('stuck players are skipped automatically', () => {
  const s = pocket([[2, 'S', 'D4']]);
  assert.equal(G.hasMoves(s, 0), false);
  assert.equal(G.hasMoves(s, 1), false);
  const n = G.play(s, 2, { piece: 2, to: at('D5'), wall: G.edgeBetween(at('D5'), at('D6')) });
  assert.equal(n.phase, 'move');
  assert.equal(n.turn, 2, 'back to the only player who can move');
  assert.deepEqual(n.skipped.sort(), [0, 1]);
});

test('when nobody can move, a shared pocket scores one plot per locked piece', () => {
  // Player 2: hedgehog G5 and hare G7 in a closed strip G5-G7.
  const s = pocket([[2, 'R', 'G5'], [2, 'S', 'G7']]);
  wall(s, 'G5', 'F5'); wall(s, 'G6', 'F6'); wall(s, 'G7', 'F7'); wall(s, 'G5', 'G4');
  // Hedgehog steps to G6 and walls off G5: both of 2's pieces are now locked in.
  const over = G.play(s, 2, { piece: 2, to: at('G6'), wall: G.edgeBetween(at('G6'), at('G5')) });
  assert.equal(over.phase, 'over');
  assert.equal(over.end.reason, 'stalemate');
  assert.deepEqual(over.end.scores.map((x) => x.total), [1, 1, 2]);
  assert.deepEqual(over.end.winners, [2]);
});

function randomGame(n, rnd, useBot = false) {
  let s = G.newGame(n, n === 3 ? [1, 2, 0] : [1, 0]);
  let guard = 0;
  while (s.phase !== 'over') {
    const a = useBot ? botAction(s, rnd) : G.randomAction(s, rnd);
    s = G.apply(s, s.turn, a);
    if (++guard > 200) throw new Error('game did not end');
  }
  return s;
}

function lcg(seed) {
  let x = seed >>> 0;
  return () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296);
}

test('random games always end, and scores add up', () => {
  for (let i = 0; i < 400; i++) {
    const n = i % 2 ? 3 : 2;
    const s = randomGame(n, lcg(i + 1));
    const total = s.end.scores.reduce((a, x) => a + x.total, 0);
    assert.ok(total <= 49);
    assert.ok(s.end.winners.length >= 1);
    if (s.end.reason === 'separated') {
      const reg = G.regions(s);
      assert.ok(G.separated(reg));
      // Every plot either belongs to someone or to an empty area.
      const empty = reg.list.filter((r) => !r.players.length).reduce((a, r) => a + r.cells.length, 0);
      assert.equal(total + empty, 49);
    }
    // Hedges never exceed the number of turns plus nothing else.
    assert.ok(s.walls.filter((w) => w >= 0).length <= s.moves);
  }
});

test('bot games end and the bot plays legal turns', () => {
  for (let i = 0; i < 12; i++) {
    const s = randomGame(i % 2 ? 3 : 2, lcg(100 + i), true);
    assert.equal(s.phase, 'over');
  }
});

test('the bot beats random play most of the time (2 players)', () => {
  let wins = 0;
  for (let i = 0; i < 16; i++) {
    const rnd = lcg(500 + i);
    let s = G.newGame(2, i % 2 ? [0, 1] : [1, 0]);
    while (s.phase !== 'over') s = G.apply(s, s.turn, s.turn === 0 ? botAction(s, rnd) : G.randomAction(s, rnd));
    if (s.end.winners.length === 1 && s.end.winners[0] === 0) wins++;
  }
  assert.ok(wins >= 12, `bot won ${wins}/16`);
});
