import test from 'node:test';
import assert from 'node:assert';
import { newRoom, join, leave, message, sweep, cleanName } from '../server/worker.js';

test('names are cleaned and rude ones refused', () => {
  assert.strictEqual(cleanName('  Ada<script> '), 'Adascript');
  assert.strictEqual(cleanName('x'), null);
  assert.strictEqual(cleanName('sh it'), null);
});

test('a room: host starts, progress only moves forward, ends when all are out', () => {
  const room = newRoom();
  assert.strictEqual(join(room, 'a', 'Ada', 'ranger', 0), null);
  assert.strictEqual(join(room, 'b', 'Bo', 'mage', 0), null);
  assert.strictEqual(message(room, 'b', { type: 'start' }, 0, () => 0.5), false);
  assert.ok(message(room, 'a', { type: 'start' }, 0, () => 0.5));
  assert.strictEqual(join(room, 'c', 'Cy', 'ranger', 0), 'started');
  message(room, 'a', { type: 'progress', round: 1, cells: 9, stage: 1, hearts: 2 }, 1);
  message(room, 'a', { type: 'progress', round: 1, cells: 3, stage: 1, hearts: 2, out: true }, 2);
  assert.strictEqual(room.players.a.cells, 9);
  assert.strictEqual(room.status, 'playing');
  leave(room, 'b', 1000);
  sweep(room, 40000);
  assert.strictEqual(room.status, 'done');
});

test('rooms hold 8 players and the host role passes on', () => {
  const room = newRoom();
  for (let i = 0; i < 8; i++) assert.strictEqual(join(room, 'p' + i, 'P' + i, 'ranger', 0), null);
  assert.strictEqual(join(room, 'p9', 'P9', 'ranger', 0), 'full');
  leave(room, 'p0', 0);
  assert.strictEqual(room.host, 'p1');
});
