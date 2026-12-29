/* Ninefold UI */
(function () {
'use strict';
const KEY = 'ninefold-save-v1';
const app = document.getElementById('app');
let run = null, notes = {}, ui = {}, sound = true, music = true, crt = false, busy = false;
const PROFILE_KEY = 'ninefold-profile-v1';
let profile = { kills: 0, bosses: 0, wins: 0, flawless: 0, bestCombo: 0, bestHit: 0, hiScore: 0, rounds: 0, trophies: [], outfit: 'ranger',
  bank: 0, up: {}, easy: 0, medium: 0, hard: 0, extreme: 0, times: {} };
try { Object.assign(profile, JSON.parse(localStorage.getItem(PROFILE_KEY)) || {}); } catch {}

const TROPHIES = {
  first:    { name: 'First Blood', text: 'Defeat your first monster', goal: 1, stat: 'kills' },
  hunter:   { name: 'Monster Hunter', text: 'Defeat 100 monsters', goal: 100, stat: 'kills' },
  combo:    { name: 'Combo Master', text: 'Reach a 6 streak', goal: 6, stat: 'bestCombo' },
  smash:    { name: 'Heavy Hitter', text: 'Score 500 in one hit', goal: 500, stat: 'bestHit' },
  flawless: { name: 'Untouchable', text: 'Clear a round with no mistakes', goal: 1, stat: 'flawless' },
  boss:     { name: 'Boss Slayer', text: 'Beat a boss', goal: 1, stat: 'bosses' },
  champion: { name: 'Champion', text: 'Win a full run', goal: 1, stat: 'wins' },
  scholar:  { name: 'Scholar', text: 'Solve an Easy sudoku', goal: 1, stat: 'easy' },
  adept:    { name: 'Adept', text: 'Solve a Medium sudoku', goal: 1, stat: 'medium' },
  master:   { name: 'Master', text: 'Solve a Hard sudoku', goal: 1, stat: 'hard' },
  grand:    { name: 'Grandmaster', text: 'Solve an Extreme sudoku', goal: 1, stat: 'extreme' },
};
/* permanent upgrades bought with banked chips */
const UPGRADES = {
  gold:    { name: 'Deep Pockets',  text: '+$3 starting gold in Quest', cost: [300, 700, 1500] },
  spark:   { name: 'Kindling',      text: 'Start a Quest with +60 charge', cost: [250, 600] },
  charge:  { name: 'Lightning Rod', text: '+25% power charge', cost: [400, 900, 1800] },
  discard: { name: 'Quick Hands',   text: '+1 discard each round', cost: [500, 1200] },
  heart:   { name: 'Thick Armour',  text: '+1 heart each Quest round', cost: [900, 2500] },
  hand:    { name: 'Wide Sleeves',  text: '+1 hand size in Quest', cost: [2000] },
  scholar: { name: 'Study Notes',   text: '+1 free hint in Classic', cost: [600, 1500] },
};
function checkTrophies() {
  for (const [id, t] of Object.entries(TROPHIES)) {
    if (profile.trophies.includes(id) || profile[t.stat] < t.goal) continue;
    profile.trophies.push(id);
    const skin = Object.values(Scene.OUTFITS).find(o => o.need === id);
    toast(`★ TROPHY: ${t.name}${skin ? ` · ${skin.name} outfit unlocked` : ''}`);
    Scene.coin(); tone([784, 988, 1175, 1568], 'square');
  }
}

const resetUi = () => { ui = { card: null, cell: null, discarding: null, flash: null, wrong: null, last: null, digit: null, target: null, picker: null, wave: {}, seen: new Set() }; };
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
const save = () => { try {
  localStorage.setItem(KEY, JSON.stringify({ run, notes, sound, music, scan: crt }));
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
} catch {} };

let toastTimer;
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  t.classList.toggle('gold', msg.startsWith('★'));
}

let audio;
function tone(freqs, type = 'triangle') {
  if (!sound) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    freqs.forEach((f, i) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.07;
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.2);
    });
  } catch {}
}

Scene.onSound(k => tone({ slash: [900, 500], boom: [160, 110, 80], hurt: [200, 140, 90], coin: [988, 1319] }[k], k === 'coin' ? 'square' : 'sawtooth'));

// background chiptune: an original 32-step loop
const LEAD = [69,0,72,76,0,74,72,0, 67,0,71,74,0,72,71,0, 65,0,69,72,0,76,74,72, 71,0,74,0,68,71,74,76];
const BASS = [45,45,43,43,41,41,40,40];
let step = 0;
function note(midi, type, vol, len) {
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.type = type; o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len);
}
setInterval(() => {
  if (!music || !audio || document.hidden) return;
  if (LEAD[step]) note(LEAD[step], 'square', 0.022, 0.16);
  if (step % 2 === 0) note(BASS[step >> 2] + (step % 4 ? 12 : 0), 'triangle', 0.06, 0.18);
  step = (step + 1) % LEAD.length;
}, 160);
const wake = () => { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state !== 'running') audio.resume(); } catch {} };
['pointerdown', 'touchend', 'click'].forEach(type => document.addEventListener(type, wake));

// ---------- saved runs ----------
const SLOTS_KEY = 'ninefold-slots-v1';
let slots = [null, null, null], backup = '';
try { const s = JSON.parse(localStorage.getItem(SLOTS_KEY)); if (Array.isArray(s)) slots = [0, 1, 2].map(i => s[i] || null); } catch {}
const storeSlots = () => { try { localStorage.setItem(SLOTS_KEY, JSON.stringify(slots)); return true; } catch { return false; } };
const CLASSIC_KEY = 'ninefold-classic-v1';
let game = null, cnotes = {};
try { const d = JSON.parse(localStorage.getItem(CLASSIC_KEY)); if (d && d.game && d.game.grid.length === 81 && Classic.LEVELS[d.game.level]) { game = d.game; cnotes = d.notes || {}; } } catch {}
const storeClassic = () => { try { localStorage.setItem(CLASSIC_KEY, JSON.stringify({ game, notes: cnotes })); } catch {} };
const snapshot = () => JSON.parse(JSON.stringify({ run, notes, when: Date.now() }));

/* backup codes come from outside, so check every value that reaches the page */
function validSave(d) {
  const num = v => typeof v === 'number' && isFinite(v), card = c => c && num(c.id) && num(c.digit) && (!c.edition || NF.EDITIONS[c.edition]);
  const x = d && d.run;
  if (!x || !['ready', 'play', 'chest', 'shop'].includes(x.phase)) return false;
  if (x.powers && !x.powers.every(i => NF.POWERS[i])) return false;
  if (x.up && !Object.values(x.up).every(num)) return false;
  if (x.charge != null && !num(x.charge)) return false;
  if (![x.seed, x.rng, x.ante, x.blind, x.money, x.nextId, x.best].every(num) || !NF.BLINDS[x.blind] || !NF.BOSSES[x.bossId]) return false;
  if (!x.relics.every(i => NF.RELICS[i]) || !x.tonics.every(i => NF.TONICS[i]) || !x.deck.every(card)) return false;
  const r = x.round;
  if (x.phase !== 'ready' && !(r && r.grid.length === 81 && r.solution.length === 81 && r.grid.concat(r.solution, r.hidden).every(num)
    && r.hand.every(card) && r.pile.every(card) && [r.score, r.target, r.hearts, r.maxHearts, r.discards, r.streak].every(num) && (!r.boss || NF.BOSSES[r.boss]))) return false;
  const loot = o => o && (!o.rarity || ['common', 'rare', 'epic', 'legendary'].includes(o.rarity)) && (o.kind === 'money' || o.kind === 'charge' ? num(o.amount) :
    o.kind === 'power' ? NF.POWERS[o.id] : o.kind === 'stat' ? STATS[o.id] : o.kind === 'card' ? card(o.card) && NF.EDITIONS[o.card.edition] : o.kind === 'relic' ? NF.RELICS[o.id] : NF.TONICS[o.id]);
  if (x.phase === 'chest' && !(x.chest.options.every(loot) && (x.chest.rerollCost == null || num(x.chest.rerollCost)))) return false;
  if ((x.phase === 'chest' || x.phase === 'shop') && !(x.shop.items.every(i => loot(i) && num(i.cost)) && num(x.shop.rerollCost) && x.payout && Object.values(x.payout).every(num))) return false;
  return Object.values(d.notes || {}).every(m => Array.isArray(m) && m.every(num));
}
function restore(d) { run = NF.migrate(JSON.parse(JSON.stringify(d.run))); notes = JSON.parse(JSON.stringify(d.notes || {})); resetUi(); screen = 'game'; Scene.revive(); }

const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const btn = (act, label, cls = '', extra = '') => `<button class="${cls}" data-act="${act}" ${extra}>${label}</button>`;
const cardFace = c => c.edition === 'wild' ? '★<small>wild</small>' : `${c.digit}${c.edition ? `<small>${NF.EDITIONS[c.edition].name}</small>` : ''}`;

function relicRow(sellable) {
  if (!run.relics.length) return '<p class="dim">No relics yet. Buy them in the shop.</p>';
  return `<div class="chiprow">${run.relics.map(id => btn('relic', NF.RELICS[id].name + (sellable ? ` · sell $${Math.floor(NF.RELICS[id].cost / 2)}` : ''), 'relic', `data-id="${id}"`)).join('')}</div>`;
}


const live = () => run && !['won', 'lost'].includes(run.phase);
const logo = () => `<div class="logo">${Pixel.text('NINEFOLD', 7, ['#fff6b0', '#ffd23a', '#ff8a3a', '#ff4fa0'], '#5a1a8a')}<div>${Pixel.text('QUEST', 5, ['#c8fbff', '#5af0ff', '#4a8aff'], '#2a1a6a')}</div></div>`;
const heading = (str, colors = ['#fff6b0', '#ffd23a', '#ff8a3a']) => `<div class="center">${Pixel.text(str, 4, colors, '#5a1a8a')}</div>`;

const bankChip = () => `<span class="bank">◆ ${profile.bank.toLocaleString()} chips</span>`;
function title() {
  return `<p class="hi">HI-SCORE ${String(profile.hiScore).padStart(7, '0')}</p>
  ${logo()}<div data-scene></div>
  <p class="blink">- PRESS START -</p>
  <nav class="menu">
  ${live() ? btn('continue', `▶ Continue Quest · Ante ${run.ante}`, 'primary') : ''}
  ${btn('new', live() ? 'New Quest' : '▶ Start Quest', live() ? '' : 'primary')}
  ${btn('race', '⚔ Race · Head to Head', 'racebtn')}
  ${btn('go', '▦ Classic Sudoku', 'classic', 'data-id="clevel"')}
  ${btn('wmenu', '🔤 Word Hunt <small>BONUS</small>', 'classic')}
  ${btn('boards', '🏆 High Scores')}
  ${btn('go', `<span>⚒ Armory</span>${bankChip()}`, 'row', 'data-id="armory"')}
  <div class="row">${btn('go', '💾 Save / Load', 'grow', 'data-id="saves"')}${btn('go', '★ Trophies', 'grow', 'data-id="trophies"')}</div>
  <div class="row">${btn('go', '? How to play', 'grow', 'data-id="help"')}${btn('go', '⚙ Options', 'grow', 'data-id="options"')}</div></nav>`;
}

function help() {
  return `${heading('HOW TO PLAY')}
  <div class="panel"><h3>Quest</h3><p>Tap a card, then the square where that digit belongs. Correct scores <b>chips × mult</b> and your adventurer slays a monster. Wrong costs a heart.</p>
  <p>Reach the target score to clear the round. Streaks and completed rows, columns and boxes score big.</p></div>
  <div class="panel"><h3>Chips</h3><p>Every chip you earn does two jobs: it <b>charges your powers</b> during a Quest, and it goes into your <b>Bank</b> to buy permanent upgrades in the Armory.</p></div>
  <div class="panel"><h3>Rewards</h3><p>After each round, draft one of three rewards. Rarer ones show up deeper in, after bosses and after flawless rounds. Reroll for gold, or skip for gold.</p></div>
  <div class="panel"><h3>Classic Sudoku</h3><p>Pick a difficulty and one of three perks, then fill the whole board with 5 hearts. Tap a square, then a number.</p></div>
  <div class="panel"><h3>Race</h3><p>Join up to 8 players in a room. Everyone solves the same boards against the clock; the most squares wins.</p></div>
  <div class="panel"><h3>Word Hunt</h3><p>Swipe the hidden words. Each one slays a monster.</p></div>
  ${btn('replay', 'Show the visual tutorials again')}
  ${btn('menu', 'Back', 'primary')}`;
}

function saves() {
  return `${heading('SAVED RUNS')}<p class="dim center">Your current run also saves itself after every move.</p>
  ${slots.map((s, i) => `<div class="panel"><div class="row"><b>Slot ${i + 1}</b><span class="dim">${s ? new Date(s.when).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Empty'}</span></div>
    ${s ? `<p>Ante ${s.run.ante} · ${NF.BLINDS[s.run.blind].name} · $${s.run.money}</p>` : ''}
    <div class="row slotrow">${btn('save', ui.confirm === 'save' + i ? 'Overwrite?' : 'Save here', 'grow', `data-id="${i}" ${live() ? '' : 'disabled'}`)}${btn('load', 'Load', 'grow', `data-id="${i}" ${s ? '' : 'disabled'}`)}${btn('erase', ui.confirm === 'erase' + i ? 'Sure?' : 'Delete', '', `data-id="${i}" ${s ? '' : 'disabled'}`)}</div></div>`).join('')}
  <div class="panel"><b>Backup code</b><p class="dim">Keep it in your notes to restore a run after reinstalling.</p>
    <textarea id="code" rows="3" spellcheck="false" placeholder="Paste a code here to restore it">${esc(backup)}</textarea>
    <div class="row">${btn('export', 'Copy current run', 'grow', live() ? '' : 'disabled')}${btn('import', 'Restore code', 'grow')}</div></div>
  ${btn('menu', 'Back', 'primary')}`;
}

function armory() {
  return `${heading('ARMORY')}<p class="center">${bankChip()}</p><p class="dim center">Permanent upgrades. Quest upgrades apply to new runs.</p>
  ${Object.entries(UPGRADES).map(([id, u]) => {
    const lv = profile.up[id] || 0, cost = u.cost[lv];
    return btn('upgrade', `<span class="grow"><b>${u.name}</b><span class="dim">${u.text}</span><span class="pips">${u.cost.map((_, i) => (i < lv ? '■' : '□')).join('')}</span></span><span class="price">${cost ? '◆ ' + cost : 'MAX'}</span>`,
      'item', `data-id="${id}" ${cost && profile.bank >= cost ? '' : 'disabled'}`);
  }).join('')}${btn('menu', 'Back', 'primary')}`;
}

function options() {
  const opt = (act, label, on) => btn(act, `<span>${label}</span><b>${on ? 'ON' : 'OFF'}</b>`, 'row');
  return `${heading('OPTIONS')}<nav class="menu">${opt('sound', 'Sound effects', sound)}${opt('music', 'Music', music)}${opt('crt', 'CRT screen effect', crt)}</nav>${btn('menu', 'Back', 'primary')}`;
}

function trophies() {
  return `${heading('TROPHIES')}<div data-scene></div>
  <div class="chiprow outfits">${Object.entries(Scene.OUTFITS).map(([id, o]) => {
    const locked = o.need && !profile.trophies.includes(o.need);
    return btn('outfit', locked ? `🔒 ${o.name}` : o.name, profile.outfit === id ? 'on' : '', `data-id="${id}" ${locked ? 'disabled' : ''}`);
  }).join('')}</div>
  ${Object.entries(TROPHIES).map(([id, t]) => {
    const got = profile.trophies.includes(id), skin = Object.values(Scene.OUTFITS).find(o => o.need === id);
    return `<div class="panel trophy ${got ? 'got' : ''}"><span class="star">${got ? '★' : '☆'}</span><div class="grow"><b>${t.name}</b><p class="dim">${t.text}${skin ? ` · unlocks ${skin.name}` : ''}</p></div><span class="dim">${Math.min(profile[t.stat], t.goal)}/${t.goal}</span></div>`;
  }).join('')}${btn('menu', 'Back', 'primary')}`;
}

const STATS = {
  discard: { name: 'Nimble Fingers', text: '+1 discard each round this run' },
  heart:   { name: 'Vigor', text: '+1 heart each round this run' },
  hand:    { name: 'Long Reach', text: '+1 hand size this run' },
};
function boon(o) {
  if (o.kind === 'money') return { icon: '💰', name: `${o.amount} gold`, text: 'Spend it at the stall' };
  if (o.kind === 'charge') return { icon: '🔋', name: 'Surge', text: `+${o.amount} power charge now` };
  if (o.kind === 'relic') return { icon: '🏺', kind: 'Relic', ...NF.RELICS[o.id] };
  if (o.kind === 'power') return { icon: NF.POWERS[o.id].icon, kind: 'Power', name: NF.POWERS[o.id].name, text: `${NF.POWERS[o.id].text} (${NF.POWERS[o.id].cost} charge)` };
  if (o.kind === 'stat') return { icon: '⬆', kind: 'Boost', ...STATS[o.id] };
  if (o.kind === 'tonic') return { icon: '🧪', kind: 'Tonic', ...NF.TONICS[o.id] };
  return { face: `<span class="card ${o.card.edition}">${cardFace(o.card)}</span>`, kind: 'Card', name: `${NF.EDITIONS[o.card.edition].name} card`, text: `${NF.EDITIONS[o.card.edition].text} · joins your deck` };
}
function chest() {
  const c = run.chest, cost = c.rerollCost || 2;
  return `${heading(c.boss ? 'BOSS DOWN!' : 'CLEARED!')}<div data-scene></div>
  <p class="center">${c.flawless ? '<b class="price">FLAWLESS: better odds!</b><br>' : ''}Choose one reward · <span class="price">$${run.money}</span></p>
  ${c.options.map((o, i) => {
    const d = boon(o), rarity = o.rarity || 'common';
    return btn('claim', `${d.face || `<span class="icon">${d.icon}</span>`}<span class="grow"><small class="tag">${rarity}${d.kind ? ' ' + d.kind : ''}</small><b>${d.name}</b><span class="dim">${d.text}</span></span>`,
      `item loot ${rarity}`, `data-id="${i}" style="animation-delay:${0.15 * i}s"`);
  }).join('')}
  <div class="row">${btn('rerollchest', `Reroll · $${cost}`, 'grow', run.money < cost ? 'disabled' : '')}${btn('claim', `Skip · +$${NF.SKIP_GOLD}`, 'grow', 'data-id="-1"')}</div>`;
}

function ready() {
  const b = NF.BLINDS[run.blind], boss = run.blind === 2 ? NF.BOSSES[run.bossId] : null;
  const next = NF.BOSSES[run.bossId];
  return `<div class="row"><span class="dim">Ante ${run.ante} of ${NF.ANTES}</span><span class="price">$${run.money}</span></div>
  ${heading(boss ? 'BOSS FIGHT' : 'GET READY', boss ? ['#ffb0c0', '#ff4f6a'] : undefined)}<div data-scene></div>
  <div class="panel center"><h2 class="${boss ? 'boss' : ''}">${boss ? boss.name : b.name}</h2>
  ${boss ? `<p class="boss">${boss.text}</p>` : ''}
  <p>Score <b class="num">${NF.targetFor(run.ante, run.blind).toLocaleString()}</b> · Reward $${b.reward}</p></div>
  ${boss ? '' : `<p class="dim center">Boss this ante: ${next.name}. ${next.text}.</p>`}
  ${btn('start', 'Deal the board', 'primary')}${relicRow(false)}${btn('menu', 'Menu')}`;
}

function grid({ cells, given, hidden = [], hint, marks, focus, sel }) {
  return `<div class="board">${cells.map((v, i) => {
    const hid = hidden.includes(i);
    const cls = ['cell', v && !given[i] && 'mine', hid && 'hid', focus && v === focus && !hid && 'same', sel === i && 'sel',
      hint === i && !v && 'hint', ui.flash === i && 'flash', ui.wrong === i && 'wrong', ui.wave[i] != null && 'wave'].filter(Boolean).join(' ');
    const m = marks[i] || [];
    const body = hid ? '?' : v ? v : m.length ? `<span class="notes">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<span>${m.includes(d) ? d : ''}</span>`).join('')}</span>` : '';
    const delay = ui.wave[i] != null ? ui.wave[i] : (Math.floor(i / 9) + i % 9) * 22;
    return btn('cell', body, cls, `data-id="${i}" style="animation-delay:${delay}ms" aria-label="row ${Math.floor(i / 9) + 1} column ${i % 9 + 1} ${hid ? 'hidden' : v || 'empty'}"`);
  }).join('')}</div>`;
}

function powerBar() {
  return `<div class="powers">${run.powers.map(id => {
    const p = NF.POWERS[id], ready = run.charge >= p.cost, on = (id === 'ward' && run.round.ward) || (id === 'frenzy' && run.round.frenzy > 0);
    return btn('power', `<i style="width:${Math.min(100, 100 * run.charge / p.cost)}%"></i><span>${p.icon} ${p.name}</span><small>${on ? 'ACTIVE' : ready ? 'READY' : `${run.charge}/${p.cost}`}</small>`,
      `power ${ready && !on ? 'ready' : ''} ${on ? 'on' : ''}`, `data-id="${id}"`);
  }).join('')}</div>`;
}

function play() {
  const r = run.round, boss = r.boss && NF.BOSSES[r.boss];
  const hand = r.hand.slice().sort((a, b) => a.digit - b.digit);
  const card = r.hand.find(c => c.id === ui.card);
  const focus = card && card.edition !== 'wild' ? card.digit : ui.cell != null && !r.hidden.includes(ui.cell) ? r.grid[ui.cell] : 0;
  const last = ui.last ? `<b class="c num">${ui.last.chips}</b>×<b class="m num">${+ui.last.mult.toFixed(1)}</b>= <b class="num total">${ui.last.total}</b>`
    : `<span class="dim">Streak ${r.streak} · next base mult ×${1 + Math.min(r.streak, 5)}${r.frenzy ? ' · FRENZY x3' : ''}</span>`;
  return `<div class="panel hud"><div class="row"><span class="${boss ? 'boss' : ''}">Ante ${run.ante} · ${boss ? boss.name : NF.BLINDS[run.blind].name}</span><span class="price">$${run.money}</span></div>
    <div class="row"><span class="num" style="font-size:22px"><span id="score">${r.score.toLocaleString()}</span> <span class="dim">/ ${r.target.toLocaleString()}</span></span><span class="hearts" aria-label="${r.hearts} hearts">${'♥'.repeat(r.hearts)}${'♡'.repeat(Math.max(0, r.maxHearts - r.hearts))}</span></div>
    <div class="bar"><i id="progress" style="width:${Math.min(100, 100 * r.score / r.target)}%"></i></div>
    ${boss ? `<p class="boss" style="font-size:13px">${boss.text}</p>` : ''}</div>
  <div data-scene></div>
  <div class="calc">${ui.target ? `<b class="prompt">Tap a card for ${ui.target.name}</b>${btn('cancel', 'Cancel')}` : last}</div>
  ${grid({ cells: r.grid, given: r.given, hidden: r.hidden, hint: r.hint, marks: notes, focus, sel: ui.cell })}
  <div class="hand">${hand.map(c => btn('card', cardFace(c), `card ${c.edition || ''} ${ui.seen.has(c.id) ? '' : 'new'} ${ui.card === c.id || (ui.discarding && ui.discarding.includes(c.id)) ? 'sel' : ''}`, `data-id="${c.id}"`)).join('')}</div>
  ${powerBar()}
  <div class="row">
    ${ui.discarding
      ? btn('dodiscard', `Throw away ${ui.discarding.length}`, 'primary grow', ui.discarding.length ? '' : 'disabled') + btn('discard', 'Cancel')
      : btn('hint', r.hint == null ? '💡 Hint' : 'Hint used', 'grow', r.hint == null ? '' : 'disabled') + btn('discard', `Discard ${r.discards}`, 'grow', r.discards ? '' : 'disabled') + btn('notes', 'Notes', `grow ${ui.noting ? 'on' : ''}`) + btn('menu', 'Menu')}
  </div>
  <div class="chiprow">${run.tonics.map((id, i) => btn('tonic', '🧪 ' + NF.TONICS[id].name, 'tonic', `data-id="${i}" title="${esc(NF.TONICS[id].text)}"`)).join('')}</div>
  ${relicRow(false)}
  <p class="dim center">${r.pile.length} cards left in the deck · ${bankChip()}</p>`;
}

/* ---------- Classic mode ---------- */
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const cLive = () => game && ['perk', 'play'].includes(game.phase);
function clevel() {
  return `${heading('CLASSIC')}<div data-scene></div><p class="center dim">Fill the whole board. 5 hearts, one free hint, one perk.</p>
  <nav class="menu">${cLive() ? btn('cresume', `▶ Resume ${Classic.LEVELS[game.level].name}`, 'primary') : ''}
  ${Object.entries(Classic.LEVELS).map(([id, L]) => btn('cnew', `<span class="grow"><b>${L.name}</b><span class="dim">${L.text}</span></span><span class="price">${profile.times[id] ? '⏱ ' + clock(profile.times[id]) : '◆ ' + L.bonus}</span>`, `item level ${id}`, `data-id="${id}"`)).join('')}</nav>
  ${btn('menu', 'Back')}`;
}
function cperk() {
  return `${heading('PICK A PERK')}<div data-scene></div><p class="center">${Classic.LEVELS[game.level].name} · free, pick one of three</p>
  ${game.offers.map((id, i) => {
    const k = Classic.PERKS[id];
    return btn('perk', `<span class="icon">${k.icon}</span><span class="grow"><b>${k.name}</b><span class="dim">${k.text}</span></span>`, 'item loot rare', `data-id="${i}" style="animation-delay:${0.15 * i}s"`);
  }).join('')}${btn('menu', 'Menu')}`;
}
function cplay() {
  const L = Classic.LEVELS[game.level], k = Classic.PERKS[game.perk];
  const focus = ui.cell != null ? game.grid[ui.cell] || ui.digit : ui.digit;
  const left = game.grid.filter(v => !v).length;
  return `<div class="panel hud"><div class="row"><span>${L.name} · <span id="clock">${clock(game.seconds)}</span></span><span class="price">◆ ${game.chips}</span></div>
    <div class="row"><span class="dim">${left} squares left${game.shield ? ` · 🛡 ${game.shield}` : ''}</span><span class="hearts" aria-label="${game.hearts} hearts">${'♥'.repeat(game.hearts)}${'♡'.repeat(Math.max(0, game.maxHearts - game.hearts))}</span></div>
    <div class="bar"><i style="width:${100 * (81 - left) / 81}%"></i></div></div>
  <div data-scene></div>
  <p class="calc dim">${k.icon} ${k.name}: ${k.text}</p>
  ${grid({ cells: game.grid, given: game.given, hint: game.hint, marks: cnotes, focus, sel: ui.cell })}
  <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => btn('num', d, `card ${game.grid.filter(v => v === d).length === 9 ? 'done' : ''}`, `data-id="${d}"`)).join('')}</div>
  <div class="row">${btn('chint', `💡 Hint ${game.hints}`, 'grow', game.hints && game.hint == null ? '' : 'disabled')}${btn('notes', 'Notes', `grow ${ui.noting ? 'on' : ''}`)}${btn('menu', 'Menu')}</div>`;
}
function cend() {
  const won = game.phase === 'won', L = Classic.LEVELS[game.level];
  return `${heading(won ? 'SOLVED!' : 'GAME OVER', won ? undefined : ['#ffb0c0', '#ff4f6a'])}<div data-scene></div>
  <div class="panel center loot"><p>${L.name} · ${clock(game.seconds)} · ${game.mistakes} mistakes</p>
  <p class="price" style="font-size:22px">◆ ${game.chips.toLocaleString()} chips banked</p>${won ? `<p class="dim">Includes a ${game.bonus} solve bonus</p>` : ''}</div>
  ${btn('cnew', `New ${L.name}`, 'primary', `data-id="${game.level}"`)}${btn('go', 'Change difficulty', '', 'data-id="clevel"')}${btn('menu', 'Menu')}`;
}

/* choose a deck card for a potion: one button per distinct card */
function picker() {
  const t = NF.TONICS[run.tonics[ui.picker]];
  const groups = new Map();
  for (const c of run.deck) { const k = c.digit + (c.edition || ''); groups.set(k, { card: c, n: (groups.get(k) || { n: 0 }).n + 1 }); }
  const list = [...groups.values()].sort((a, b) => a.card.digit - b.card.digit);
  return `${heading('CHOOSE A CARD')}<p class="center"><b>🧪 ${t.name}</b><br>${t.text.replace('the selected card', 'one card in your deck')}</p>
  <div class="picker">${list.map(({ card, n }) => btn('enchant', `${cardFace(card)}<em>x${n}</em>`, `card ${card.edition || ''}`, `data-id="${card.id}"`)).join('')}</div>
  ${btn('keep', 'Keep for later')}`;
}

function shop() {
  if (ui.picker != null && NF.targetsCard(run.tonics[ui.picker])) return picker();
  const p = run.payout;
  return `<div class="row"><h2>The Stall</h2><span class="price num" style="font-size:22px">$${run.money}</span></div>
  <p class="dim">Round cleared: +$${p.total} (reward $${p.reward}, hearts $${p.hearts}, interest $${p.interest})</p>
  ${run.shop.items.map((it, i) => {
    const d = it.kind === 'relic' ? NF.RELICS[it.id] : it.kind === 'tonic' ? NF.TONICS[it.id]
      : { name: `${NF.EDITIONS[it.card.edition].name} card`, text: NF.EDITIONS[it.card.edition].text + ' · joins your deck' };
    const face = it.kind === 'card' ? `<span class="card ${it.card.edition}">${cardFace(it.card)}</span>` : '';
    const kind = { relic: 'Relic', tonic: 'Tonic', card: 'Card' }[it.kind];
    return btn('buy', `${face}<span class="grow"><b>${d.name}</b><span class="dim">${kind} · ${d.text}</span></span><span class="price">${it.sold ? 'sold' : '$' + it.cost}</span>`,
      'item', `data-id="${i}" ${NF.canBuy(run, it) ? '' : 'disabled'}`);
  }).join('')}
  ${btn('reroll', `Reroll · $${run.shop.rerollCost}`, '', run.money < run.shop.rerollCost ? 'disabled' : '')}
  <div class="chiprow">${run.tonics.map((id, i) => (NF.targetsCard(id) ? btn('choose', `🧪 Use ${NF.TONICS[id].name}`, 'tonic', `data-id="${i}"`) : '')).join('')}</div>
  <p class="dim">Powers: ${run.powers.map(id => NF.POWERS[id].icon + ' ' + NF.POWERS[id].name).join(' · ')} · charge ${run.charge}/${NF.MAX_CHARGE}</p>
  <p class="dim">Your relics (${run.relics.length}/${NF.MAX_RELICS}) · tonics ${run.tonics.length}/${NF.MAX_TONICS}</p>${relicRow(true)}
  ${btn('next', 'Next round', 'primary')}${btn('menu', 'Menu')}`;
}

function end() {
  const won = run.phase === 'won';
  return `${heading(won ? 'YOU WIN!' : 'GAME OVER', won ? undefined : ['#ffb0c0', '#ff4f6a'])}<div data-scene></div>
  <p class="center">${won ? 'All six antes cleared.' : `You reached ante ${run.ante} with ${run.round.score.toLocaleString()} of ${run.round.target.toLocaleString()}.`}</p>
  <p class="center dim">Best single placement: ${run.best.toLocaleString()} · seed ${run.seed}</p>
  ${btn('new', 'New run', 'primary')}${btn('menu', 'Menu')}`;
}

/*MODES*/
let screen = 'title';
let lastKey = '', shownScore = 0;
const key = () => (screen === 'game' ? 'q-' + run.phase : screen === 'classic' ? 'c-' + game.phase : screen === 'word' ? 'w-' + word.phase
  : screen === 'race' ? 'r-' + (race.view !== 'room' ? 'menu' : race.room.status === 'playing' && race.game && !race.game.out ? 'play' : race.room.status === 'playing' ? 'out' : race.room.status) : screen);
function render() {
  const views = { title, help, options, trophies, saves, armory, clevel, wlevel, boards, name: namescreen, race: raceView };
  const words = { perk: wperk, play: wplay, won: wend, lost: wend };
  const classic = { perk: cperk, play: cplay, won: cend, lost: cend };
  const k = key(), fresh = k !== lastKey;
  if (fresh && lastKey) FX.wipe();
  lastKey = k;
  app.innerHTML = screen === 'game' ? { ready, play, chest, shop, won: end, lost: end }[run.phase]() : screen === 'classic' ? classic[game.phase]() : screen === 'word' ? words[word.phase]() : views[screen]();
  const slot = app.querySelector('[data-scene]');
  if (slot) slot.replaceWith(Scene.canvas);
  const hp = screen === 'game' && run.round ? run.round.hearts : screen === 'classic' ? game.hearts : screen === 'word' ? word.hearts : screen === 'race' && race.game ? race.game.hearts : 3;
  Scene.set({ outfit: profile.outfit, hearts: hp });
  document.body.classList.toggle('crt', crt);
  app.classList.toggle('playing', ['q-play', 'c-play', 'w-play', 'r-play'].includes(k));
  party();
  if (screen === 'boards') fetchBoard();
  app.classList.toggle('enter', fresh);
  if (k === 'q-play') { run.round.hand.forEach(c => ui.seen.add(c.id)); countUp(run.round.score, fresh); }
  ui.flash = ui.wrong = null; ui.wave = {};
  maybeTutorial(k);
}
function countUp(to, fresh) {
  const from = fresh ? to : shownScore; shownScore = to;
  const el = document.getElementById('score');
  if (!el || from >= to) return;
  const start = performance.now();
  (function tick(now) {
    const k = Math.min(1, Math.max(0, (now - start) / 500));
    el.textContent = Math.round(from + (to - from) * k).toLocaleString();
    if (k < 1 && el.isConnected) requestAnimationFrame(tick);
  })(start);
}

/* effects run after the screen is redrawn, so they can find their targets */
let effects = [];
const after = f => effects.push(f);
const $ = sel => app.querySelector(sel);
const cellEl = i => $(`.cell[data-id="${i}"]`);
function waveUnits(cell) {
  const done = NF.UNITS.filter(u => u.cells.includes(cell));
  const g = screen === 'classic' ? game.grid : screen === 'race' ? race.game.grid : run.round.grid;
  done.filter(u => u.cells.every(c => g[c])).forEach(u => u.cells.forEach((c, n) => { ui.wave[c] = n * 45; }));
}

function scored(res, boss) {
  const r = run.round;
  delete notes[res.cell];
  ui.flash = res.cell; ui.cell = res.cell; ui.last = res;
  if (res.units.length) waveUnits(res.cell);
  Scene.attack({ damage: res.total, boss, big: res.units.length > 0 || res.total >= 500, streak: r.streak });
  profile.kills++;
  profile.bank += res.chips;
  profile.bestCombo = Math.max(profile.bestCombo, r.streak);
  profile.bestHit = Math.max(profile.bestHit, res.total);
  profile.hiScore = Math.max(profile.hiScore, r.score);
  for (const p of NF.PEERS[res.cell]) if (notes[p]) notes[p] = notes[p].filter(d => d !== r.grid[res.cell]);
  after(() => {
    const el = cellEl(res.cell);
    FX.fly(el, $('.powers'), '#5af0ff', Math.min(14, 4 + Math.floor(res.chips / 12)));
    FX.burst(el, ['#ffd23a', '#fff'], res.units.length ? 30 : 8);
    res.units.forEach((_, n) => FX.ring(el, ['#5af0ff', '#ff4fa0', '#ffd23a'][n % 3], 130 + n * 40, n * .1));
    if (res.edition) FX.edition(res.edition, el);
    if (res.money) FX.fly(el, $('.hud .price'), '#ffd23a', 6);
    if (res.total >= 500) FX.flash('#ffd23a');
  });
}
function missed(cell, warded, reborn) {
  ui.wrong = cell; ui.last = null;
  if (warded) { toast('Your shield blocked it!'); after(() => FX.ring(cellEl(cell), '#5af0ff', 120)); return; }
  Scene.hurt();
  toast(reborn ? 'A feather burns up and pulls you back!' : 'Not there. You lose a heart.');
  after(() => { FX.flash('#ff2a55'); FX.burst($('.hearts'), ['#ff4fa0', '#ff2a55'], 18, 'shard'); if (reborn) FX.confetti(); });
}
function roundOver(mistakes, boss) {
  if (run.phase !== 'play') Net.record('quest', run.total || 0);
  if (run.phase === 'chest' || run.phase === 'won') {
    profile.rounds++;
    if (!mistakes) profile.flawless++;
    if (boss) profile.bosses++;
    if (run.phase === 'won') profile.wins++;
    Scene.cheer();
    after(() => FX.confetti());
  } else if (run.phase === 'lost') Scene.fall();
}

function placeOn(i) {
  const r = run.round, boss = !!r.boss, card = r.hand.find(c => c.id === ui.card);
  const res = NF.play(run, ui.card, i);
  if (!res) return;
  ui.card = null;
  Scene.set({ hearts: r.hearts });
  if (res.ok) {
    scored(res, boss);
    tone(res.units.length ? [523, 659, 784, 1047] : [440 + 40 * r.streak, 660 + 40 * r.streak], 'square');
    if (res.shattered) { toast('The glass card shattered!'); after(() => FX.edition('glass', $('.hand'))); }
    else if (res.units.length) toast(`Completed ${res.units.join(' + ')}!`);
  } else missed(i, res.warded, res.reborn);
  if (card && card.edition === 'wild' && res.ok) after(() => FX.confetti());
  roundOver(r.mistakes, boss);
  checkTrophies();
}

function enterDigit(i, d) {
  if (!game || game.phase !== 'play' || game.grid[i]) return;
  if (ui.noting) { const m = cnotes[i] || []; cnotes[i] = m.includes(d) ? m.filter(x => x !== d) : [...m, d]; return; }
  const res = Classic.place(game, i, d);
  if (!res) return;
  Scene.set({ hearts: game.hearts });
  if (res.ok) {
    ui.flash = i; delete cnotes[i];
    for (const p of NF.PEERS[i]) if (cnotes[p]) cnotes[p] = cnotes[p].filter(x => x !== d);
    Scene.attack({ damage: res.chips, streak: game.streak, big: res.units.length > 0 });
    profile.kills++; profile.bank += res.chips; profile.bestCombo = Math.max(profile.bestCombo, game.streak);
    if (res.units.length) { waveUnits(i); toast(`Completed ${res.units.join(' + ')}!`); }
    tone(res.units.length ? [523, 659, 784, 1047] : [520, 780], 'square');
    after(() => {
      FX.burst(cellEl(i), ['#ffd23a', '#fff', '#5af0ff'], res.units.length ? 30 : 10);
      FX.fly(cellEl(i), $('.hud .price'), '#5af0ff', 6);
      res.units.forEach((_, n) => FX.ring(cellEl(i), ['#5af0ff', '#ff4fa0', '#ffd23a'][n % 3], 130 + n * 40, n * .1));
      if (res.healed) { FX.ring($('.hearts'), '#7cf08a', 60); toast('Leech Blade restored a heart.'); }
      if (res.gifted != null) { FX.edition('holo', cellEl(res.gifted)); toast('Your familiar solved a square.'); }
    });
  } else missed(i, res.warded, res.reborn);
  if (game.phase === 'won') {
    profile.bank += game.bonus;
    profile[game.level]++;
    const best = profile.times[game.level];
    profile.times[game.level] = best ? Math.min(best, game.seconds) : Math.max(1, game.seconds);
    Scene.cheer(); after(() => FX.confetti());
    Net.record('classic-' + game.level, Math.max(1, game.seconds) + 30 * game.mistakes, true);
  } else if (game.phase === 'lost') Scene.fall();
  checkTrophies();
}

const actions = {
  new() {
    const live = screen === 'title' && run && !['won', 'lost'].includes(run.phase);
    if (live && !ui.confirmNew) { ui.confirmNew = true; toast('Tap New run again to abandon your current run.'); return; }
    run = NF.newRun((Date.now() ^ (Math.random() * 1e9)) >>> 0, profile.up); notes = {}; resetUi(); screen = 'game'; Scene.revive();
  },
  continue() { screen = 'game'; },
  menu() { screen = 'title'; resetUi(); },
  go(id) { screen = id; ui.confirm = null; backup = ''; },
  save(i) {
    i = +i;
    if (slots[i] && ui.confirm !== 'save' + i) { ui.confirm = 'save' + i; return; }
    const before = slots[i];
    slots[i] = snapshot(); ui.confirm = null;
    if (storeSlots()) toast(`Run saved in slot ${i + 1}.`); else { slots[i] = before; toast('Could not save on this device.'); }
  },
  load(i) { if (slots[+i]) { restore(slots[+i]); toast('Run loaded.'); } },
  erase(i) {
    i = +i;
    if (ui.confirm !== 'erase' + i) { ui.confirm = 'erase' + i; return; }
    slots[i] = null; ui.confirm = null; storeSlots();
  },
  export() {
    backup = btoa(JSON.stringify(snapshot()));
    const box = document.getElementById('code');
    box.value = backup; box.select(); box.setSelectionRange(0, backup.length);
    const done = ok => toast(ok ? 'Code copied. Paste it somewhere safe.' : 'Select the code and copy it.');
    const fallback = () => { let ok = false; try { ok = document.execCommand('copy'); } catch {} done(ok); };
    if (navigator.clipboard) navigator.clipboard.writeText(backup).then(() => done(true), fallback); else fallback();
  },
  import() {
    const text = document.getElementById('code').value.trim();
    try {
      const d = JSON.parse(atob(text));
      if (!validSave(d)) throw new Error('bad save');
      restore(d); backup = ''; toast('Run restored.');
    } catch { backup = text; toast('That code is not a valid saved run.'); }
  },
  sound() { sound = !sound; },
  music() { music = !music; },
  crt() { crt = !crt; },
  outfit(id) { profile.outfit = id; Scene.set({ outfit: id }); Scene.say('Looking good!'); },
  claim(i) {
    const el = $(`.loot[data-id="${i}"]`), rarity = +i >= 0 ? run.chest.options[+i].rarity : null;
    const at = el && el.getBoundingClientRect();
    const held = run.tonics.length;
    if (!NF.claim(run, +i)) return;
    offerPick(held);
    tone([659, 880, 1319], 'square'); Scene.coin();
    if (at) { const spot = { getBoundingClientRect: () => at }; after(() => FX.burst(spot, { rare: ['#5af0ff', '#fff'], epic: ['#c77bff', '#fff'], legendary: ['#ffd23a', '#ff4fa0', '#fff'] }[rarity] || ['#ffd23a'], rarity === 'legendary' ? 60 : 26, 'star')); }
  },
  rerollchest() { if (NF.rerollChest(run)) { lastKey = ''; tone([300, 500, 700], 'square'); } },
  upgrade(id) {
    const u = UPGRADES[id], lv = profile.up[id] || 0, cost = u.cost[lv];
    if (!cost || profile.bank < cost) return;
    profile.bank -= cost; profile.up[id] = lv + 1;
    tone([523, 784, 1047, 1568], 'square'); toast(`${u.name} upgraded!`);
    after(() => FX.burst($(`[data-act=upgrade][data-id="${id}"]`), ['#5af0ff', '#ffd23a'], 30, 'star'));
  },
  power(id) {
    const p = NF.POWERS[id], r = run.round, boss = !!r.boss;
    ui.target = null;
    if (run.charge >= p.cost && (id === 'morph' || id === 'sweep') && ui.card == null) { ui.target = { kind: 'power', ref: id, name: p.name }; ui.discarding = null; return; }
    if (run.charge < p.cost) return toast(`${p.name}: ${p.text}. Needs ${p.cost} charge (place correct cards to charge).`);
    const res = NF.usePower(run, id, ui.card);
    if (!res) return toast(id === 'morph' ? 'That card is already Wild. Pick a different one.' : `${p.name} can't be used right now.`);
    ui.card = null; tone([200, 400, 800, 1600], 'sawtooth'); toast(`${p.icon} ${p.name}!`); Scene.say(p.name.toUpperCase() + '!');
    res.placed.forEach(x => scored(x, boss));
    after(() => { FX.flash(id === 'frenzy' ? '#ff7a1a' : '#8a5aff'); FX.ring($('.powers'), '#ffd23a', 200); });
    roundOver(r.mistakes, boss);
    checkTrophies();
  },
  cnew(level) {
    if (cLive() && screen === 'clevel' && ui.confirm !== 'cnew' + level) { ui.confirm = 'cnew' + level; return toast('Tap again to abandon the puzzle in progress.'); }
    game = Classic.newGame((Date.now() ^ (Math.random() * 1e9)) >>> 0, level, profile.up);
    cnotes = {}; resetUi(); screen = 'classic'; Scene.revive(); Scene.travel();
  },
  cresume() { resetUi(); screen = 'classic'; Scene.revive(); },
  perk(i) {
    if (!Classic.choosePerk(game, +i)) return;
    tone([523, 784, 1047], 'square'); Scene.say(Classic.PERKS[game.perk].name + '!');
    after(() => { game.grid.forEach((v, c) => { if (v && ['torch', 'digit', 'box'].includes(game.perk) && Math.random() < .2) FX.ring(cellEl(c), '#ffd23a', 30); }); });
  },
  num(d) {
    d = +d; ui.digit = d;
    if (ui.cell == null || game.grid[ui.cell]) { ui.cell = null; return; }
    enterDigit(ui.cell, d);
  },
  chint() {
    const h = Classic.hint(game);
    if (!h) return;
    ui.cell = h.cell; ui.digit = null;
    toast(`Hint: row ${Math.floor(h.cell / 9) + 1}, column ${h.cell % 9 + 1} is a ${h.digit}.`);
    Scene.say('Over there!'); tone([784, 1047], 'square');
    after(() => FX.ring(cellEl(h.cell), '#7cf08a', 60));
  },
  start() { NF.startRound(run); notes = {}; resetUi(); Scene.revive(); Scene.travel(); },
  card(id) {
    id = +id;
    if (ui.discarding) { const d = ui.discarding; d.includes(id) ? d.splice(d.indexOf(id), 1) : d.push(id); return; }
    if (ui.target) {
      const t = ui.target;
      ui.card = id; ui.target = null;
      actions[t.kind](t.ref);
      return;
    }
    ui.card = ui.card === id ? null : id; ui.cell = null;
  },
  cell(i) {
    i = +i;
    if (screen === 'classic' || screen === 'race') { ui.cell = i; ui.digit = null; return; }
    const r = run.round;
    if (ui.discarding || r.grid[i] || ui.card == null) { ui.cell = i; ui.card = null; return; }
    if (ui.noting) {
      const c = r.hand.find(x => x.id === ui.card);
      if (c.edition === 'wild') return toast('A wild card has no digit to note.');
      const m = notes[i] || [];
      notes[i] = m.includes(c.digit) ? m.filter(d => d !== c.digit) : [...m, c.digit];
      return;
    }
    placeOn(i);
  },
  hint() {
    const h = NF.hint(run);
    if (!h) return;
    ui.cell = h.cell; ui.card = null;
    toast(`Hint: row ${Math.floor(h.cell / 9) + 1}, column ${h.cell % 9 + 1} is a ${h.digit}.${h.inHand ? '' : ' Discard to find that card.'}`);
    Scene.say('Over there!'); tone([784, 1047], 'square');
    after(() => FX.ring(cellEl(h.cell), '#7cf08a', 60));
  },
  notes() { ui.noting = !ui.noting; if (ui.noting) toast(screen === 'classic' ? 'Notes: tap a square, then numbers to pencil them in.' : 'Notes: pick a card, tap squares to pencil it in.'); },
  discard() { ui.discarding = ui.discarding ? null : ui.card != null ? [ui.card] : []; ui.card = null; },
  dodiscard() { if (NF.discard(run, ui.discarding)) tone([300, 240]); ui.discarding = null; },
  tonic(i) {
    const t = NF.TONICS[run.tonics[+i]];
    ui.target = null;
    if (NF.targetsCard(run.tonics[+i]) && ui.card == null) { ui.target = { kind: 'tonic', ref: i, name: t.name }; ui.discarding = null; return; }
    if (NF.useTonic(run, +i, ui.card)) { toast(`${t.name}: ${t.text}`); ui.card = null; tone([600, 800, 600]); }
    else toast('Your hearts are already full.');
  },
  relic(id) {
    if (run.phase === 'shop') { NF.sellRelic(run, id); return; }
    toast(`${NF.RELICS[id].name}: ${NF.RELICS[id].text}`);
  },
  buy(i) { const held = run.tonics.length; if (NF.buy(run, +i)) { tone([700, 900]); offerPick(held); } },
  choose(i) { ui.picker = +i; lastKey = ''; },
  keep() { ui.picker = null; lastKey = ''; },
  enchant(id) {
    const t = NF.TONICS[run.tonics[ui.picker]];
    if (!NF.enchant(run, ui.picker, +id)) return;
    const card = run.deck.find(c => c.id === +id);
    ui.picker = null; lastKey = ''; tone([600, 800, 1200], 'square');
    toast(card ? `${t.name}: your ${card.digit} is now ${NF.EDITIONS[card.edition].name}.` : 'Card destroyed.');
    after(() => { if (card) FX.edition(card.edition, app); });
  },
  cancel() { ui.target = null; },
  reroll() { NF.reroll(run); },
  next() { NF.nextRound(run); resetUi(); },
};

function offerPick(held) { if (run.tonics.length > held && NF.targetsCard(run.tonics[held])) { ui.picker = held; lastKey = ''; } }
function commit() { save(); storeClassic(); if (word) storeWord(); }
function finish() { render(); effects.splice(0).forEach(f => f()); }
function handle(act, id) {
  const before = key(), sameRun = run, sameGame = game;
  (actions[act] || modeActions[act])(id);
  commit();
  const sameWord = before === 'w-play' && screen === 'word' && word.phase !== 'play';
  const ended = sameWord || (before === 'q-play' && screen === 'game' && run === sameRun && run.phase !== 'play') ||
                (before === 'c-play' && screen === 'classic' && game === sameGame && game.phase !== 'play');
  if (ended) {
    // let the last fight play out before moving on
    const holder = sameWord ? word : before === 'q-play' ? run : game, next = holder.phase;
    busy = true; holder.phase = 'play'; finish(); holder.phase = next;
    app.classList.add('frozen');
    setTimeout(() => {
      busy = false; app.classList.remove('frozen'); render(); window.scrollTo(0, 0);
      if (next !== 'lost') FX.confetti();
      tone(next === 'lost' ? [330, 262, 196, 131] : [523, 659, 784, 1047, 1319], 'square');
    }, 2000);
    return;
  }
  finish();
  if (key() !== before) window.scrollTo(0, 0);
}
app.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (el && !el.disabled && !busy) handle(el.dataset.act, el.dataset.id);
});

// classic clock
setInterval(() => {
  if (screen !== 'classic' || !game || game.phase !== 'play' || busy || document.hidden || Tutorial.open) return;
  game.seconds++;
  const el = document.getElementById('clock');
  if (el) el.textContent = clock(game.seconds);
  if (game.seconds % 5 === 0) storeClassic();
}, 1000);

// keyboard: 1-9 picks a card (Quest) or enters a number (Classic)
document.addEventListener('keydown', e => {
  if (busy || Tutorial.open || /TEXTAREA|INPUT/.test(e.target.tagName) || !(e.key >= '1' && e.key <= '9')) return;
  if (key() === 'r-play') return handle('rnum', e.key);
  if (screen === 'classic' && game.phase === 'play') return handle('num', e.key);
  if (screen !== 'game' || run.phase !== 'play') return;
  const c = run.round.hand.find(x => String(x.digit) === e.key && x.edition !== 'wild');
  if (c) { ui.card = c.id; render(); }
});

const saved = load();
if (saved) { run = saved.run && NF.migrate(saved.run); notes = saved.notes || {}; sound = saved.sound !== false; music = saved.music !== false; crt = saved.scan === true; }
Scene.set({ calm: matchMedia('(prefers-reduced-motion: reduce)').matches });
resetUi(); render();
})();
