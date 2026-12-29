/* ---------- race, word search, leaderboards, names, tutorials ---------- */
let word = null, race = { view: 'menu' };
const WORD_KEY = 'ninefold-word-v1';
try { const d = JSON.parse(localStorage.getItem(WORD_KEY)); if (d && d.words && d.letters.length === d.size * d.size && Modes.WORD_LEVELS[d.level]) word = d; } catch {}
const storeWord = () => { try { localStorage.setItem(WORD_KEY, JSON.stringify(word)); } catch {} };
const wLive = () => word && ['perk', 'play'].includes(word.phase);

const demo = cells => `<div class="demo">${cells.map(c => `<i class="${c[1] || ''}">${c[0]}</i>`).join('')}</div>`;
const TUTORIALS = {
  quest: ['Quest', [
    { sel: '.hand', title: 'Your hand', text: 'These digit cards are your moves. Tap one.' },
    { sel: '.board', title: 'Place it', text: 'Then tap the square where it belongs. Each row, column and box holds 1 to 9 once.' },
    { sel: '.scene', title: 'Fight!', text: 'A right number beats a monster. A wrong one costs a heart.' },
    { sel: '.hud', title: 'Beat the target', text: 'Reach the score to clear the round. Streaks and completed lines score big.' },
    { sel: '.powers', title: 'Powers', text: 'Chips charge these. Tap one when it glows.' },
  ]],
  classic: ['Classic Sudoku', [
    { sel: '.board', title: 'Pick a square', text: 'Tap any empty square.' },
    { sel: '.pad', title: 'Enter a number', text: 'Then tap the number that belongs there. A wrong one costs a heart.' },
    { sel: '.hud', title: 'Fill the board', text: 'Solve every square to win. The clock is running, so faster ranks higher.' },
  ]],
  word: ['Word Search', [
    { sel: '.ws', title: 'Swipe a word', text: 'Drag from its first letter to its last. You can also tap one end, then the other.' },
    { sel: '.wordlist', title: 'Find them all', text: 'Each word found slays a monster. Finding several in a row multiplies your score.' },
    { sel: '.hud', title: 'Hearts', text: 'A swipe that is not on the list costs a heart.' },
  ]],
  race: ['Race', [
    { art: demo([['🧙'], ['⚔️'], ['🧝'], ['⚔️'], ['🥷']]), title: 'Race your friends', text: 'Make a room and share its 4-letter code. Up to 8 players get the same boards.' },
    { art: demo([['7', 'good'], ['+4s', 'good'], ['✗', 'bad'], ['−10s', 'bad']]), title: 'Beat the clock', text: 'Right numbers add time. Mistakes take time and one of your 3 hearts.' },
    { art: demo([['1', ''], ['➜'], ['2', ''], ['➜'], ['3', 'good']]), title: 'Go the farthest', text: 'Each cleared board leads to a harder one. No hints, no perks. Most squares solved wins.' },
  ]],
};
function maybeTutorial(k) {
  const id = { 'q-play': 'quest', 'c-play': 'classic', 'w-play': 'word', 'r-menu': 'race' }[k];
  profile.tut = profile.tut || {};
  if (!id || profile.tut[id] || Tutorial.open) return;
  Tutorial.offer(TUTORIALS[id][0], TUTORIALS[id][1], () => { profile.tut[id] = true; save(); window.scrollTo(0, 0); });
}

/* names and leaderboards */
function nameForm(why) {
  return `<div class="panel"><b>Choose your player name</b><p class="dim">${why} Everyone can see it, so don't use your real name.</p>
  <input id="pname" maxlength="12" autocomplete="off" placeholder="2 to 12 characters" value="${esc(Net.name)}">${btn('setname', 'Save name', 'primary')}</div>`;
}
const BOARD_NAMES = { quest: 'Quest score', race: 'Race distance', 'classic-easy': 'Easy time', 'classic-medium': 'Medium time', 'classic-hard': 'Hard time', 'classic-extreme': 'Extreme time', 'word-easy': 'Words Easy', 'word-medium': 'Words Medium', 'word-hard': 'Words Hard' };
let lb = { board: 'quest', period: 'all', data: {}, asked: {} };
const showValue = (board, v) => (board.startsWith('classic') ? clock(v) : board === 'race' ? `${v} squares` : v.toLocaleString());
function fetchBoard(force) {
  const k = lb.board + lb.period;
  if (!force && (lb.asked[k] || lb.data[k])) return;
  lb.asked[k] = true;
  Net.top(lb.board, lb.period).then(d => { lb.data[k] = d; }, () => { lb.data[k] = { error: true }; }).then(() => { lb.asked[k] = false; if (screen === 'boards') render(); });
}
function boards() {
  const d = lb.data[lb.board + lb.period];
  const rows = !d ? '<p class="center dim">Loading…</p>' : d.error ? `<p class="center dim">Can't reach the leaderboard. It works in the Android app and on the website with an internet connection.</p>${btn('lbretry', 'Try again')}`
    : !d.top.length ? '<p class="center dim">No scores yet. Be the first!</p>'
    : `<ol class="lb">${d.top.map((r, i) => `<li class="${r.you ? 'you' : ''}"><span>${['🥇', '🥈', '🥉'][i] || i + 1}</span><b>${esc(r.name)}</b><em>${showValue(lb.board, r.value)}</em></li>`).join('')}</ol>${d.you ? `<p class="center">You are <b class="price">#${d.you.rank}</b> with ${showValue(lb.board, d.you.value)}</p>` : ''}`;
  return `${heading('HIGH SCORES')}${Net.name ? `<p class="center dim">Playing as <b>${esc(Net.name)}</b> ${btn('go', 'Change', 'small', 'data-id="name"')}</p>` : nameForm('Your best scores are posted once you have a name.')}
  <div class="chiprow tabs">${Object.entries(BOARD_NAMES).map(([id, n]) => btn('lbboard', n, lb.board === id ? 'on' : '', `data-id="${id}"`)).join('')}</div>
  <div class="row">${btn('lbperiod', 'This week', `grow ${lb.period === 'week' ? 'on' : ''}`, 'data-id="week"')}${btn('lbperiod', 'All time', `grow ${lb.period === 'all' ? 'on' : ''}`, 'data-id="all"')}</div>
  ${rows}${lb.board.startsWith('classic') ? '<p class="dim center">Each mistake adds 30 seconds.</p>' : ''}${btn('menu', 'Back', 'primary')}`;
}
function namescreen() { return `${heading('YOUR NAME')}${nameForm('It shows on leaderboards and in race rooms.')}${btn('go', 'Back', '', 'data-id="boards"')}`; }

/* ----- race ----- */
const PLAYER_COLORS = ['#3f9a5a', '#4a7ae0', '#e05a5a', '#e0a030', '#b060d0', '#30b0b0', '#e070b0', '#90a040'];
const me = () => race.room && race.room.players.find(p => p.you);
function sendProgress() {
  const g = race.game;
  if (g && race.sock) race.sock.send({ type: 'progress', round: g.round, cells: g.cells, stage: g.stage, hearts: g.hearts, out: g.out });
}
function party() {
  if (screen !== 'race' || !race.room) return Scene.party(null);
  const mine = race.game;
  Scene.party(race.room.players.map(p => ({ name: p.you ? 'YOU' : p.name, you: p.you, order: p.order, color: PLAYER_COLORS[p.order % 8], cells: p.you && mine ? mine.cells : p.cells, out: p.you && mine ? mine.out : p.out })));
}
function standings() {
  const list = race.room.players.map(p => (p.you && race.game ? { ...p, cells: race.game.cells, stage: race.game.stage, hearts: race.game.hearts, out: race.game.out } : p))
    .sort((a, b) => b.cells - a.cells);
  return `<ol class="lb">${list.map((p, i) => `<li class="${p.you ? 'you' : ''} ${p.out ? 'gone' : ''}"><span>${i + 1}</span><b><u style="background:${PLAYER_COLORS[p.order % 8]}"></u>${esc(p.name)}</b><small>${p.out ? 'OUT' : '♥'.repeat(Math.max(0, p.hearts))} · board ${p.stage}</small><em>${p.cells}</em></li>`).join('')}</ol>`;
}
function raceView() {
  if (race.view === 'menu' || race.view === 'connecting') {
    return `${heading('RACE')}<div data-scene></div><p class="center dim">Head to head, up to 8 players. Same boards, one clock. Who gets the farthest?</p>
    ${Net.name ? `<p class="center dim">Playing as <b>${esc(Net.name)}</b></p>` : nameForm('Your rivals will see it.')}
    <nav class="menu">${btn('rcreate', 'Create a room', 'primary', Net.name && race.view === 'menu' ? '' : 'disabled')}
    <div class="row"><input id="rcode" maxlength="4" autocomplete="off" autocapitalize="characters" placeholder="CODE" class="grow">${btn('rjoin', 'Join room', '', Net.name && race.view === 'menu' ? '' : 'disabled')}</div></nav>
    ${race.view === 'connecting' ? '<p class="center blink">CONNECTING…</p>' : ''}${race.error ? `<p class="center boss">${race.error}</p>` : ''}
    <div class="row">${btn('rboard', 'Top racers', 'grow')}${btn('menu', 'Back', 'grow')}</div>`;
  }
  const room = race.room, host = me() && me().host, g = race.game;
  if (room.status === 'lobby') {
    return `${heading('ROOM ' + race.code)}<div data-scene></div><p class="center">Share the code <b class="price code">${race.code}</b></p>
    <p class="center dim">${room.players.length} of 8 players</p>${standings()}
    ${host ? btn('rstart', room.players.length > 1 ? 'Start the race' : 'Start solo', 'primary') : '<p class="center blink">WAITING FOR THE HOST…</p>'}${btn('rleave', 'Leave room')}`;
  }
  if (room.status === 'done' || !g || g.out) {
    const done = room.status === 'done', ranked = room.players.slice().sort((a, b) => b.cells - a.cells);
    const winner = ranked[0];
    return `${heading(done ? (winner.you ? 'YOU WIN!' : 'RACE OVER') : 'YOU ARE OUT', done && winner.you ? undefined : ['#ffb0c0', '#ff4f6a'])}<div data-scene></div>
    <p class="center">${done ? `<b>${esc(winner.name)}</b> went the farthest with ${winner.cells} squares.` : `You solved ${g ? g.cells : 0} squares. Watching the others…`}</p>
    <div id="standings">${standings()}</div>
    ${done && host ? btn('ragain', 'Race again', 'primary') : done ? '<p class="center dim">The host can start another race.</p>' : ''}${btn('rleave', 'Leave room')}`;
  }
  return `<div class="panel hud"><div class="row"><span>Room ${race.code} · Board ${g.stage}</span><span class="num" id="rclock" style="font-size:22px">${clock(Modes.timeLeft(g, Date.now()))}</span></div>
    <div class="row"><span class="dim">${g.cells} squares solved</span><span class="hearts">${'♥'.repeat(g.hearts)}${'♡'.repeat(Math.max(0, 3 - g.hearts))}</span></div></div>
  <div data-scene></div>
  ${grid({ cells: g.grid, given: g.given, marks: ui.marks, focus: ui.cell != null ? g.grid[ui.cell] || ui.digit : ui.digit, sel: ui.cell })}
  <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => btn('rnum', d, `card ${g.grid.filter(v => v === d).length === 9 ? 'done' : ''}`, `data-id="${d}"`)).join('')}</div>
  <div class="row">${btn('notes', 'Notes', `grow ${ui.noting ? 'on' : ''}`)}${btn('rleave', ui.confirm === 'leave' ? 'Sure? Leave' : 'Leave', '')}</div>
  <div id="standings">${standings()}</div>`;
}
function roomMessage(m) {
  if (m.type === 'error') {
    race.error = { full: 'That room is full.', started: 'That race has already started.', missing: 'No room with that code.', name: 'Choose a different name.', taken: 'taken' }[m.error] || 'Could not join.';
    return;
  }
  const first = !race.room, before = race.room && race.room.status;
  race.room = m; race.view = 'room'; race.error = null;
  if (m.status === 'playing' && (!race.game || race.game.round !== m.round)) {
    race.game = Modes.newRace(m.seed, m.round, Date.now());
    resetUi(); ui.marks = {}; Scene.revive(); Scene.travel(); tone([392, 523, 659, 1047], 'square');
  }
  if (m.status === 'lobby') race.game = null;
  if (screen !== 'race') return;
  // during play only the standings change, so taps are never lost to a redraw
  const list = document.getElementById('standings');
  if (!first && before === 'playing' && m.status === 'playing' && list) { list.innerHTML = standings(); party(); return; }
  if (m.status === 'done' && before === 'playing') { FX.confetti(); tone([523, 659, 784, 1047], 'square'); Scene.cheer(); }
  finish();
}
function connect(code, create, retries = 0) {
  race.code = code; race.view = race.room ? race.view : 'connecting'; race.error = null;
  const sock = Net.room(code, { create, outfit: profile.outfit }, roomMessage, status => {
    if (race.sock !== sock) return;
    race.sock = null;
    if (race.error === 'taken') return connect(newCode(), true); // that code was in use
    if (race.room && status !== 4001 && retries < 3) return setTimeout(() => { if (race.room && !race.sock) connect(code, false, retries + 1); }, 1500);
    const why = race.error || (race.room ? 'Lost the connection to the room.' : "Can't reach the race server. Racing works in the Android app and on the website.");
    race = { view: 'menu', error: why };
    if (screen === 'race') render();
  });
  race.sock = sock;
}
const newCode = () => [...Array(4)].map(() => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join('');
function leaveRoom() { if (race.sock) race.sock.close(); race = { view: 'menu' }; Scene.party(null); }
function raceOut() {
  const g = race.game;
  Scene.fall(); sendProgress(); Net.record('race', g.cells);
  toast(g.hearts <= 0 ? 'Out of hearts!' : "Time's up!");
  tone([330, 262, 196, 131], 'square');
}
function raceEnter(i, d) {
  const g = race.game;
  if (!g || g.out || g.grid[i]) return;
  if (ui.noting) { const m = ui.marks[i] || []; ui.marks[i] = m.includes(d) ? m.filter(x => x !== d) : [...m, d]; return; }
  const res = Modes.racePlace(g, i, d, Date.now());
  if (!res) return;
  Scene.set({ hearts: g.hearts });
  if (res.ok) {
    profile.kills++; profile.bank += 10; delete ui.marks[i];
    Scene.attack({ damage: '+4s', streak: g.streak, big: res.units.length > 0 || res.cleared });
    if (res.cleared) {
      ui.marks = {}; ui.cell = ui.digit = null; lastKey = ''; Scene.travel();
      toast(`Board cleared! On to board ${g.stage}. +${Modes.RACE.stageBonus}s`); after(() => FX.confetti());
    } else {
      ui.flash = i;
      for (const p of NF.PEERS[i]) if (ui.marks[p]) ui.marks[p] = ui.marks[p].filter(x => x !== d);
      if (res.units.length) waveUnits(i);
      after(() => FX.burst(cellEl(i), ['#ffd23a', '#fff', '#5af0ff'], res.units.length ? 28 : 8));
    }
    tone(res.units.length || res.cleared ? [523, 659, 784, 1047] : [520, 780], 'square');
  } else missed(i, false, false);
  if (g.out) raceOut(); else sendProgress();
  checkTrophies();
}
setInterval(() => {
  const g = race.game;
  if (!g || g.out || !race.room || race.room.status !== 'playing') return;
  if (Modes.tick(g, Date.now())) { raceOut(); if (screen === 'race') finish(); return; }
  const el = document.getElementById('rclock');
  if (el) { el.textContent = clock(Modes.timeLeft(g, Date.now())); el.classList.toggle('boss', Modes.timeLeft(g, Date.now()) <= 20); }
  if (++race.beat % 16 === 0 || !race.beat) { race.beat = race.beat || 0; sendProgress(); }
}, 500);
race.beat = 0;

/* ----- word search ----- */
function wlevel() {
  return `${heading('WORD HUNT')}<div data-scene></div><p class="center dim">Bonus mode: newspaper word search with monsters. 5 hearts, one free hint, one perk.</p>
  <nav class="menu">${wLive() ? btn('wresume', `▶ Resume ${Modes.WORD_LEVELS[word.level].name}`, 'primary') : ''}
  ${Object.entries(Modes.WORD_LEVELS).map(([id, L]) => btn('wnew', `<span class="grow"><b>${L.name}</b><span class="dim">${L.text}</span></span><span class="price">${L.words} words</span>`, `item level ${id}`, `data-id="${id}"`)).join('')}</nav>
  ${btn('menu', 'Back')}`;
}
function wperk() {
  return `${heading('PICK A PERK')}<div data-scene></div><p class="center">${Modes.WORD_LEVELS[word.level].name} · theme: ${word.theme}</p>
  ${word.offers.map((id, i) => { const k = Modes.WORD_PERKS[id]; return btn('wperk', `<span class="icon">${k.icon}</span><span class="grow"><b>${k.name}</b><span class="dim">${k.text}</span></span>`, 'item loot rare', `data-id="${i}" style="animation-delay:${0.15 * i}s"`); }).join('')}${btn('menu', 'Menu')}`;
}
function wordGrid() {
  const found = new Set(word.words.filter(w => w.found).flatMap(w => w.cells));
  return `<div class="ws" style="grid-template-columns:repeat(${word.size},1fr)">${word.letters.map((ch, i) => `<div data-w="${i}" class="${found.has(i) ? 'got' : ''} ${word.marks.includes(i) ? 'mark' : ''} ${ui.anchor === i ? 'sel' : ''} ${ui.wave[i] != null ? 'wave' : ''}" style="animation-delay:${ui.wave[i] || 0}ms">${ch}</div>`).join('')}</div>`;
}
function wplay() {
  const k = Modes.WORD_PERKS[word.perk];
  return `<div class="panel hud"><div class="row"><span>${word.theme} · <span id="clock">${clock(word.seconds)}</span></span><span class="price">★ ${word.score.toLocaleString()}</span></div>
    <div class="row"><span class="dim">${word.words.filter(w => !w.found).length} words left${word.shield ? ` · 🛡 ${word.shield}` : ''}</span><span class="hearts">${'♥'.repeat(word.hearts)}${'♡'.repeat(Math.max(0, word.maxHearts - word.hearts))}</span></div></div>
  <div data-scene></div><p class="calc dim">${k.icon} ${k.name}: ${k.text}</p>
  ${wordGrid()}
  <div class="wordlist">${word.words.map(w => `<span class="${w.found ? 'found' : ''}">${w.word}</span>`).join('')}</div>
  <div class="row">${btn('whint', `💡 Hint ${word.hints}`, 'grow', word.hints ? '' : 'disabled')}${btn('menu', 'Menu', 'grow')}</div>`;
}
function wend() {
  const won = word.phase === 'won', L = Modes.WORD_LEVELS[word.level];
  return `${heading(won ? 'ALL FOUND!' : 'GAME OVER', won ? undefined : ['#ffb0c0', '#ff4f6a'])}<div data-scene></div>
  <div class="panel center"><p>${L.name} · ${word.theme} · ${clock(word.seconds)}</p><p class="price" style="font-size:22px">★ ${word.score.toLocaleString()}</p>
  ${won ? `<p class="dim">Includes a ${word.bonus} finishing bonus</p>` : `<p class="dim">Missed: ${word.words.filter(w => !w.found).map(w => w.word).join(', ')}</p>`}</div>
  ${Net.name ? '' : nameForm('Name yourself to get on the leaderboard.')}
  ${btn('wnew', `New ${L.name}`, 'primary', `data-id="${word.level}"`)}${btn('wboard', 'High scores')}${btn('menu', 'Menu')}`;
}
function pickWord(a, b) {
  const res = Modes.selectWord(word, a, b);
  ui.anchor = null;
  if (!res) return;
  Scene.set({ hearts: word.hearts });
  if (res.ok) {
    res.cells.forEach((c, n) => { ui.wave[c] = n * 45; });
    profile.kills++; profile.bank += res.points;
    Scene.attack({ damage: res.points, streak: word.streak, big: res.word.length >= 7 });
    toast(`${res.word}! +${res.points}${res.mult > 1 ? ` (x${res.mult})` : ''}`);
    tone([523, 659, 784, 1047], 'square');
    const mid = res.cells[Math.floor(res.cells.length / 2)];
    after(() => FX.burst($(`[data-w="${mid}"]`), ['#ffd23a', '#fff', '#5af0ff'], 26));
  } else {
    if (res.warded) toast('Your shield blocked it!'); else { Scene.hurt(); toast('Not on the list. You lose a heart.'); after(() => FX.flash('#ff2a55')); }
  }
  if (word.phase !== 'play') {
    Net.record('word-' + word.level, word.score);
    if (word.phase === 'won') { Scene.cheer(); after(() => FX.confetti()); } else Scene.fall();
  }
  checkTrophies();
}
/* swipe or two taps on the letter grid; nothing is redrawn until the finger lifts */
let swipe = null;
const letterAt = (x, y) => { const el = document.elementFromPoint(x, y); return el && el.dataset.w != null ? +el.dataset.w : null; };
function trace(a, b) {
  const cells = (b != null && Modes.line(word.size, a, b)) || [a];
  app.querySelectorAll('[data-w]').forEach(el => el.classList.toggle('trace', cells.includes(+el.dataset.w)));
}
app.addEventListener('pointerdown', e => {
  if (busy || e.target.dataset.w == null) return;
  e.preventDefault();
  swipe = { from: +e.target.dataset.w, to: +e.target.dataset.w };
  trace(swipe.from);
});
window.addEventListener('pointermove', e => {
  if (!swipe) return;
  const at = letterAt(e.clientX, e.clientY);
  if (at != null && at !== swipe.to) { swipe.to = at; trace(swipe.from, at); }
});
window.addEventListener('pointerup', () => {
  if (!swipe) return;
  const { from, to } = swipe;
  swipe = null;
  if (from !== to) return handle('wpick', `${from},${to}`);
  if (ui.anchor != null && ui.anchor !== from) return handle('wpick', `${ui.anchor},${from}`);
  ui.anchor = ui.anchor === from ? null : from;
  render();
});
window.addEventListener('pointercancel', () => { swipe = null; });
setInterval(() => {
  if (screen !== 'word' || !word || word.phase !== 'play' || busy || document.hidden || Tutorial.open) return;
  word.seconds++;
  const el = document.getElementById('clock');
  if (el) el.textContent = clock(word.seconds);
  if (word.seconds % 5 === 0) storeWord();
}, 1000);

const modeActions = {
  setname() { const i = document.getElementById('pname'); if (!Net.setName(i.value)) return toast('Use 2 to 12 letters or numbers.'); toast(`Hello, ${Net.name}!`); if (screen === 'name') screen = 'boards'; lb.data = {}; },
  lbboard(id) { lb.board = id; },
  lbperiod(p) { lb.period = p; },
  lbretry() { delete lb.data[lb.board + lb.period]; },
  replay() { profile.tut = {}; toast('Tutorials will show again the next time you play each mode.'); },
  boards() { screen = 'boards'; lb.data = {}; lb.asked = {}; },
  race() { screen = 'race'; resetUi(); Scene.revive(); },
  rboard() { modeActions.boards(); lb.board = 'race'; },
  rcreate() { connect(newCode(), true); },
  rjoin() {
    const code = document.getElementById('rcode').value.toUpperCase().replace(/[^A-Z]/g, '');
    if (code.length !== 4) return toast('Enter the 4-letter room code.');
    connect(code, false);
  },
  rstart() { race.sock.send({ type: 'start' }); },
  ragain() { race.sock.send({ type: 'again' }); },
  rleave() {
    if (race.game && !race.game.out && race.room.status === 'playing' && ui.confirm !== 'leave') { ui.confirm = 'leave'; return; }
    if (race.game && !race.game.out) { race.game.out = true; Net.record('race', race.game.cells); sendProgress(); }
    leaveRoom(); Scene.revive();
  },
  rnum(d) { d = +d; ui.digit = d; if (ui.cell == null || race.game.grid[ui.cell]) { ui.cell = null; return; } raceEnter(ui.cell, d); },
  wmenu() { screen = 'wlevel'; },
  wnew(level) {
    if (wLive() && screen === 'wlevel' && ui.confirm !== 'wnew' + level) { ui.confirm = 'wnew' + level; return toast('Tap again to abandon the puzzle in progress.'); }
    word = Modes.newWord((Date.now() ^ (Math.random() * 1e9)) >>> 0, level);
    resetUi(); screen = 'word'; Scene.revive(); Scene.travel();
  },
  wresume() { resetUi(); screen = 'word'; Scene.revive(); },
  wperk(i) { if (Modes.chooseWordPerk(word, +i)) { tone([523, 784, 1047], 'square'); Scene.say(Modes.WORD_PERKS[word.perk].name + '!'); } },
  wpick(pair) { const [a, b] = pair.split(',').map(Number); pickWord(a, b); },
  whint() { const h = Modes.wordHint(word); if (!h) return; toast(`Hint: ${h.word} starts at the marked letter.`); Scene.say('Over there!'); after(() => FX.ring($(`[data-w="${h.cell}"]`), '#7cf08a', 50)); },
  wboard() { const level = word.level; modeActions.boards(); lb.board = 'word-' + level; },
};
