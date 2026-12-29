import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Room, BOT_DELAY } from '../public/js/room.js';
import * as G from '../public/js/engine.js';

function playUntilOver(room, tokens, now) {
  let guard = 0;
  while (room.phase === 'play') {
    const p = room.game.turn;
    const seat = room.seats[p];
    if (seat.bot) {
      now += BOT_DELAY;
      assert.equal(room.tick(now), true);
    } else {
      const a = G.randomAction(room.game);
      const msg = room.game.phase === 'place' ? { t: 'place', ...a } : { t: 'turn', ...a };
      assert.equal(room.act(seat.token, msg, now), null);
    }
    if (++guard > 300) throw new Error('room game did not end');
  }
  return now;
}

test('friends join, sit automatically, start and finish a 3-player game', () => {
  const room = new Room('ABCDE', { mode: 3, timer: 0 });
  const a = room.hello(null, 'Ana');
  const b = room.hello(null, 'Ben');
  room.online = new Set([a, b]);
  assert.equal(room.act(a, { t: 'start' }), 'Every seat needs a player or a bot');
  const c = room.hello(null, 'Cy');
  const d = room.hello(null, 'Dee'); // fourth person watches
  room.online = new Set([a, b, c, d]);
  assert.deepEqual(room.seats.map((s) => room.people[s.token].name), ['Ana', 'Ben', 'Cy']);
  assert.equal(room.seatOf(d), -1);
  const v = room.view(d);
  assert.deepEqual(v.watchers, ['Dee']);
  assert.ok(!JSON.stringify(v).includes(a), 'tokens never leak into views');
  assert.equal(room.act(d, { t: 'sit', seat: 0 }), 'That seat is taken');
  assert.equal(room.act(a, { t: 'start' }), null);
  assert.equal(room.phase, 'play');
  assert.equal(room.round, 1);
  // Only the player whose turn it is may act.
  const p = room.game.turn;
  const wrong = room.seats[(p + 1) % 3].token;
  assert.equal(room.act(wrong, { t: 'place', kind: 'S', cell: 0 }), 'Not your turn');
  assert.equal(room.act(d, { t: 'place', kind: 'S', cell: 0 }), 'Not your turn');
  playUntilOver(room, [a, b, c], 1000);
  assert.equal(room.phase, 'over');
  assert.equal(room.log.at(-1).type, 'end');
  assert.equal(room.act(d, { t: 'rematch' }), 'Only players can start a rematch');
  assert.equal(room.act(b, { t: 'rematch' }), null);
  assert.equal(room.round, 2);
  assert.equal(room.phase, 'play');
});

test('seats, mode and timer can change in the lobby only', () => {
  const room = new Room('QWERT', { mode: 3, timer: 90 });
  const a = room.hello(null, 'Ana');
  const b = room.hello(null, 'Ben');
  const c = room.hello(null, 'Cy');
  room.online = new Set([a, b, c]);
  assert.equal(room.act(a, { t: 'mode', mode: 2 }), null);
  assert.equal(room.seats.length, 2);
  assert.equal(room.seatOf(c), -1, 'third player now watches');
  assert.equal(room.act(c, { t: 'mode', mode: 3 }), null);
  assert.equal(room.seatOf(c), 2, 'and sits again when a seat opens');
  assert.equal(room.act(a, { t: 'timer', timer: 45 }), 'Unknown timer');
  assert.equal(room.act(a, { t: 'timer', timer: 60 }), null);
  assert.equal(room.act(c, { t: 'stand' }), null);
  assert.equal(room.act(a, { t: 'bot', seat: 2, on: true }), null);
  assert.equal(room.act(c, { t: 'sit', seat: 2 }), null, 'a person can replace a bot');
  assert.equal(room.seats[2].bot, false);
  // Someone who left can be cleared from their seat; someone present cannot.
  room.online = new Set([a, c]);
  assert.equal(room.act(a, { t: 'stand', seat: 2 }), 'Only they can leave that seat');
  assert.equal(room.act(a, { t: 'stand', seat: 1 }), null);
  assert.equal(room.seats[1].token, null);
  room.act(a, { t: 'bot', seat: 1, on: true });
  room.act(a, { t: 'start' });
  assert.equal(room.act(a, { t: 'mode', mode: 2 }), 'The game has started');
  assert.equal(room.act(a, { t: 'timer', timer: 30 }), 'The game has started');
});

test('the turn timer plays a random turn when it runs out', () => {
  const room = new Room('TIMER', { mode: 2, timer: 30 });
  const a = room.hello(null, 'Ana');
  const b = room.hello(null, 'Ben');
  room.online = new Set([a, b]);
  room.act(a, { t: 'start' }, 0);
  assert.equal(room.deadline, 30000);
  assert.equal(room.wake(), 30000);
  assert.equal(room.tick(29999), false);
  const step = room.game.step;
  assert.equal(room.tick(30000), true);
  assert.equal(room.game.step, step + 1);
  assert.equal(room.log.at(-1).how, 'timeout');
  assert.equal(room.deadline, 60000);
  // Run the whole game on timeouts alone.
  let now = 60000, guard = 0;
  while (room.phase === 'play' && guard++ < 300) { assert.ok(room.tick(now)); now += 30000; }
  assert.equal(room.phase, 'over');
  assert.equal(room.wake(), null);
});

test('bots fill seats and play on their own', () => {
  const room = new Room('BOTSS', { mode: 3, timer: 0 });
  const a = room.hello(null, 'Ana');
  room.online = new Set([a]);
  room.act(a, { t: 'bot', seat: 1, on: true });
  room.act(a, { t: 'bot', seat: 2, on: true });
  assert.equal(room.act(a, { t: 'start' }, 0), null);
  playUntilOver(room, [a], 0);
  assert.equal(room.phase, 'over');
});

test('a seat left empty mid-game can be handed to a bot, and taken back', () => {
  const room = new Room('LEAVE', { mode: 2, timer: 0 });
  const a = room.hello(null, 'Ana');
  const b = room.hello(null, 'Ben');
  room.online = new Set([a, b]);
  room.act(a, { t: 'start' }, 0);
  const bs = room.seatOf(b);
  assert.equal(room.act(a, { t: 'bot', seat: bs, on: true }), 'They are still here');
  room.online = new Set([a]);
  assert.equal(room.act(a, { t: 'bot', seat: bs, on: true }), null);
  assert.equal(room.seats[bs].bot, true);
  assert.equal(room.act(a, { t: 'bot', seat: bs, on: false }), 'Only that player can take the seat back');
  room.online = new Set([a, b]);
  assert.equal(room.act(b, { t: 'bot', seat: bs, on: false }), null);
  assert.equal(room.seats[bs].bot, false);
});

test('rejoining with a saved token keeps your seat and name', () => {
  const room = new Room('BACKK', { mode: 2 });
  const a = room.hello(null, 'Ana');
  const b = room.hello(null, 'Ben');
  assert.equal(room.hello(a, ''), a);
  assert.equal(room.people[a].name, 'Ana');
  assert.equal(room.seatOf(a), 0);
  assert.notEqual(room.hello('forged-token', 'Eve'), 'forged-token');
  const copy = Room.load(JSON.parse(JSON.stringify(room.dump())));
  assert.equal(copy.seatOf(b), 1);
  assert.equal(copy.people[b].name, 'Ben');
  assert.ok(copy.online instanceof Set);
});

test('names are cleaned', () => {
  const room = new Room('NAMES');
  const a = room.hello(null, '  <b>Ana</b>\u0000  the   great and powerful ');
  assert.equal(room.people[a].name, 'bAna/b the great and');
  assert.equal(room.act(a, { t: 'name', name: '   ' }), 'Pick a name');
});

test('one device can play every seat in a local room', () => {
  const room = new Room('LOCAL', { mode: 3, timer: 0, local: true });
  const me = room.hello(null, 'Me');
  assert.ok(room.seats.every((s) => s.token === me));
  room.act(me, { t: 'bot', seat: 2, on: true });
  room.act(me, { t: 'mode', mode: 2 });
  room.act(me, { t: 'mode', mode: 3 });
  assert.equal(room.seats[2].token, me);
  assert.equal(room.act(me, { t: 'start' }, 0), null);
  playUntilOver(room, [me], 0);
  assert.equal(room.phase, 'over');
});
