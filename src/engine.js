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
};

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

function newRun(seed) {
  const run = { seed: seed >>> 0, rng: seed >>> 0, ante: 1, blind: 0, money: 4, relics: [], tonics: [], deck: [], nextId: 1,
                phase: 'ready', round: null, shop: null, best: 0, bossId: null };
  for (let d = 1; d <= 9; d++) for (let i = 0; i < 5; i++) run.deck.push({ id: run.nextId++, digit: d, edition: null });
  run.bossId = pickBoss(run);
  return run;
}
function pickBoss(run) {
  const ids = Object.keys(BOSSES).filter(b => b !== run.bossId);
  return ids[randInt(run, ids.length)];
}

function handSize(run) { return 7 + (has(run, 'satchel') ? 2 : 0) - (boss(run) === 'pinch' ? 2 : 0); }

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
  const hearts = bossId === 'razor' ? 1 : 3 + (has(run, 'talisman') ? 1 : 0);
  run.round = {
    boss: bossId, solution, grid: puzzle, given: puzzle.map(Boolean), hidden,
    pile: shuffle(run, run.deck.map(c => ({ ...c }))), hand: [],
    score: 0, target: targetFor(run.ante, run.blind), hearts, maxHearts: hearts,
    discards: bossId === 'anchor' ? 0 : 3 + (has(run, 'bin') ? 3 : 0), streak: 0, mistakes: 0,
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
  ctx.total = Math.round(ctx.chips * ctx.mult);
  return ctx;
}

function completedUnits(grid, cell) {
  return CELL_UNITS[cell].filter(u => u.cells.every(c => grid[c])).map(u => u.type);
}

function play(run, cardId, cell) {
  const r = run.round;
  if (run.phase !== 'play' || r.grid[cell]) return null;
  const i = r.hand.findIndex(c => c.id === cardId);
  if (i < 0) return null;
  const card = r.hand[i];
  const digit = card.edition === 'wild' ? r.solution[cell] : card.digit;
  r.hand.splice(i, 1);
  if (digit !== r.solution[cell]) {
    r.hearts--; r.streak = 0; r.mistakes++;
    if (boss(run) === 'tax') run.money = Math.max(0, run.money - 3);
    draw(run);
    checkEnd(run);
    return { ok: false };
  }
  r.grid[cell] = digit;
  const units = completedUnits(r.grid, cell);
  const res = scoreFor(run, card, cell, digit, units);
  r.streak++;
  r.score += res.total;
  run.money += res.money;
  run.best = Math.max(run.best, res.total);
  let shattered = false;
  if (card.edition === 'glass' && rand(run) < 0.25) {
    run.deck = run.deck.filter(c => c.id !== card.id); shattered = true;
  }
  draw(run);
  checkEnd(run);
  return { ok: true, chips: res.chips, mult: res.mult, total: res.total, money: res.money, units, shattered };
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
  // soft lock: no card fits any empty cell and nothing left to discard with
  if (!r.discards && !r.hand.some(c => c.edition === 'wild' || r.grid.some((v, i) => !v && r.solution[i] === c.digit))) run.phase = 'lost';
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

/* Treasure for clearing a round. Bosses and flawless rounds pay better. */
function stockChest(run) {
  const isBoss = run.blind === 2, rich = isBoss || !run.round.mistakes;
  const options = [{ kind: 'money', amount: (isBoss ? 6 : 3) + randInt(run, 3) + (rich ? 1 : 0) }];
  const tonics = Object.keys(TONICS), editions = Object.keys(EDITIONS);
  options.push({ kind: 'card', card: { id: run.nextId++, digit: 1 + randInt(run, 9), edition: editions[randInt(run, editions.length)] } });
  const free = shuffle(run, Object.keys(RELICS).filter(id => !has(run, id)));
  if (isBoss && run.relics.length < MAX_RELICS && free.length) options.push({ kind: 'relic', id: free[0] });
  else if (run.tonics.length < MAX_TONICS) options.push({ kind: 'tonic', id: tonics[randInt(run, tonics.length)] });
  else options.push({ kind: 'money', amount: 5 });
  return { boss: isBoss, flawless: !run.round.mistakes, options };
}

function claim(run, index) {
  const o = run.phase === 'chest' && run.chest.options[index];
  if (!o) return false;
  if (o.kind === 'money') run.money += o.amount;
  else if (o.kind === 'card') run.deck.push({ ...o.card });
  else if (o.kind === 'relic') run.relics.push(o.id);
  else run.tonics.push(o.id);
  run.chest = null;
  run.phase = 'shop';
  return true;
}

function stockShop(run) {
  const relics = shuffle(run, Object.keys(RELICS).filter(id => !has(run, id))).slice(0, 2);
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
  reroll, sellRelic, nextRound, useTonic, claim, hint };
if (typeof module !== 'undefined') module.exports = api; else root.NF = api;
})(this);
