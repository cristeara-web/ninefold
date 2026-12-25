/* Classic mode: finish the whole sudoku. Pure rules, no DOM. */
(function (root) {
'use strict';
const NF = typeof module !== 'undefined' ? require('./engine.js') : root.NF;
const { rand, UNITS, PEERS } = NF;

const LEVELS = {
  easy:    { name: 'Easy',    text: 'Plenty of givens',                    givens: 42, tier: 1, bonus: 200,  per: 4 },
  medium:  { name: 'Medium',  text: 'Fewer givens, simple logic',          givens: 32, tier: 1, bonus: 450,  per: 6 },
  hard:    { name: 'Hard',    text: 'Needs pairs and box-line logic',      givens: 0,  tier: 2, bonus: 900,  per: 9 },
  extreme: { name: 'Extreme', text: 'Needs advanced techniques',           givens: 0,  tier: 3, bonus: 2000, per: 14 },
};
const PERKS = {
  heart:    { name: 'Stout Heart',  icon: '❤', text: '+2 hearts' },
  shield:   { name: 'Iron Shield',  icon: '🛡', text: 'Your first 2 mistakes cost nothing' },
  sage:     { name: 'Old Sage',     icon: '🦉', text: '+2 extra hints' },
  torch:    { name: 'Torchbearer',  icon: '🔦', text: '6 squares are solved for you' },
  digit:    { name: 'True Sight',   icon: '👁', text: 'Every copy of one digit is solved' },
  box:      { name: 'Skeleton Key', icon: '🗝', text: 'One 3x3 box is solved' },
  greed:    { name: 'Gold Fever',   icon: '💰', text: 'Double chips from this puzzle' },
  phoenix:  { name: 'Second Wind',  icon: '🪶', text: 'Revive once with 2 hearts' },
  vampire:  { name: 'Leech Blade',  icon: '🗡', text: 'Every 8 correct in a row restores a heart' },
  familiar: { name: 'Familiar',     icon: '🐈', text: 'Every 6 correct in a row solves a square' },
};

const BIT = d => 1 << d;
const bits = m => { let n = 0; for (; m; m &= m - 1) n++; return n; };
const ALL = 0x3FE;
const masks = grid => grid.map((v, c) => (v ? 0 : PEERS[c].reduce((m, p) => m & ~BIT(grid[p]), ALL)));

/* Logic solver. tier 1: singles. tier 2: adds pointing/claiming and naked pairs. */
function solvable(puzzle, tier) {
  const g = puzzle.slice(), cand = masks(g);
  const set = (c, d) => { g[c] = d; cand[c] = 0; for (const p of PEERS[c]) cand[p] &= ~BIT(d); };
  const strike = (cells, m) => { let hit = false; for (const c of cells) if (cand[c] & m) { cand[c] &= ~m; hit = true; } return hit; };
  for (;;) {
    let moved = false;
    for (let c = 0; c < 81; c++) if (!g[c] && bits(cand[c]) === 1) { set(c, 31 - Math.clz32(cand[c])); moved = true; }
    for (const u of UNITS) for (let d = 1; d <= 9; d++) {
      const spots = u.cells.filter(c => cand[c] & BIT(d));
      if (spots.length === 1) { set(spots[0], d); moved = true; }
    }
    if (moved) continue;
    if (tier < 2) break;
    for (const u of UNITS) {
      for (let d = 1; d <= 9; d++) {
        const spots = u.cells.filter(c => cand[c] & BIT(d));
        if (spots.length < 2 || spots.length > 3) continue;
        for (const other of UNITS) {
          if (other === u || !spots.every(c => other.cells.includes(c))) continue;
          if (strike(other.cells.filter(c => !spots.includes(c)), BIT(d))) moved = true;
        }
      }
      const pairs = u.cells.filter(c => bits(cand[c]) === 2);
      for (const a of pairs) for (const b of pairs) {
        if (a < b && cand[a] === cand[b] && strike(u.cells.filter(c => c !== a && c !== b), cand[a])) moved = true;
      }
    }
    if (!moved) break;
  }
  return g.every(Boolean);
}

function countSolutions(puzzle, limit = 2) {
  const g = puzzle.slice();
  let found = 0;
  (function search() {
    let best = -1, bestMask = 0, bestN = 10;
    for (let c = 0; c < 81; c++) {
      if (g[c]) continue;
      let m = ALL;
      for (const p of PEERS[c]) m &= ~BIT(g[p]);
      const n = bits(m);
      if (n < bestN) { best = c; bestMask = m; bestN = n; if (n <= 1) break; }
    }
    if (best < 0) { found++; return; }
    for (let d = 1; d <= 9 && found < limit; d++) if (bestMask & BIT(d)) { g[best] = d; search(); g[best] = 0; }
  })();
  return found;
}

function dig(state, solution, keepIf, stopAt) {
  const puzzle = solution.slice(), order = [...Array(81).keys()];
  for (let i = 80; i > 0; i--) { const j = Math.floor(rand(state) * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  let left = 81;
  for (const c of order) {
    if (left <= stopAt) break;
    const keep = puzzle[c];
    puzzle[c] = 0;
    if (keepIf(puzzle)) left--; else puzzle[c] = keep;
  }
  return puzzle;
}

function generate(state, level) {
  const L = LEVELS[level];
  if (L.tier === 1) return NF.makePuzzle(state, L.givens);
  let fallback;
  for (let attempt = 0; attempt < 60; attempt++) {
    const { solution } = NF.makePuzzle(state, 81);
    const puzzle = L.tier === 2 ? dig(state, solution, p => solvable(p, 2), 24) : dig(state, solution, p => countSolutions(p) === 1, 20);
    fallback = { solution, puzzle };
    if (!solvable(puzzle, L.tier - 1)) return fallback;
  }
  return fallback;
}

function newGame(seed, level, up = {}) {
  const game = { seed: seed >>> 0, rng: seed >>> 0, level, phase: 'perk', chips: 0, seconds: 0 };
  const { solution, puzzle } = generate(game, level);
  const ids = Object.keys(PERKS);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rand(game) * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  Object.assign(game, { solution, grid: puzzle, given: puzzle.map(Boolean), offers: ids.slice(0, 3), perk: null, hearts: 5, maxHearts: 5,
    hints: 1 + (up.scholar || 0), hint: null, shield: 0, streak: 0, mistakes: 0, revived: false });
  return game;
}

const empties = g => g.grid.map((v, i) => (v ? -1 : i)).filter(i => i >= 0);
function solve(g, cells) { for (const c of cells) { g.grid[c] = g.solution[c]; g.given[c] = true; if (g.hint === c) g.hint = null; } finish(g); }
const some = (g, n) => { const e = empties(g); const out = []; while (out.length < n && e.length) out.push(e.splice(Math.floor(rand(g) * e.length), 1)[0]); return out; };

function choosePerk(g, index) {
  const id = g.offers[index];
  if (g.phase !== 'perk' || !id) return false;
  g.perk = id; g.phase = 'play';
  if (id === 'heart') { g.hearts += 2; g.maxHearts += 2; }
  else if (id === 'shield') g.shield = 2;
  else if (id === 'sage') g.hints += 2;
  else if (id === 'torch') solve(g, some(g, 6));
  else if (id === 'digit') { const e = empties(g); const d = g.solution[e[Math.floor(rand(g) * e.length)]]; solve(g, e.filter(c => g.solution[c] === d)); }
  else if (id === 'box') { const boxes = UNITS.filter(u => u.type === 'box').map(u => u.cells.filter(c => !g.grid[c])).sort((a, b) => b.length - a.length); solve(g, boxes[0]); }
  return true;
}

function finish(g) {
  if (g.phase !== 'play' || !g.grid.every(Boolean)) return;
  g.phase = 'won';
  g.bonus = (LEVELS[g.level].bonus + 40 * g.hearts) * (g.perk === 'greed' ? 2 : 1);
  g.chips += g.bonus;
}

function place(g, cell, digit) {
  if (g.phase !== 'play' || g.grid[cell]) return null;
  if (digit !== g.solution[cell]) {
    g.streak = 0; g.mistakes++;
    if (g.shield > 0) { g.shield--; return { ok: false, warded: true }; }
    g.hearts--;
    if (g.hearts <= 0) {
      if (g.perk === 'phoenix' && !g.revived) { g.revived = true; g.hearts = 2; return { ok: false, reborn: true }; }
      g.phase = 'lost';
    }
    return { ok: false };
  }
  g.grid[cell] = digit;
  g.streak++;
  if (g.hint === cell) g.hint = null;
  const units = NF.completedUnits(g.grid, cell);
  const chips = (LEVELS[g.level].per + digit + 10 * units.length) * (g.perk === 'greed' ? 2 : 1);
  g.chips += chips;
  const out = { ok: true, cell, digit, chips, units, healed: false, gifted: null };
  if (g.perk === 'vampire' && g.streak % 8 === 0 && g.hearts < g.maxHearts) { g.hearts++; out.healed = true; }
  if (g.perk === 'familiar' && g.streak % 6 === 0 && empties(g).length) { out.gifted = some(g, 1)[0]; solve(g, [out.gifted]); }
  finish(g);
  return out;
}

function hint(g) {
  if (g.phase !== 'play' || g.hints <= 0 || g.hint != null) return null;
  const cand = masks(g.grid), cells = empties(g).sort((a, b) => bits(cand[a]) - bits(cand[b]));
  if (!cells.length) return null;
  g.hints--; g.hint = cells[0];
  return { cell: g.hint, digit: g.solution[g.hint] };
}

const api = { LEVELS, PERKS, solvable, countSolutions, newGame, choosePerk, place, hint };
if (typeof module !== 'undefined') module.exports = api; else root.Classic = api;
})(this);
