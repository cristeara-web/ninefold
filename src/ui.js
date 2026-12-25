/* Ninefold UI */
(function () {
'use strict';
const KEY = 'ninefold-save-v1';
const app = document.getElementById('app');
let run = null, notes = {}, ui = {}, sound = true;

const resetUi = () => { ui = { card: null, cell: null, discarding: null, flash: null, wrong: null, last: null }; };
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ run, notes, sound })); } catch {} };

let toastTimer;
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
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
<p>Stuck with a bad hand? Discard. Every puzzle can be solved without guessing.</p></div>`;

function title() {
  return `<h1>NINEFOLD</h1><p class="center dim">A roguelike sudoku of cards, streaks and relics</p>
  ${run && !['won', 'lost'].includes(run.phase) ? btn('continue', `Continue run · Ante ${run.ante}`, 'primary') : ''}
  ${btn('new', 'New run', run && !['won', 'lost'].includes(run.phase) ? '' : 'primary')}
  ${btn('sound', `Sound: ${sound ? 'on' : 'off'}`)}
  ${HELP}`;
}

function ready() {
  const b = NF.BLINDS[run.blind], boss = run.blind === 2 ? NF.BOSSES[run.bossId] : null;
  const next = NF.BOSSES[run.bossId];
  return `<div class="row"><span class="dim">Ante ${run.ante} of ${NF.ANTES}</span><span class="price">$${run.money}</span></div>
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
      ui.cell === i && 'sel', ui.flash === i && 'flash', ui.wrong === i && 'wrong'].filter(Boolean).join(' ');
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
  return `<div class="panel"><div class="row"><span class="${boss ? 'boss' : ''}">Ante ${run.ante} · ${boss ? boss.name : NF.BLINDS[run.blind].name}</span><span class="price">$${run.money}</span></div>
    <div class="row"><span class="num" style="font-size:22px">${r.score.toLocaleString()} <span class="dim">/ ${r.target.toLocaleString()}</span></span><span aria-label="${r.hearts} hearts" style="color:var(--mult)">${'♥'.repeat(r.hearts)}${'♡'.repeat(Math.max(0, r.maxHearts - r.hearts))}</span></div>
    <div class="bar"><i style="width:${Math.min(100, 100 * r.score / r.target)}%"></i></div>
    ${boss ? `<p class="boss" style="font-size:13px">${boss.text}</p>` : ''}</div>
  <div class="calc">${last}</div>
  ${board()}
  <div class="hand">${hand.map(c => btn('card', cardFace(c), `card ${c.edition || ''} ${ui.card === c.id || (ui.discarding && ui.discarding.includes(c.id)) ? 'sel' : ''}`, `data-id="${c.id}"`)).join('')}</div>
  <div class="row">
    ${ui.discarding
      ? btn('dodiscard', `Throw away ${ui.discarding.length}`, 'primary grow', ui.discarding.length ? '' : 'disabled') + btn('discard', 'Cancel')
      : btn('discard', `Discard (${r.discards})`, 'grow', r.discards ? '' : 'disabled') + btn('notes', `Notes: ${ui.noting ? 'on' : 'off'}`, `grow ${ui.noting ? 'on' : ''}`) + btn('menu', 'Menu')}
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
  ${btn('next', 'Next round', 'primary')}`;
}

function end() {
  const won = run.phase === 'won';
  return `<h1 style="font-size:36px">${won ? 'YOU WIN' : 'RUN OVER'}</h1>
  <p class="center">${won ? 'All six antes cleared.' : `You reached ante ${run.ante} with ${run.round.score.toLocaleString()} of ${run.round.target.toLocaleString()}.`}</p>
  <p class="center dim">Best single placement: ${run.best.toLocaleString()} · seed ${run.seed}</p>
  ${btn('new', 'New run', 'primary')}${btn('menu', 'Menu')}`;
}

let screen = 'title';
function render() {
  app.innerHTML = screen === 'title' ? title() : { ready, play, shop, won: end, lost: end }[run.phase]();
  ui.flash = ui.wrong = null;
}

function placeOn(i) {
  const res = NF.play(run, ui.card, i);
  if (!res) return;
  delete notes[i];
  ui.card = null;
  if (res.ok) {
    ui.flash = i; ui.cell = i; ui.last = res;
    tone(res.units.length ? [523, 659, 784, 1047] : [440 + 40 * run.round.streak, 660 + 40 * run.round.streak]);
    // a placed digit can no longer be a pencil mark anywhere it sees
    for (const p of NF.PEERS[i]) if (notes[p]) notes[p] = notes[p].filter(d => d !== run.round.grid[i]);
    if (res.shattered) toast('The glass card shattered.');
    else if (res.units.length) toast(`Completed ${res.units.join(' + ')}!`);
  } else {
    ui.wrong = i; ui.last = null;
    tone([180, 130], 'sawtooth');
    toast('Not there. You lose a heart and the card.');
  }
}

const actions = {
  new() {
    const live = screen === 'title' && run && !['won', 'lost'].includes(run.phase);
    if (live && !ui.confirmNew) { ui.confirmNew = true; toast('Tap New run again to abandon your current run.'); return; }
    run = NF.newRun((Date.now() ^ (Math.random() * 1e9)) >>> 0); notes = {}; resetUi(); screen = 'game';
  },
  continue() { screen = 'game'; },
  menu() { screen = 'title'; resetUi(); },
  sound() { sound = !sound; },
  start() { NF.startRound(run); notes = {}; resetUi(); },
  card(id) {
    id = +id;
    if (ui.discarding) { const d = ui.discarding; d.includes(id) ? d.splice(d.indexOf(id), 1) : d.push(id); return; }
    ui.card = ui.card === id ? null : id; ui.cell = null;
  },
  cell(i) {
    i = +i;
    const r = run.round;
    if (ui.discarding || r.grid[i] || ui.card == null) { ui.cell = i; if (r.grid[i]) ui.card = null; return; }
    if (ui.noting) {
      const c = r.hand.find(x => x.id === ui.card);
      if (c.edition === 'wild') return toast('A wild card has no digit to note.');
      const m = notes[i] || [];
      notes[i] = m.includes(c.digit) ? m.filter(d => d !== c.digit) : [...m, c.digit];
      return;
    }
    placeOn(i);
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
  if (!el || el.disabled) return;
  const before = run && run.phase;
  actions[el.dataset.act](el.dataset.id);
  save(); render();
  if (run && run.phase !== before) {
    window.scrollTo(0, 0);
    if (run.phase === 'shop' || run.phase === 'won') tone([523, 659, 784, 1047, 1319]);
  }
});

// keyboard: 1-9 picks a card of that digit
document.addEventListener('keydown', e => {
  if (screen === 'title' || !run || run.phase !== 'play') return;
  const c = run.round.hand.find(x => String(x.digit) === e.key && x.edition !== 'wild');
  if (c) { ui.card = c.id; render(); }
});

const saved = load();
if (saved && saved.run) { run = saved.run; notes = saved.notes || {}; sound = saved.sound !== false; }
resetUi(); render();
})();
