/* Ninefold UI */
(function () {
'use strict';
const KEY = 'ninefold-save-v1';
const app = document.getElementById('app');
let run = null, notes = {}, ui = {}, sound = true, music = true, crt = false, busy = false;
const PROFILE_KEY = 'ninefold-profile-v1';
let profile = { kills: 0, bosses: 0, wins: 0, flawless: 0, bestCombo: 0, bestHit: 0, hiScore: 0, rounds: 0, trophies: [], outfit: 'ranger' };
try { Object.assign(profile, JSON.parse(localStorage.getItem(PROFILE_KEY)) || {}); } catch {}

const TROPHIES = {
  first:    { name: 'First Blood', text: 'Defeat your first monster', goal: 1, stat: 'kills' },
  hunter:   { name: 'Monster Hunter', text: 'Defeat 100 monsters', goal: 100, stat: 'kills' },
  combo:    { name: 'Combo Master', text: 'Reach a 6 streak', goal: 6, stat: 'bestCombo' },
  smash:    { name: 'Heavy Hitter', text: 'Score 500 in one hit', goal: 500, stat: 'bestHit' },
  flawless: { name: 'Untouchable', text: 'Clear a round with no mistakes', goal: 1, stat: 'flawless' },
  boss:     { name: 'Boss Slayer', text: 'Beat a boss', goal: 1, stat: 'bosses' },
  champion: { name: 'Champion', text: 'Win a full run', goal: 1, stat: 'wins' },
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

const resetUi = () => { ui = { card: null, cell: null, discarding: null, flash: null, wrong: null, last: null }; };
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
const wake = () => { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch {} };
document.addEventListener('pointerdown', wake);

// ---------- saved runs ----------
const SLOTS_KEY = 'ninefold-slots-v1';
let slots = [null, null, null], backup = '';
try { const s = JSON.parse(localStorage.getItem(SLOTS_KEY)); if (Array.isArray(s)) slots = [0, 1, 2].map(i => s[i] || null); } catch {}
const storeSlots = () => { try { localStorage.setItem(SLOTS_KEY, JSON.stringify(slots)); return true; } catch { return false; } };
const snapshot = () => JSON.parse(JSON.stringify({ run, notes, when: Date.now() }));

/* backup codes come from outside, so check every value that reaches the page */
function validSave(d) {
  const num = v => typeof v === 'number' && isFinite(v), card = c => c && num(c.id) && num(c.digit) && (!c.edition || NF.EDITIONS[c.edition]);
  const x = d && d.run;
  if (!x || !['ready', 'play', 'chest', 'shop'].includes(x.phase)) return false;
  if (![x.seed, x.rng, x.ante, x.blind, x.money, x.nextId, x.best].every(num) || !NF.BLINDS[x.blind] || !NF.BOSSES[x.bossId]) return false;
  if (!x.relics.every(i => NF.RELICS[i]) || !x.tonics.every(i => NF.TONICS[i]) || !x.deck.every(card)) return false;
  const r = x.round;
  if (x.phase !== 'ready' && !(r && r.grid.length === 81 && r.solution.length === 81 && r.grid.concat(r.solution, r.hidden).every(num)
    && r.hand.every(card) && r.pile.every(card) && [r.score, r.target, r.hearts, r.maxHearts, r.discards, r.streak].every(num) && (!r.boss || NF.BOSSES[r.boss]))) return false;
  const loot = o => o && (o.kind === 'money' ? num(o.amount) : o.kind === 'card' ? card(o.card) && NF.EDITIONS[o.card.edition] : o.kind === 'relic' ? NF.RELICS[o.id] : NF.TONICS[o.id]);
  if (x.phase === 'chest' && !x.chest.options.every(loot)) return false;
  if ((x.phase === 'chest' || x.phase === 'shop') && !(x.shop.items.every(i => loot(i) && num(i.cost)) && num(x.shop.rerollCost) && x.payout && Object.values(x.payout).every(num))) return false;
  return Object.values(d.notes || {}).every(m => Array.isArray(m) && m.every(num));
}
function restore(d) { run = JSON.parse(JSON.stringify(d.run)); notes = JSON.parse(JSON.stringify(d.notes || {})); resetUi(); screen = 'game'; Scene.revive(); }

const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const btn = (act, label, cls = '', extra = '') => `<button class="${cls}" data-act="${act}" ${extra}>${label}</button>`;
const cardFace = c => c.edition === 'wild' ? '★<small>wild</small>' : `${c.digit}${c.edition ? `<small>${NF.EDITIONS[c.edition].name}</small>` : ''}`;

function relicRow(sellable) {
  if (!run.relics.length) return '<p class="dim">No relics yet. Buy them in the shop.</p>';
  return `<div class="chiprow">${run.relics.map(id => btn('relic', NF.RELICS[id].name + (sellable ? ` · sell $${Math.floor(NF.RELICS[id].cost / 2)}` : ''), 'relic', `data-id="${id}"`)).join('')}</div>`;
}

const HELP = `<div class="panel"><h3>How to play</h3>
<p>Tap a card, then tap the empty cell where that digit belongs. A correct placement scores <b>chips × mult</b>. A wrong one costs a heart.</p>
<p>Reach the target score to clear the round; you don't need to finish the board.</p>
<p>Consecutive correct cards build a streak (more mult). Completing a row, column or box pays a big bonus.</p>
<p>Tap an empty square to see which numbers could go there. Each puzzle gives you one free hint.</p>
<p>Stuck with a bad hand? Discard. Every puzzle can be solved without guessing.</p></div>`;

const live = () => run && !['won', 'lost'].includes(run.phase);
const logo = () => `<div class="logo">${Pixel.text('NINEFOLD', 7, ['#fff6b0', '#ffd23a', '#ff8a3a', '#ff4fa0'], '#5a1a8a')}<div>${Pixel.text('QUEST', 5, ['#c8fbff', '#5af0ff', '#4a8aff'], '#2a1a6a')}</div></div>`;
const heading = (str, colors = ['#fff6b0', '#ffd23a', '#ff8a3a']) => `<div class="center">${Pixel.text(str, 4, colors, '#5a1a8a')}</div>`;

function title() {
  return `<p class="hi">HI-SCORE ${String(profile.hiScore).padStart(7, '0')}</p>
  ${logo()}<div data-scene></div>
  <p class="blink">- PRESS START -</p>
  <nav class="menu">
  ${live() ? btn('continue', `▶ Continue · Ante ${run.ante}`, 'primary') : ''}
  ${btn('new', live() ? 'New game' : '▶ Start game', live() ? '' : 'primary')}
  ${btn('go', '💾 Save / Load', '', 'data-id="saves"')}
  <div class="row">${btn('go', '★ Trophies', 'grow', 'data-id="trophies"')}${btn('go', '? How to play', 'grow', 'data-id="help"')}</div>
  ${btn('go', '⚙ Options', '', 'data-id="options"')}</nav>
  <p class="dim center">A sudoku adventure of cards, combos and monsters</p>`;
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

function help() {
  return `${heading('HOW TO PLAY')}${HELP}
  <div class="panel"><p>Every correct number sends your adventurer to slay a monster. A wrong one lets the monster hit him.</p>
  <p>Clear a round to open a treasure chest, then shop. Trophies unlock new outfits.</p></div>${btn('menu', 'Back', 'primary')}`;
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

function chest() {
  const c = run.chest;
  return `${heading(c.boss ? 'BOSS DOWN!' : 'CLEARED!')}<div data-scene></div>
  <div class="chestbox"><div class="chest">${'<i></i>'.repeat(3)}</div></div>
  <p class="center">${c.flawless ? '<b class="price">FLAWLESS! Bonus gold.</b><br>' : ''}Choose one treasure</p>
  ${c.options.map((o, i) => {
    const d = o.kind === 'money' ? { name: `$${o.amount} gold`, text: 'Spend it at the stall' }
      : o.kind === 'relic' ? NF.RELICS[o.id] : o.kind === 'tonic' ? NF.TONICS[o.id]
      : { name: `${NF.EDITIONS[o.card.edition].name} ${o.card.edition === 'wild' ? 'card' : o.card.digit}`, text: NF.EDITIONS[o.card.edition].text };
    const icon = { money: '💰', relic: '🏺', tonic: '🧪', card: '🃏' }[o.kind];
    return btn('claim', `<span class="icon">${icon}</span><span class="grow"><b>${d.name}</b><span class="dim">${d.text}</span></span>`, 'item loot', `data-id="${i}" style="animation-delay:${0.15 * i}s"`);
  }).join('')}`;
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

function board() {
  const r = run.round;
  const card = r.hand.find(c => c.id === ui.card);
  const focus = card && card.edition !== 'wild' ? card.digit : ui.cell != null && !r.hidden.includes(ui.cell) ? r.grid[ui.cell] : 0;
  return `<div class="board">${r.grid.map((v, i) => {
    const hid = r.hidden.includes(i);
    const cls = ['cell', v && !r.given[i] && 'mine', hid && 'hid', focus && v === focus && !hid && 'same',
      ui.cell === i && 'sel', r.hint === i && !v && 'hint', ui.flash === i && 'flash', ui.wrong === i && 'wrong'].filter(Boolean).join(' ');
    const marks = notes[i] || [];
    const body = hid ? '?' : v ? v : marks.length ? `<span class="notes">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<span>${marks.includes(d) ? d : ''}</span>`).join('')}</span>` : '';
    return btn('cell', body, cls, `data-id="${i}" aria-label="row ${Math.floor(i / 9) + 1} column ${i % 9 + 1} ${hid ? 'hidden' : v || 'empty'}"`);
  }).join('')}</div>`;
}

function play() {
  const r = run.round, boss = r.boss && NF.BOSSES[r.boss];
  const hand = r.hand.slice().sort((a, b) => a.digit - b.digit);
  const last = ui.last ? `<b class="c num">${ui.last.chips}</b>×<b class="m num">${+ui.last.mult.toFixed(1)}</b>= <b class="num" style="background:var(--brass)">${ui.last.total}</b>`
    : `<span class="dim">Streak ${r.streak} · next base mult ×${1 + Math.min(r.streak, 5)}</span>`;
  const picking = !ui.discarding && ui.cell != null && !r.grid[ui.cell];
  const options = picking ? NF.candidates(r.grid.map((v, i) => (r.hidden.includes(i) ? 0 : v)), ui.cell) : [];
  const picker = `<span class="dim">Could be</span>${options.map(d => {
    const held = hand.some(c => c.digit === d && c.edition !== 'wild');
    return btn('pick', d, `pick ${held || ui.noting ? '' : 'missing'} ${r.hint === ui.cell && r.solution[ui.cell] === d ? 'hinted' : ''}`, `data-id="${d}"`);
  }).join('')}`;
  return `<div class="panel"><div class="row"><span class="${boss ? 'boss' : ''}">Ante ${run.ante} · ${boss ? boss.name : NF.BLINDS[run.blind].name}</span><span class="price">$${run.money}</span></div>
    <div class="row"><span class="num" style="font-size:22px">${r.score.toLocaleString()} <span class="dim">/ ${r.target.toLocaleString()}</span></span><span aria-label="${r.hearts} hearts" style="color:var(--mult)">${'♥'.repeat(r.hearts)}${'♡'.repeat(Math.max(0, r.maxHearts - r.hearts))}</span></div>
    <div class="bar"><i style="width:${Math.min(100, 100 * r.score / r.target)}%"></i></div>
    ${boss ? `<p class="boss" style="font-size:13px">${boss.text}</p>` : ''}</div>
  <div data-scene></div>
  <div class="calc">${picking ? picker : last}</div>
  ${board()}
  <div class="hand">${hand.map(c => btn('card', cardFace(c), `card ${c.edition || ''} ${ui.card === c.id || (ui.discarding && ui.discarding.includes(c.id)) ? 'sel' : ''}`, `data-id="${c.id}"`)).join('')}</div>
  <div class="row">
    ${ui.discarding
      ? btn('dodiscard', `Throw away ${ui.discarding.length}`, 'primary grow', ui.discarding.length ? '' : 'disabled') + btn('discard', 'Cancel')
      : btn('hint', r.hint == null ? '💡 Hint' : 'Hint used', 'grow', r.hint == null ? '' : 'disabled') + btn('discard', `Discard ${r.discards}`, 'grow', r.discards ? '' : 'disabled') + btn('notes', 'Notes', `grow ${ui.noting ? 'on' : ''}`) + btn('menu', 'Menu')}
  </div>
  <div class="chiprow">${run.tonics.map((id, i) => btn('tonic', NF.TONICS[id].name, 'tonic', `data-id="${i}" title="${esc(NF.TONICS[id].text)}"`)).join('')}</div>
  ${relicRow(false)}
  <p class="dim center">${r.pile.length} cards left in the deck</p>`;
}

function shop() {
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

let screen = 'title';
function render() {
  const views = { title, help, options, trophies, saves };
  app.innerHTML = screen !== 'game' ? views[screen]() : { ready, play, chest, shop, won: end, lost: end }[run.phase]();
  const slot = app.querySelector('[data-scene]');
  if (slot) slot.replaceWith(Scene.canvas);
  Scene.set({ outfit: profile.outfit, hearts: screen === 'game' && run.round ? run.round.hearts : 3 });
  document.body.classList.toggle('crt', crt);
  app.classList.toggle('playing', screen === 'game' && run.phase === 'play');
  ui.flash = ui.wrong = null;
}

function placeOn(i) {
  const r = run.round, boss = !!r.boss;
  const res = NF.play(run, ui.card, i);
  if (!res) return;
  delete notes[i];
  ui.card = null;
  Scene.set({ hearts: r.hearts });
  if (res.ok) {
    ui.flash = i; ui.cell = i; ui.last = res;
    tone(res.units.length ? [523, 659, 784, 1047] : [440 + 40 * r.streak, 660 + 40 * r.streak], 'square');
    Scene.attack({ damage: res.total, boss, big: res.units.length > 0 || res.total >= 500, streak: r.streak });
    profile.kills++;
    profile.bestCombo = Math.max(profile.bestCombo, r.streak);
    profile.bestHit = Math.max(profile.bestHit, res.total);
    profile.hiScore = Math.max(profile.hiScore, r.score);
    for (const p of NF.PEERS[i]) if (notes[p]) notes[p] = notes[p].filter(d => d !== r.grid[i]);
    if (res.shattered) toast('The glass card shattered.');
    else if (res.units.length) toast(`Completed ${res.units.join(' + ')}!`);
  } else {
    ui.wrong = i; ui.last = null;
    Scene.hurt();
    toast('Not there. You lose a heart and the card.');
  }
  if (run.phase === 'chest' || run.phase === 'won') {
    profile.rounds++;
    if (!r.mistakes) profile.flawless++;
    if (boss) profile.bosses++;
    if (run.phase === 'won') profile.wins++;
    Scene.cheer();
  } else if (run.phase === 'lost') Scene.fall();
  checkTrophies();
}

const actions = {
  new() {
    const live = screen === 'title' && run && !['won', 'lost'].includes(run.phase);
    if (live && !ui.confirmNew) { ui.confirmNew = true; toast('Tap New run again to abandon your current run.'); return; }
    run = NF.newRun((Date.now() ^ (Math.random() * 1e9)) >>> 0); notes = {}; resetUi(); screen = 'game'; Scene.revive();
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
    box.value = backup; box.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch {}
    toast(ok ? 'Code copied. Paste it somewhere safe.' : 'Select the code and copy it.');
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
  claim(i) { if (NF.claim(run, +i)) { tone([659, 880, 1319], 'square'); Scene.coin(); } },
  start() { NF.startRound(run); notes = {}; resetUi(); Scene.revive(); Scene.travel(); },
  card(id) {
    id = +id;
    if (ui.discarding) { const d = ui.discarding; d.includes(id) ? d.splice(d.indexOf(id), 1) : d.push(id); return; }
    ui.card = ui.card === id ? null : id; ui.cell = null;
  },
  cell(i) {
    i = +i;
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
  pick(d) {
    d = +d;
    const r = run.round, i = ui.cell;
    if (ui.noting) {
      const m = notes[i] || [];
      notes[i] = m.includes(d) ? m.filter(x => x !== d) : [...m, d];
      return;
    }
    // spend a plain card before a special one
    const held = r.hand.filter(c => c.digit === d && c.edition !== 'wild').sort((a, b) => !!a.edition - !!b.edition)[0];
    if (!held) return toast(`No ${d} in your hand. Discard to draw new cards, or pick another square.`);
    ui.card = held.id;
    placeOn(i);
  },
  hint() {
    const h = NF.hint(run);
    if (!h) return;
    ui.cell = h.cell; ui.card = null;
    toast(`Hint: row ${Math.floor(h.cell / 9) + 1}, column ${h.cell % 9 + 1} is a ${h.digit}.${h.inHand ? '' : ' Discard to find that card.'}`);
    Scene.say('Over there!'); tone([784, 1047], 'square');
  },
  notes() { ui.noting = !ui.noting; if (ui.noting) toast('Notes: pick a card, tap cells to pencil it in.'); },
  discard() { ui.discarding = ui.discarding ? null : ui.card != null ? [ui.card] : []; ui.card = null; },
  dodiscard() { if (NF.discard(run, ui.discarding)) tone([300, 240]); ui.discarding = null; },
  tonic(i) {
    const t = NF.TONICS[run.tonics[+i]];
    if (NF.useTonic(run, +i, ui.card)) { toast(`${t.name}: ${t.text}`); ui.card = null; tone([600, 800, 600]); }
    else toast(t.edition || t.name === 'Cinder' ? `${t.name}: select a card first. ${t.text}.` : 'Your hearts are already full.');
  },
  relic(id) {
    if (run.phase === 'shop') { NF.sellRelic(run, id); return; }
    toast(`${NF.RELICS[id].name}: ${NF.RELICS[id].text}`);
  },
  buy(i) { if (NF.buy(run, +i)) tone([700, 900]); },
  reroll() { NF.reroll(run); },
  next() { NF.nextRound(run); resetUi(); },
};

app.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled || busy) return;
  const before = run && run.phase, was = screen, same = run;
  actions[el.dataset.act](el.dataset.id);
  save();
  if (before === 'play' && run === same && run.phase !== 'play' && screen === 'game') {
    // let the last fight play out before moving on
    busy = true;
    const next = run.phase; run.phase = 'play'; render(); run.phase = next;
    app.classList.add('frozen');
    setTimeout(() => {
      busy = false; app.classList.remove('frozen'); render(); window.scrollTo(0, 0);
      tone(next === 'lost' ? [330, 262, 196, 131] : [523, 659, 784, 1047, 1319], 'square');
    }, 2000);
    return;
  }
  render();
  if (screen !== was || (run && run.phase !== before)) window.scrollTo(0, 0);
});

// keyboard: 1-9 picks a card of that digit
document.addEventListener('keydown', e => {
  if (screen !== 'game' || busy || !run || run.phase !== 'play') return;
  const c = run.round.hand.find(x => String(x.digit) === e.key && x.edition !== 'wild');
  if (c) { ui.card = c.id; render(); }
});

const saved = load();
if (saved) { run = saved.run; notes = saved.notes || {}; sound = saved.sound !== false; music = saved.music !== false; crt = saved.scan === true; }
Scene.set({ calm: matchMedia('(prefers-reduced-motion: reduce)').matches });
resetUi(); render();
})();
