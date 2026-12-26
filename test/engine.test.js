const test = require('node:test');
const assert = require('node:assert');
const NF = require('../src/engine.js');

const fits = (run, card) => run.round.solution.findIndex((d, i) => !run.round.grid[i] && d === card.digit);

test('puzzles are valid and solvable without guessing', () => {
  const run = NF.newRun(1);
  for (let givens = 44; givens >= 34; givens -= 2) {
    const { puzzle, solution } = NF.makePuzzle(run, givens);
    assert.ok(NF.singlesSolvable(puzzle));
    for (const u of NF.UNITS) assert.strictEqual(new Set(u.cells.map(c => solution[c])).size, 9);
    puzzle.forEach((v, i) => v && assert.strictEqual(v, solution[i]));
  }
});

test('correct placement scores, wrong one costs a heart and the streak', () => {
  const run = NF.newRun(2); NF.startRound(run);
  const card = run.round.hand.find(c => fits(run, c) >= 0);
  const res = NF.play(run, card.id, fits(run, card));
  assert.ok(res.ok && res.total > 0);
  assert.strictEqual(run.round.streak, 1);
  const next = run.round.hand[0];
  const bad = run.round.solution.findIndex((d, i) => !run.round.grid[i] && d !== next.digit);
  assert.strictEqual(NF.play(run, next.id, bad).ok, false);
  assert.strictEqual(run.round.hearts, 2);
  assert.strictEqual(run.round.streak, 0);
  assert.strictEqual(run.round.hand.length, 7);
});

test('discard redraws and uses a charge; save round-trips', () => {
  const run = NF.newRun(3); NF.startRound(run);
  const id = run.round.hand[0].id;
  assert.ok(NF.discard(run, [id]));
  assert.strictEqual(run.round.discards, 2);
  assert.ok(!run.round.hand.some(c => c.id === id));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(run)), run);
});

test('relics change the score', () => {
  const run = NF.newRun(4); NF.startRound(run);
  const card = { id: 0, digit: 4, edition: null };
  const before = NF.scoreFor(run, card, 0, 4, []).total;
  run.relics.push('abacus');
  assert.ok(NF.scoreFor(run, card, 0, 4, []).total > before);
});

test('clearing a round opens a chest, then the shop', () => {
  const run = NF.newRun(5); NF.startRound(run);
  run.round.target = 1;
  const card = run.round.hand.find(c => fits(run, c) >= 0);
  NF.play(run, card.id, fits(run, card));
  assert.strictEqual(run.phase, 'chest');
  assert.strictEqual(run.chest.options.length, 3);
  assert.strictEqual(NF.buy(run, 0), false);
  const money = run.money;
  assert.ok(NF.claim(run, -1));
  assert.strictEqual(run.money, money + NF.SKIP_GOLD);
  assert.strictEqual(run.phase, 'shop');
});

test('one free hint per puzzle, pointing at a correct empty cell', () => {
  const run = NF.newRun(6); NF.startRound(run);
  const h = NF.hint(run);
  assert.strictEqual(run.round.grid[h.cell], 0);
  assert.strictEqual(run.round.solution[h.cell], h.digit);
  assert.strictEqual(NF.hint(run), null);
  NF.startRound(run);
  assert.ok(NF.hint(run));
});

test('chips charge powers, and powers spend the charge', () => {
  const run = NF.newRun(7); NF.startRound(run);
  run.round.target = 1e9;
  assert.strictEqual(NF.usePower(run, 'ward'), null);
  const card = run.round.hand.find(c => fits(run, c) >= 0);
  NF.play(run, card.id, fits(run, card));
  assert.ok(run.charge > 0);
  run.charge = 600; run.powers = ['ward', 'meteor'];
  assert.ok(NF.usePower(run, 'ward'));
  const c = run.round.hand[0];
  const bad = run.round.solution.findIndex((d, i) => !run.round.grid[i] && d !== c.digit);
  assert.ok(NF.play(run, c.id, bad).warded);
  assert.strictEqual(run.round.hearts, 3);
  assert.strictEqual(NF.usePower(run, 'meteor').placed.length, 3);
  assert.strictEqual(run.charge, 600 - 80 - 220);
});

test('reward draft: three rarities, reroll costs gold, old saves still load', () => {
  const run = NF.newRun(8); NF.startRound(run);
  run.round.target = 1;
  const card = run.round.hand.find(c => fits(run, c) >= 0);
  NF.play(run, card.id, fits(run, card));
  assert.ok(run.chest.options.every(o => o.rarity));
  run.money = 10;
  assert.ok(NF.rerollChest(run));
  assert.strictEqual(run.money, 8);
  delete run.powers; delete run.up; delete run.charge;
  assert.deepStrictEqual(NF.migrate(run).powers, ['ward']);
});

test('card potions work on a hand card in a round and on a deck card between rounds', () => {
  const run = NF.newRun(11); NF.startRound(run);
  run.tonics = ['wild'];
  assert.strictEqual(NF.useTonic(run, 0, null), false);
  assert.ok(NF.useTonic(run, 0, run.round.hand[0].id));
  assert.strictEqual(run.round.hand[0].edition, 'wild');
  run.phase = 'shop'; run.tonics = ['wild'];
  const card = run.deck.find(c => !c.edition);
  assert.ok(NF.enchant(run, 0, card.id));
  assert.strictEqual(card.edition, 'wild');
  assert.strictEqual(run.tonics.length, 0);
});
