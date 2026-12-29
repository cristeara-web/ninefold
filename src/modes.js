/* Race (head to head) and Word Search rules. Pure, no DOM. */
(function (root) {
'use strict';
const NF = typeof module !== 'undefined' ? require('./engine.js') : root.NF;
const { rand } = NF;

/* ---------- race: same seed, same boards for everyone; get as far as you can ---------- */
const RACE = { time: 150, hearts: 3, gain: 4, penalty: 10, stageBonus: 30 };
const givensFor = stage => Math.max(26, 42 - 4 * (stage - 1));
function loadStage(g) {
  const { solution, puzzle } = NF.makePuzzle({ rng: (g.seed + g.stage * 7919) >>> 0 }, givensFor(g.stage));
  Object.assign(g, { solution, grid: puzzle, given: puzzle.map(Boolean) });
}
function newRace(seed, round, now) {
  const g = { seed: seed >>> 0, round, stage: 1, cells: 0, hearts: RACE.hearts, streak: 0, ends: now + RACE.time * 1000, out: false };
  loadStage(g);
  return g;
}
const timeLeft = (g, now) => Math.max(0, Math.ceil((g.ends - now) / 1000));
function tick(g, now) { if (!g.out && now >= g.ends) { g.out = true; return true; } return false; }
function racePlace(g, cell, digit, now) {
  tick(g, now);
  if (g.out || g.grid[cell]) return null;
  if (digit !== g.solution[cell]) {
    g.hearts--; g.streak = 0; g.ends -= RACE.penalty * 1000;
    if (g.hearts <= 0) g.out = true;
    tick(g, now);
    return { ok: false };
  }
  g.grid[cell] = digit; g.cells++; g.streak++; g.ends += RACE.gain * 1000;
  const units = NF.completedUnits(g.grid, cell);
  const cleared = g.grid.every(Boolean);
  if (cleared) { g.stage++; g.ends += RACE.stageBonus * 1000; loadStage(g); }
  return { ok: true, cell, units: cleared ? [] : units, cleared };
}

/* ---------- word search ---------- */
const E = [0, 1], S = [1, 0], SE = [1, 1], NE = [-1, 1], W = [0, -1], N = [-1, 0], NW = [-1, -1], SW = [1, -1];
const WORD_LEVELS = {
  easy:   { name: 'Easy',   text: 'Words run across and down',        size: 9,  words: 7,  dirs: [E, S], bonus: 300 },
  medium: { name: 'Medium', text: 'Adds diagonals',                   size: 11, words: 10, dirs: [E, S, SE, NE], bonus: 700 },
  hard:   { name: 'Hard',   text: 'All eight directions, backwards too', size: 12, words: 13, dirs: [E, S, SE, NE, W, N, NW, SW], bonus: 1500 },
};
const THEMES = {
  Dragons:  'DRAGON SCALE FLAME WING HOARD CLAW FANG ROAR SMOKE CAVE TREASURE KNIGHT EMBER TAIL BEAST LAIR GOLD SHIELD',
  Castle:   'CASTLE TOWER MOAT KING QUEEN THRONE BANNER GUARD ARMOR SWORD CROWN FEAST DUNGEON GATE WALL JESTER LANCE BRIDGE',
  Forest:   'FOREST MOSS FERN OWL FOX DEER ACORN BRANCH ROOT LEAF CREEK TRAIL MUSHROOM BADGER WOLF PINE MAPLE GROVE',
  Ocean:    'OCEAN WAVE CORAL SHARK WHALE TIDE REEF PEARL SQUID ANCHOR SAILOR ISLAND SHELL KELP DOLPHIN HARBOR CRAB STORM',
  Space:    'PLANET COMET ORBIT ROCKET STAR MOON NEBULA GALAXY METEOR SATURN VENUS LASER ALIEN COSMOS NOVA CRATER MARS SUN',
  Winter:   'WINTER SNOW FROST ICICLE SLED MITTEN SCARF COCOA PINE SKATE BLIZZARD FIRE CABIN GLOVE CHILL IGLOO BOOTS FLAKE',
  Arcade:   'ARCADE PIXEL JOYSTICK TOKEN SCORE LEVEL COMBO BONUS PLAYER RETRO NEON CABINET BUTTON LIVES BOSS POWER CREDIT GAME',
  Bakery:   'BREAD MUFFIN SCONE DOUGH FLOUR SUGAR BUTTER OVEN ICING TART PASTRY YEAST HONEY CRUST DONUT WAFFLE CAKE PIE',
};
const WORD_PERKS = {
  heart:  { name: 'Stout Heart', icon: '❤', text: '+2 hearts' },
  sage:   { name: 'Old Sage', icon: '🦉', text: '+2 extra hints' },
  torch:  { name: 'Torchbearer', icon: '🔦', text: '2 words are found for you' },
  greed:  { name: 'Gold Fever', icon: '💰', text: 'Score x1.5' },
  shield: { name: 'Iron Shield', icon: '🛡', text: 'Your first 2 mistakes cost nothing' },
  compass:{ name: 'Compass', icon: '🧭', text: 'First letters of 3 words are marked' },
};
const pickIndex = (s, n) => Math.floor(rand(s) * n);
function shuffled(s, a) { for (let i = a.length - 1; i > 0; i--) { const j = pickIndex(s, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function build(s, level) {
  const L = WORD_LEVELS[level], names = Object.keys(THEMES), theme = names[pickIndex(s, names.length)], n = L.size;
  for (let attempt = 0; attempt < 50; attempt++) {
    const letters = Array(n * n).fill(''), words = [];
    const pool = shuffled(s, THEMES[theme].split(' ').filter(w => w.length <= n)).sort((a, b) => b.length - a.length);
    for (const w of shuffled(s, pool.slice()).sort((a, b) => b.length - a.length)) {
      if (words.length >= L.words) break;
      if (words.some(o => o.word.includes(w) || w.includes(o.word))) continue;
      for (let t = 0; t < 200; t++) {
        const [dr, dc] = L.dirs[pickIndex(s, L.dirs.length)], r = pickIndex(s, n), c = pickIndex(s, n);
        const cells = [...w].map((_, i) => [r + dr * i, c + dc * i]);
        if (!cells.every(([y, x], i) => y >= 0 && y < n && x >= 0 && x < n && (!letters[y * n + x] || letters[y * n + x] === w[i]))) continue;
        cells.forEach(([y, x], i) => { letters[y * n + x] = w[i]; });
        words.push({ word: w, cells: cells.map(([y, x]) => y * n + x), found: false });
        break;
      }
    }
    if (words.length < L.words) continue;
    const filler = words.map(w => w.word).join('');
    return { theme, size: n, letters: letters.map(ch => ch || filler[pickIndex(s, filler.length)]), words };
  }
  throw new Error('could not build a word search');
}

function newWord(seed, level) {
  const g = { seed: seed >>> 0, rng: seed >>> 0, level, phase: 'perk', hearts: 5, maxHearts: 5, hints: 1, shield: 0, score: 0, streak: 0, mistakes: 0, seconds: 0, marks: [] };
  Object.assign(g, build(g, level));
  g.offers = shuffled(g, Object.keys(WORD_PERKS)).slice(0, 3);
  g.perk = null;
  return g;
}
function chooseWordPerk(g, i) {
  const id = g.offers[i];
  if (g.phase !== 'perk' || !id) return false;
  g.perk = id; g.phase = 'play';
  if (id === 'heart') { g.hearts += 2; g.maxHearts += 2; }
  else if (id === 'sage') g.hints += 2;
  else if (id === 'shield') g.shield = 2;
  else if (id === 'torch') shuffled(g, g.words.slice()).slice(0, 2).forEach(w => { w.found = true; });
  else if (id === 'compass') shuffled(g, g.words.slice()).slice(0, 3).forEach(w => g.marks.push(w.cells[0]));
  return true;
}
/* cells on the straight line from a to b, or null if they are not in line */
function line(n, a, b) {
  const r = Math.floor(a / n), c = a % n, dr = Math.floor(b / n) - r, dc = b % n - c;
  if (a === b || (dr && dc && Math.abs(dr) !== Math.abs(dc))) return null;
  const len = Math.max(Math.abs(dr), Math.abs(dc));
  return [...Array(len + 1)].map((_, i) => (r + Math.sign(dr) * i) * n + c + Math.sign(dc) * i);
}
function selectWord(g, a, b) {
  const cells = g.phase === 'play' && line(g.size, a, b);
  if (!cells || cells.length < 3) return null;
  const text = cells.map(c => g.letters[c]).join(''), back = [...text].reverse().join('');
  const hit = g.words.find(w => !w.found && (w.word === text || w.word === back));
  if (!hit) {
    if (g.words.some(w => w.found && (w.word === text || w.word === back))) return null;
    g.streak = 0; g.mistakes++;
    if (g.shield > 0) { g.shield--; return { ok: false, warded: true, cells }; }
    if (--g.hearts <= 0) g.phase = 'lost';
    return { ok: false, cells };
  }
  hit.found = true; hit.cells = cells; g.streak++;
  const mult = 1 + Math.min(g.streak - 1, 5) * 0.5, greed = g.perk === 'greed' ? 1.5 : 1;
  const points = Math.round(hit.word.length * 10 * mult * greed);
  g.score += points;
  g.marks = g.marks.filter(m => !cells.includes(m));
  const out = { ok: true, word: hit.word, points, mult, cells };
  if (g.words.every(w => w.found)) {
    g.phase = 'won';
    g.bonus = Math.round((WORD_LEVELS[g.level].bonus + g.hearts * 40 + Math.max(0, 600 - g.seconds)) * greed);
    g.score += g.bonus;
  }
  return out;
}
function wordHint(g) {
  if (g.phase !== 'play' || g.hints <= 0) return null;
  const w = g.words.find(x => !x.found && !g.marks.includes(x.cells[0]));
  if (!w) return null;
  g.hints--; g.marks.push(w.cells[0]);
  return { word: w.word, cell: w.cells[0] };
}

const api = { RACE, givensFor, newRace, racePlace, tick, timeLeft, WORD_LEVELS, WORD_PERKS, THEMES, newWord, chooseWordPerk, selectWord, wordHint, line };
if (typeof module !== 'undefined') module.exports = api; else root.Modes = api;
})(this);
