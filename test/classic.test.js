const test = require('node:test');
const assert = require('node:assert');
const C = require('../src/classic.js');

for (const level of Object.keys(C.LEVELS)) {
  test(`${level}: unique puzzle of the advertised difficulty`, () => {
    for (let seed = 1; seed <= 4; seed++) {
      const g = C.newGame(seed, level);
      const puzzle = g.grid;
      assert.strictEqual(C.countSolutions(puzzle), 1);
      const tier = C.LEVELS[level].tier;
      if (tier < 3) assert.ok(C.solvable(puzzle, tier));
      if (tier > 1) assert.ok(!C.solvable(puzzle, tier - 1));
    }
  });
}

test('5 hearts, 3 perks, one free hint, and filling the grid wins', () => {
  const g = C.newGame(9, 'easy');
  assert.strictEqual(g.hearts, 5);
  assert.strictEqual(new Set(g.offers).size, 3);
  g.offers[0] = 'greed';
  C.choosePerk(g, 0);
  assert.ok(C.hint(g));
  assert.strictEqual(C.hint(g), null);
  const c = g.grid.indexOf(0);
  C.place(g, c, g.solution[c] % 9 + 1);
  assert.strictEqual(g.hearts, 4);
  for (let i = 0; i < 81; i++) if (!g.grid[i]) C.place(g, i, g.solution[i]);
  assert.strictEqual(g.phase, 'won');
  assert.ok(g.chips > g.bonus);
});

test('running out of hearts loses', () => {
  const g = C.newGame(10, 'medium');
  g.offers[0] = 'sage';
  C.choosePerk(g, 0);
  const c = g.grid.indexOf(0);
  for (let i = 0; i < 5; i++) C.place(g, c, g.solution[c] % 9 + 1);
  assert.strictEqual(g.phase, 'lost');
});
