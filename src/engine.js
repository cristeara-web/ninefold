/* Ninefold engine: pure game rules, no DOM. Works in the browser and in Node. */
(function (root) {
'use strict';

// ---------- randomness (seeded, state lives in the run so saves resume exactly) ----------
function rand(run) {
  let t = (run.rng = (run.rng + 0x6D2B79F5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const randInt = (run, n) => Math.floor(rand(run) * n);
function shuffle(run, a) {
  for (let i = a.length - 1; i > 0; i--) { const j = randInt(run, i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// ---------- sudoku ----------
const UNITS = [];
for (let i = 0; i < 9; i++) {
  UNITS.push({ type: 'row', cells: [...Array(9)].map((_, k) => i * 9 + k) });
  UNITS.push({ type: 'col', cells: [...Array(9)].map((_, k) => k * 9 + i) });
  UNITS.push({ type: 'box', cells: [...Array(9)].map((_, k) => (Math.floor(i / 3) * 3 + Math.floor(k / 3)) * 9 + (i % 3) * 3 + (k % 3)) });
}
const CELL_UNITS = [...Array(81)].map((_, c) => UNITS.filter(u => u.cells.includes(c)));
const PEERS = [...Array(81)].map((_, c) => [...new Set(CELL_UNITS[c].flatMap(u => u.cells))].filter(x => x !== c));

function candidates(grid, c) {
  if (grid[c]) return [];
  const used = new Set(PEERS[c].map(p => grid[p]));
  return [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => !used.has(d));
}

function solvedGrid(run) {
  const order = () => shuffle(run, [0, 1, 2]).flatMap(b => shuffle(run, [0, 1, 2]).map(i => b * 3 + i));
  const rows = order(), cols = order(), digits = shuffle(run, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  return [...Array(81)].map((_, i) => {
    const r = rows[Math.floor(i / 9)], c = cols[i % 9];
    return digits[(3 * (r % 3) + Math.floor(r / 3) + c) % 9];
  });
}

/* Solvable with naked and hidden singles only. This also proves the solution is unique,
   so a player never has to guess. */
function singlesSolvable(puzzle) {
  const g = puzzle.slice();
  let progress = true;
  while (progress) {
    progress = false;
    for (let c = 0; c < 81; c++) {
      if (g[c]) continue;
      const cand = candidates(g, c);
      if (cand.length === 1) { g[c] = cand[0]; progress = true; }
    }
    for (const u of UNITS) {
      for (let d = 1; d <= 9; d++) {
        if (u.cells.some(c => g[c] === d)) continue;
        const spots = u.cells.filter(c => !g[c] && candidates(g, c).includes(d));
        if (spots.length === 1) { g[spots[0]] = d; progress = true; }
      }
    }
  }
  return g.every(Boolean);
}

function makePuzzle(run, givens) {
  const solution = solvedGrid(run), puzzle = solution.slice();
  let left = 81;
  for (const c of shuffle(run, [...Array(81).keys()])) {
    if (left <= givens) break;
    const keep = puzzle[c];
    puzzle[c] = 0;
    if (singlesSolvable(puzzle)) left--; else puzzle[c] = keep;
  }
  return { solution, puzzle };
}

// ---------- content ----------
const EDITIONS = {
  foil:   { name: 'Foil',   text: '+40 chips' },
  holo:   { name: 'Prism',  text: '+6 mult' },
  gilded: { name: 'Gilded', text: '+$2 when placed' },
  glass:  { name: 'Glass',  text: 'x2 mult, 1 in 4 to shatter' },
  wild:   { name: 'Wild',   text: 'Becomes whatever the cell needs' },
};

/* Relics: hook(ctx) edits ctx.chips / ctx.mult / ctx.money. ctx: digit, cell, units[], streak, card, run */
const RELICS = {
  abacus:     { name: 'Brass Abacus',     cost: 4, text: '+25 chips on every placement', hook: x => { x.chips += 25; } },
  candle:     { name: 'Tallow Candle',    cost: 4, text: '+3 mult on every placement', hook: x => { x.mult += 3; } },
  odd:        { name: 'Odd Fellow',       cost: 4, text: 'Odd digits: +4 mult', hook: x => { if (x.digit % 2) x.mult += 4; } },
  even:       { name: 'Even Keel',        cost: 4, text: 'Even digits: +45 chips', hook: x => { if (x.digit % 2 === 0) x.chips += 45; } },
  lowtide:    { name: 'Low Tide',         cost: 5, text: '1, 2, 3: +6 mult', hook: x => { if (x.digit <= 3) x.mult += 6; } },
  summit:     { name: 'Summit Flag',      cost: 5, text: '7, 8, 9: +60 chips', hook: x => { if (x.digit >= 7) x.chips += 60; } },
  surveyor:   { name: 'Surveyor',         cost: 6, text: 'Completed row or column: +8 mult', hook: x => { x.mult += 8 * x.units.filter(u => u !== 'box').length; } },
  boxer:      { name: 'Box Office',       cost: 6, text: 'Completed box: +80 chips and $2', hook: x => { const n = x.units.filter(u => u === 'box').length; x.chips += 80 * n; x.money += 2 * n; } },
  corner:     { name: 'Cornerstone',      cost: 5, text: 'Corner cell of any box: +5 mult', hook: x => { if ([0, 2].includes(x.cell % 3) && [0, 2].includes(Math.floor(x.cell / 9) % 3)) x.mult += 5; } },
  heart:      { name: 'Center Stage',     cost: 5, text: 'Center box: x2 mult', hook: x => { const r = Math.floor(x.cell / 9), c = x.cell % 9; if (r > 2 && r < 6 && c > 2 && c < 6) x.mult *= 2; } },
  diagonal:   { name: 'Crossroads',       cost: 5, text: 'On a main diagonal: x1.5 mult', hook: x => { const r = Math.floor(x.cell / 9), c = x.cell % 9; if (r === c || r + c === 8) x.mult *= 1.5; } },
  metronome:  { name: 'Metronome',        cost: 7, text: 'Streak of 4 or more: x2 mult', hook: x => { if (x.streak >= 4) x.mult *= 2; } },
  lucky7:     { name: 'Lucky Seven',      cost: 6, text: 'Placing a 7: x3 mult', hook: x => { if (x.digit === 7) x.mult *= 3; } },
  tithe:      { name: 'Tithe Box',        cost: 5, text: 'Every 3rd streak step pays $1', hook: x => { if (x.streak % 3 === 0) x.money += 1; } },
  hoard:      { name: "Dragon's Hoard",   cost: 7, text: '+1 mult per $4 you hold', hook: x => { x.mult += Math.floor(x.run.money / 4); } },
  minimal:    { name: 'Lone Wolf',        cost: 6, text: 'x3 mult if this is your only relic', hook: x => { if (x.run.relics.length === 1) x.mult *= 3; } },
  chorus:     { name: 'Chorus',           cost: 8, text: 'Two or more units at once: x3 mult', hook: x => { if (x.units.length >= 2) x.mult *= 3; } },
  collector:  { name: 'Collector',        cost: 7, text: 'Special cards: x1.5 mult', hook: x => { if (x.card.edition) x.mult *= 1.5; } },
  satchel:    { name: 'Deep Satchel',     cost: 6, text: '+2 hand size', passive: true },
  bin:        { name: 'Rag and Bone',     cost: 4, text: '+3 discards each round', passive: true },
  talisman:   { name: 'Talisman',         cost: 6, text: '+1 heart each round', passive: true },
  crown:      { name: 'Sun Crown',        cost: 12, legendary: true, text: 'x2 mult on every placement', hook: x => { x.mult *= 2; } },
  echo:       { name: 'Echo Stone',       cost: 12, legendary: true, text: 'x2 chips: fills Bank and Charge faster', hook: x => { x.chips *= 2; } },
  midas:      { name: 'Midas Glove',      cost: 12, legendary: true, text: '+$1 on every placement', hook: x => { x.money += 1; } },
  phoenix:    { name: 'Phoenix Feather',  cost: 12, legendary: true, text: 'Survive your last heart once, then burns up', passive: true },
};

/* Active powers. Chips you earn charge them up. */
const POWERS = {
  ward:   { name: 'Ward',       icon: '🛡', cost: 80,  text: 'Your next mistake costs no heart' },
  storm:  { name: 'Card Storm', icon: '🌪', cost: 60,  text: 'Throw away your hand and draw a new one' },
  morph:  { name: 'Morph',      icon: '✨', cost: 120, text: 'Selected card becomes Wild' },
  frenzy: { name: 'Frenzy',     icon: '🔥', cost: 150, text: 'Next 3 placements have x3 mult' },
  meteor: { name: 'Meteor',     icon: '☄', cost: 220, text: 'Strikes 3 squares, solving and scoring them' },
  sweep:  { name: 'Sweep',      icon: '⚡', cost: 300, text: 'Solves every square of the selected card\'s digit' },
};
const MAX_POWERS = 3, MAX_CHARGE = 600;
const RARITY = ['common', 'rare', 'epic', 'legendary'];

const TONICS = {
  reveal:  { name: 'Lantern',     cost: 3, text: 'Fills 3 empty cells for you (no score)' },
  heal:    { name: 'Salve',       cost: 3, text: 'Restore 1 heart this round' },
  redraw:  { name: 'Fresh Ink',   cost: 2, text: '+3 discards this round' },
  foil:    { name: 'Tin Leaf',    cost: 3, text: 'Make the selected card Foil', edition: 'foil' },
  holo:    { name: 'Moonwater',   cost: 4, text: 'Make the selected card Prism', edition: 'holo' },
  gilded:  { name: 'Gold Dust',   cost: 3, text: 'Make the selected card Gilded', edition: 'gilded' },
  glass:   { name: 'Sand Kiln',   cost: 4, text: 'Make the selected card Glass', edition: 'glass' },
  wild:    { name: 'Changeling',  cost: 5, text: 'Make the selected card Wild', edition: 'wild' },
  burn:    { name: 'Cinder',      cost: 2, text: 'Destroy the selected card for good' },
};

const BOSSES = {
  fog:    { name: 'The Fog',     text: 'Given digits in three boxes are hidden' },
  miser:  { name: 'The Miser',   text: 'Completing units gives no bonus' },
  anchor: { name: 'The Anchor',  text: 'No discards' },
  pinch:  { name: 'The Pinch',   text: 'Hand size is 2 smaller' },
  static: { name: 'The Static',  text: 'Odd digits score no base chips' },
  razor:  { name: 'The Razor',   text: 'Only 1 heart' },
  tax:    { name: 'The Collector', text: 'Each mistake also costs $3' },
};

// ---------- run ----------
const ANTES = 6;
const BASE_TARGET = [400, 850, 1600, 2800, 4800, 8000];
const BLINDS = [
  { name: 'Warm-up', mult: 1, reward: 3 },
  { name: 'Challenge', mult: 1.5, reward: 4 },
  { name: 'Boss', mult: 2, reward: 5 },
];
const MAX_RELICS = 5, MAX_TONICS = 2;

const has = (run, id) => run.relics.includes(id);
const targetFor = (ante, blind) => Math.round(BASE_TARGET[ante - 1] * BLINDS[blind].mult);
const boss = run => (run.round && run.round.boss) || null;

function newRun(seed, up = {}) {
  const run = { seed: seed >>> 0, rng: seed >>> 0, ante: 1, blind: 0, money: 4 + 3 * (up.gold || 0), relics: [], powers: ['ward'], charge: 60 * (up.spark || 0),
                up: { heart: up.heart || 0, hand: up.hand || 0, discard: up.discard || 0, charge: up.charge || 0 },
                tonics: [], deck: [], nextId: 1,
                phase: 'ready', round: null, shop: null, best: 0, bossId: null };
  for (let d = 1; d <= 9; d++) for (let i = 0; i < 5; i++) run.deck.push({ id: run.nextId++, digit: d, edition: null });
  run.bossId = pickBoss(run);
  return run;
}
/* fill in fields that older saves don't have */
function migrate(run) {
  run.powers = run.powers || ['ward'];
  run.charge = run.charge || 0;
  run.up = run.up || { heart: 0, hand: 0, discard: 0, charge: 0 };
  return run;
}
function pickBoss(run) {
  const ids = Object.keys(BOSSES).filter(b => b !== run.bossId);
  return ids[randInt(run, ids.length)];
}

function handSize(run) { return 7 + run.up.hand + (has(run, 'satchel') ? 2 : 0) - (boss(run) === 'pinch' ? 2 : 0); }

function draw(run) {
  const r = run.round;
  while (r.hand.length < handSize(run) && r.pile.length) r.hand.push(r.pile.pop());
}

function startRound(run) {
  const bossId = run.blind === 2 ? run.bossId : null;
  const givens = 44 - (run.ante - 1) * 2;
  const { solution, puzzle } = makePuzzle(run, givens);
  const hidden = [];
  if (bossId === 'fog') {
    for (const b of shuffle(run, [0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 3))
      for (const c of UNITS[b * 3 + 2].cells) if (puzzle[c]) hidden.push(c);
  }
  const hearts = bossId === 'razor' ? 1 : 3 + run.up.heart + (has(run, 'talisman') ? 1 : 0);
  run.round = {
    boss: bossId, solution, grid: puzzle, given: puzzle.map(Boolean), hidden,
    pile: shuffle(run, run.deck.map(c => ({ ...c }))), hand: [],
    score: 0, target: targetFor(run.ante, run.blind), hearts, maxHearts: hearts,
    discards: bossId === 'anchor' ? 0 : 3 + run.up.discard + (has(run, 'bin') ? 3 : 0), streak: 0, mistakes: 0, frenzy: 0, ward: false,
  };
  run.phase = 'play';
  draw(run);
}

/* Score a correct placement. Returns the breakdown without changing the run. */
function scoreFor(run, card, cell, digit, units) {
  const r = run.round;
  const ctx = { run, card, cell, digit, units, streak: r.streak + 1, money: 0,
                chips: boss(run) === 'static' && digit % 2 ? 0 : 10 + digit * 2,
                mult: 1 + Math.min(r.streak, 5) };
  if (boss(run) !== 'miser') {
    ctx.chips += 40 * units.length;
    ctx.mult += 3 * units.length;
  }
  if (card.edition === 'foil') ctx.chips += 40;
  if (card.edition === 'holo') ctx.mult += 6;
  if (card.edition === 'gilded') ctx.money += 2;
  // additive relics resolve before multiplicative ones because of the order in RELICS
  for (const id of Object.keys(RELICS)) if (has(run, id) && RELICS[id].hook) RELICS[id].hook(ctx);
  if (card.edition === 'glass') ctx.mult *= 2;
  if (r.frenzy > 0) ctx.mult *= 3;
  ctx.total = Math.round(ctx.chips * ctx.mult);
  return ctx;
}

function completedUnits(grid, cell) {
  return CELL_UNITS[cell].filter(u => u.cells.every(c => grid[c])).map(u => u.type);
}

function loseHeart(run) {
  const r = run.round;
  r.hearts--;
  if (r.hearts <= 0 && has(run, 'phoenix')) {
    run.relics = run.relics.filter(id => id !== 'phoenix');
    r.hearts = 1;
    return true;
  }
  return false;
}

/* put a correct digit on the board and collect everything it earns */
function place(run, card, cell) {
  const r = run.round, digit = r.solution[cell];
  r.grid[cell] = digit;
  const units = completedUnits(r.grid, cell);
  const res = scoreFor(run, card, cell, digit, units);
  r.streak++;
  if (r.frenzy > 0) r.frenzy--;
  r.score += res.total;
  run.total = (run.total || 0) + res.total;
  run.money += res.money;
  run.best = Math.max(run.best, res.total);
  const gain = Math.round(res.chips * (1 + 0.25 * run.up.charge));
  run.charge = Math.min(MAX_CHARGE, run.charge + gain);
  return { ok: true, cell, digit, chips: res.chips, mult: res.mult, total: res.total, money: res.money, units, edition: card.edition };
}

function play(run, cardId, cell) {
  const r = run.round;
  if (run.phase !== 'play' || r.grid[cell]) return null;
  const i = r.hand.findIndex(c => c.id === cardId);
  if (i < 0) return null;
  const card = r.hand[i];
  r.hand.splice(i, 1);
  if (card.edition !== 'wild' && card.digit !== r.solution[cell]) {
    r.streak = 0; r.mistakes++;
    const warded = r.ward;
    let reborn = false;
    if (warded) r.ward = false;
    else {
      reborn = loseHeart(run);
      if (boss(run) === 'tax') run.money = Math.max(0, run.money - 3);
    }
    draw(run);
    checkEnd(run);
    return { ok: false, warded, reborn };
  }
  const res = place(run, card, cell);
  res.shattered = false;
  if (card.edition === 'glass' && rand(run) < 0.25) {
    run.deck = run.deck.filter(c => c.id !== card.id); res.shattered = true;
  }
  draw(run);
  checkEnd(run);
  return res;
}

/* Returns { placed: [...] } for the animations, or null if the power can't be used now. */
function usePower(run, id, cardId) {
  const r = run.round, p = POWERS[id];
  if (run.phase !== 'play' || !p || !run.powers.includes(id) || run.charge < p.cost) return null;
  const card = r.hand.find(c => c.id === cardId), placed = [];
  if (id === 'ward') { if (r.ward) return null; r.ward = true; }
  else if (id === 'storm') { r.hand = []; draw(run); }
  else if (id === 'morph') { if (!card || card.edition === 'wild') return null; card.edition = 'wild'; }
  else if (id === 'frenzy') r.frenzy = 3;
  else {
    let cells = r.grid.map((v, i) => (v ? -1 : i)).filter(i => i >= 0);
    if (id === 'sweep') {
      if (!card || card.edition === 'wild') return null;
      cells = cells.filter(c => r.solution[c] === card.digit);
    } else cells = shuffle(run, cells).slice(0, 3);
    if (!cells.length) return null;
    for (const c of cells) placed.push(place(run, { id: 0, digit: r.solution[c], edition: null }, c));
  }
  run.charge -= p.cost;
  if (placed.length) run.charge = Math.max(0, run.charge - placed.reduce((n, x) => n + x.chips, 0)); // powers don't refill themselves
  checkEnd(run);
  return { placed };
}

function discard(run, ids) {
  const r = run.round;
  if (run.phase !== 'play' || !r.discards || !ids.length) return false;
  r.hand = r.hand.filter(c => !ids.includes(c.id));
  r.discards--;
  draw(run);
  checkEnd(run);
  return true;
}

function checkEnd(run) {
  const r = run.round;
  if (run.phase !== 'play') return;
  if (r.score >= r.target) return win(run);
  if (r.hearts <= 0 || !r.hand.length || r.grid.every(Boolean)) { run.phase = 'lost'; return; }
  // soft lock: no card fits any empty cell, nothing to discard with and no power that helps
  const escape = run.powers.some(id => ['storm', 'morph', 'meteor'].includes(id) && run.charge >= POWERS[id].cost);
  if (!r.discards && !escape && !r.hand.some(c => c.edition === 'wild' || r.grid.some((v, i) => !v && r.solution[i] === c.digit))) run.phase = 'lost';
}

function win(run) {
  const reward = BLINDS[run.blind].reward, hearts = run.round.hearts;
  const interest = Math.min(5, Math.floor(run.money / 5));
  run.money += reward + hearts + interest;
  run.payout = { reward, hearts, interest, total: reward + hearts + interest };
  if (run.ante === ANTES && run.blind === 2) { run.phase = 'won'; return; }
  run.phase = 'chest';
  run.chest = stockChest(run);
  stockShop(run);
}

/* Reward draft in the style of the big roguelikes: three choices with a rarity each,
   better odds deeper in and after bosses, plus reroll and skip. */
function rollRarity(run, isBoss, flawless) {
  const luck = (run.ante - 1) * 3 + (flawless ? 8 : 0);
  const n = rand(run) * 100 + luck;
  const tier = n >= 97 ? 3 : n >= 82 ? 2 : n >= 52 ? 1 : 0;
  return isBoss ? Math.max(1, tier) : tier;
}
function boonPool(run, tier) {
  const card = edition => ({ kind: 'card', card: { id: run.nextId++, digit: 1 + randInt(run, 9), edition } });
  const relics = run.relics.length >= MAX_RELICS ? [] : Object.keys(RELICS).filter(id => !has(run, id) &&
    (tier === 3 ? RELICS[id].legendary : !RELICS[id].legendary && (tier === 2 ? RELICS[id].cost >= 6 : RELICS[id].cost < 6))).map(id => ({ kind: 'relic', id }));
  const powers = Object.keys(POWERS).filter(id => !run.powers.includes(id) && run.powers.length < MAX_POWERS &&
    (tier === 1 ? POWERS[id].cost <= 150 : tier === 2 ? POWERS[id].cost > 150 : false)).map(id => ({ kind: 'power', id }));
  const stat = (id, max) => (run.up[id] < max ? [{ kind: 'stat', id }] : []);
  if (tier === 0) return [{ kind: 'money', amount: 5 + randInt(run, 3) }, card('foil'), card('gilded'), { kind: 'charge', amount: 200 },
    ...(run.tonics.length < MAX_TONICS ? [{ kind: 'tonic', id: Object.keys(TONICS)[randInt(run, Object.keys(TONICS).length)] }] : [])];
  if (tier === 1) return [...shuffle(run, relics).slice(0, 2), ...powers, card('holo'), card('glass'), ...stat('discard', 4)];
  if (tier === 2) return [...shuffle(run, relics).slice(0, 2), ...powers, card('wild'), ...stat('heart', 2), ...stat('hand', 3)];
  return relics.length ? relics : [{ kind: 'money', amount: 20 }];
}
function stockChest(run, rerollCost = 2, isBoss = run.blind === 2, flawless = !run.round.mistakes) {
  const options = [], seen = new Set();
  while (options.length < 3) {
    const tier = rollRarity(run, isBoss, flawless);
    let pool = boonPool(run, tier).filter(o => !seen.has(o.kind + (o.id || (o.card && o.card.edition) || '')));
    if (!pool.length) pool = [{ kind: 'money', amount: 6 + options.length }];
    const o = pool[randInt(run, pool.length)];
    seen.add(o.kind + (o.id || (o.card && o.card.edition) || ''));
    options.push({ ...o, rarity: RARITY[tier] });
  }
  return { boss: isBoss, flawless, rerollCost, options };
}
function rerollChest(run) {
  const c = run.phase === 'chest' && run.chest;
  const cost = c ? c.rerollCost || 2 : 0;
  if (!c || run.money < cost) return false;
  run.money -= cost;
  run.chest = stockChest(run, cost + 2, c.boss, c.flawless);
  return true;
}
const SKIP_GOLD = 4;

function claim(run, index) {
  if (run.phase !== 'chest') return false;
  const o = run.chest.options[index];
  if (index === -1) run.money += SKIP_GOLD;
  else if (!o) return false;
  else if (o.kind === 'money') run.money += o.amount;
  else if (o.kind === 'card') run.deck.push({ ...o.card });
  else if (o.kind === 'relic') run.relics.push(o.id);
  else if (o.kind === 'power') run.powers.push(o.id);
  else if (o.kind === 'stat') run.up[o.id]++;
  else if (o.kind === 'charge') run.charge = Math.min(MAX_CHARGE, run.charge + o.amount);
  else run.tonics.push(o.id);
  run.chest = null;
  run.phase = 'shop';
  return true;
}

/* One free hint per puzzle: point at an easy cell, preferring one the hand can fill right now. */
function hint(run) {
  const r = run.round;
  if (run.phase !== 'play' || r.hint != null) return null;
  const inHand = c => r.hand.some(k => k.edition === 'wild' || k.digit === r.solution[c]);
  const visible = r.grid.map((v, i) => (r.hidden.includes(i) ? 0 : v));
  const rank = c => (inHand(c) ? 0 : 100) + candidates(visible, c).length;
  const empty = r.grid.map((v, i) => (v ? -1 : i)).filter(i => i >= 0).sort((a, b) => rank(a) - rank(b));
  if (!empty.length) return null;
  r.hint = empty[0];
  return { cell: r.hint, digit: r.solution[r.hint], inHand: inHand(r.hint) };
}

function stockShop(run) {
  const relics = shuffle(run, Object.keys(RELICS).filter(id => !has(run, id) && !RELICS[id].legendary)).slice(0, 2);
  const tonics = shuffle(run, Object.keys(TONICS)).slice(0, 2);
  const editions = Object.keys(EDITIONS);
  const cards = [0, 1].map(() => ({ id: run.nextId++, digit: 1 + randInt(run, 9), edition: editions[randInt(run, editions.length)] }));
  run.shop = {
    rerollCost: run.shop ? run.shop.rerollCost : 3,
    items: [
      ...relics.map(id => ({ kind: 'relic', id, cost: RELICS[id].cost })),
      ...tonics.map(id => ({ kind: 'tonic', id, cost: TONICS[id].cost })),
      ...cards.map(card => ({ kind: 'card', card, cost: 3 })),
    ],
  };
}

function canBuy(run, item) {
  if (!item || item.sold || run.money < item.cost) return false;
  if (item.kind === 'relic') return run.relics.length < MAX_RELICS;
  if (item.kind === 'tonic') return run.tonics.length < MAX_TONICS;
  return true;
}
function buy(run, index) {
  const item = run.shop.items[index];
  if (run.phase !== 'shop' || !canBuy(run, item)) return false;
  run.money -= item.cost; item.sold = true;
  if (item.kind === 'relic') run.relics.push(item.id);
  else if (item.kind === 'tonic') run.tonics.push(item.id);
  else run.deck.push({ ...item.card });
  return true;
}
function reroll(run) {
  const cost = run.shop.rerollCost;
  if (run.phase !== 'shop' || run.money < cost) return false;
  run.money -= cost;
  stockShop(run);
  run.shop.rerollCost = cost + 1;
  return true;
}
function sellRelic(run, id) {
  if (!has(run, id) || run.phase !== 'shop') return false;
  run.relics = run.relics.filter(r => r !== id);
  run.money += Math.floor(RELICS[id].cost / 2);
  return true;
}
function nextRound(run) {
  if (run.phase !== 'shop') return;
  run.shop = null; run.round = null;
  run.blind++;
  if (run.blind > 2) { run.blind = 0; run.ante++; run.bossId = pickBoss(run); }
  run.phase = 'ready';
}

const targetsCard = id => !!TONICS[id] && (!!TONICS[id].edition || id === 'burn');

/* Between rounds, a card potion can be used on any card in the deck. */
function enchant(run, index, cardId) {
  const id = run.tonics[index], card = run.deck.find(c => c.id === cardId);
  if ((run.phase !== 'shop' && run.phase !== 'ready') || !targetsCard(id) || !card) return false;
  run.tonics.splice(index, 1);
  if (id === 'burn') run.deck = run.deck.filter(c => c !== card);
  else card.edition = TONICS[id].edition;
  return true;
}

function useTonic(run, index, cardId) {
  const id = run.tonics[index], r = run.round, t = TONICS[id];
  if (!t || run.phase !== 'play') return false;
  const card = r.hand.find(c => c.id === cardId);
  if ((t.edition || id === 'burn') && !card) return false;
  if (id === 'heal' && r.hearts >= r.maxHearts) return false;
  run.tonics.splice(index, 1);
  if (t.edition) {
    card.edition = t.edition;
    const own = run.deck.find(c => c.id === card.id);
    if (own) own.edition = t.edition;
  } else if (id === 'burn') {
    r.hand = r.hand.filter(c => c !== card);
    run.deck = run.deck.filter(c => c.id !== card.id);
    draw(run);
  } else if (id === 'heal') r.hearts++;
  else if (id === 'redraw') r.discards += 3;
  else if (id === 'reveal') {
    const empty = shuffle(run, r.grid.map((v, i) => (v ? -1 : i)).filter(i => i >= 0));
    for (const c of empty.slice(0, 3)) { r.grid[c] = r.solution[c]; r.given[c] = true; }
  }
  checkEnd(run);
  return true;
}

const api = { rand, UNITS, PEERS, candidates, singlesSolvable, makePuzzle, EDITIONS, RELICS, TONICS, BOSSES, BLINDS, ANTES,
  MAX_RELICS, MAX_TONICS, targetFor, newRun, handSize, startRound, scoreFor, completedUnits, play, discard, canBuy, buy,
  reroll, sellRelic, nextRound, useTonic, claim, hint,
  targetsCard, enchant, POWERS, MAX_POWERS, MAX_CHARGE, SKIP_GOLD, rerollChest, usePower, migrate };
if (typeof module !== 'undefined') module.exports = api; else root.NF = api;
})(this);
