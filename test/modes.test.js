const test = require('node:test');
const assert = require('node:assert');
const M = require('../src/modes.js');

test('race: same seed gives the same boards, clearing one leads to a harder one', () => {
  const a = M.newRace(42, 1, 0), b = M.newRace(42, 1, 0);
  assert.deepStrictEqual(a.grid, b.grid);
  const first = a.grid.filter(Boolean).length;
  const todo = a.grid.map((v, i) => [v, i]).filter(x => !x[0]);
  let res;
  for (const [, i] of todo) res = M.racePlace(a, i, a.solution[i], 0);
  assert.ok(res.cleared);
  assert.strictEqual(a.stage, 2);
  assert.strictEqual(a.cells, todo.length);
  assert.ok(a.grid.filter(Boolean).length < first);
});

test('race: mistakes cost time and hearts, and the clock ends it', () => {
  const g = M.newRace(1, 1, 0), i = g.grid.indexOf(0);
  M.racePlace(g, i, g.solution[i] % 9 + 1, 0);
  assert.strictEqual(g.hearts, 2);
  assert.strictEqual(M.timeLeft(g, 0), 140);
  assert.ok(M.tick(g, 140000));
  assert.strictEqual(M.racePlace(g, i, g.solution[i], 140001), null);
});

test('word search: every word is in the grid and can be found either way round', () => {
  for (const level of Object.keys(M.WORD_LEVELS)) for (let seed = 1; seed <= 30; seed++) {
    const g = M.newWord(seed, level);
    assert.strictEqual(g.words.length, M.WORD_LEVELS[level].words);
    for (const w of g.words) assert.strictEqual(w.cells.map(c => g.letters[c]).join(''), w.word);
    g.offers[0] = 'heart'; M.chooseWordPerk(g, 0);
    g.words.forEach((w, n) => assert.ok(M.selectWord(g, n % 2 ? w.cells[0] : w.cells.at(-1), n % 2 ? w.cells.at(-1) : w.cells[0]).ok));
    assert.strictEqual(g.phase, 'won');
    assert.ok(g.score > 0);
  }
});
