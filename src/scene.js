/* The adventurer: an endless side-scroller drawn on a small canvas */
(function (root) {
'use strict';
const W = 144, H = 58, GROUND = 46;
const canvas = document.createElement('canvas');
// whole-number upscale of the game grid, so pixel art and lettering are both sharp
const K = Math.max(3, Math.min(9, Math.round(Math.min(440, root.innerWidth || 360) * (root.devicePixelRatio || 1) / W)));
canvas.width = W * K; canvas.height = H * K; canvas.className = 'scene';
canvas.setAttribute('aria-label', 'Your adventurer walking through the land');
const g = canvas.getContext('2d');

const BIOMES = [
  { name: 'Whispering Woods', sky: ['#1b1140', '#4b2a7a'], far: '#2c1f5c', mid: '#1d5a52', ground: '#2f7d4f', dirt: '#3a2a3a', prop: 'tree', weather: 'firefly' },
  { name: 'Amber Dunes', sky: ['#3a1456', '#e8735a'], far: '#a5486a', mid: '#c9774a', ground: '#e8b25a', dirt: '#a86a3c', prop: 'cactus', weather: 'sand' },
  { name: 'Frostfang Pass', sky: ['#0d1b4c', '#4f8fc0'], far: '#8fb4d8', mid: '#5478a8', ground: '#eef6ff', dirt: '#6f8fb8', prop: 'pine', weather: 'snow' },
  { name: 'Crystal Caverns', sky: ['#0b0620', '#2a1350'], far: '#32205e', mid: '#492a78', ground: '#6b55a0', dirt: '#241640', prop: 'crystal', weather: 'firefly' },
  { name: 'Moonlit Graves', sky: ['#060a1e', '#243458'], far: '#1c2646', mid: '#2c3a54', ground: '#4a6260', dirt: '#1e2630', prop: 'grave', weather: 'fog' },
  { name: 'Ember Wastes', sky: ['#1a0410', '#8a1f2c'], far: '#4a1020', mid: '#2e0c18', ground: '#5a3038', dirt: '#1c0a10', prop: 'spire', weather: 'ember' },
];

// sprites: one character per pixel
const HERO_TOP = ['....hhhh....', '...hhhhhh...', '...hsssss...', '...hsksks...', '....ssss....', '..ccttttt...', '.cccttttts..', '.cccttttts..', 'cccbbbbbb...', 'cc..ttttt...'];
const LEGS = [['....pp.pp...', '...pp...pp..', '..dd.....dd.'], ['.....pppp...', '.....pppp...', '.....dddd...'], ['....pp..pp..', '....pp...pp.', '...dd....dd.'], ['.....pppp...', '......pp....', '.....dddd...']];
const MONSTERS = {
  slime:    { pal: { a: '#6fe06a', b: '#2f9a48', k: '#10240f' }, rows: ['....aaaa....', '..aaaaaaaa..', '.aakaaaakaa.', '.aaaaaaaaaa.', 'aaaakkkkaaaa', 'bbbbbbbbbbbb'] },
  bat:      { pal: { a: '#a06ad8', b: '#5a3590', k: '#ffef5a' }, fly: true, rows: ['b..........b', 'bb..a..a..bb', 'bbb.aaaa.bbb', 'bbbbakakbbbb', '.bbbaaaabbb.', '..b..aa..b..'] },
  skeleton: { pal: { a: '#efe9d8', b: '#a9a390', k: '#1b1330' }, rows: ['...aaaaa....', '...akaka....', '...aaaaa....', '....aba.....', '..aaaaaaa...', '..a.bab.a...', '..a.aaa.a...', '....bab.....', '...aa.aa....', '...a...a....', '..aa...aa...'] },
  ghost:    { pal: { a: '#cfe8ff', b: '#86a8e0', k: '#1b1330' }, fly: true, rows: ['...aaaaa....', '..aaaaaaa...', '.aakaaakaa..', '.aakaaakaa..', '.aaaakaaaa..', '.aaaaaaaaab.', '.aaaaaaaabb.', '.a.aa.aa.a..'] },
  imp:      { pal: { a: '#ff6a5a', b: '#a8283a', k: '#fff27a' }, rows: ['b.......b.', 'bb.aaa.bb.', '..aaaaa...', '..akaka...', '..aaaaa...', 'b.abbba.b.', 'bbaaaaabb.', '...a.a....', '..bb.bb...'] },
  golem:    { pal: { a: '#9a93a8', b: '#5e586e', k: '#5af0ff' }, rows: ['...aaaaaa...', '...akaaka...', '.bbaaaaaabb.', 'bbbaaaaaabbb', 'bb.aabbaa.bb', 'aa.aaaaaa.aa', '...aa..aa...', '..bbb..bbb..'] },
  dragon:   { pal: { a: '#e8456a', b: '#8a1f48', k: '#ffef5a', w: '#ffb14a' }, rows: ['..b...........b...', '.bbb.........bbb..', '...aaaa.....bbbbb.', '..akaaaa...bbbbbb.', 'aaaaaaaa..bbbbbbb.', 'wwwaaaaaa.bbbbb...', '.....aaaaaaaaa....', '.....wwaaaaaaaa...', '.....wwwaaaaaaaa..', '......wwaaaa..aaa.', '......aa...aa...aa', '.....bbb..bbb....a'] },
};
const OUTFITS = {
  ranger: { name: 'Ranger', h: '#8a4a2a', t: '#3f9a5a', c: '#24603c', need: null },
  knight: { name: 'Knight', h: '#c8ccd8', t: '#8a96b0', c: '#c0303a', need: 'boss' },
  mage:   { name: 'Mage', h: '#4a4ad0', t: '#6a5ae0', c: '#2a2a80', need: 'combo' },
  shadow: { name: 'Shadow', h: '#222034', t: '#3a3658', c: '#8a3fb0', need: 'flawless' },
  golden: { name: 'Legend', h: '#ffd75a', t: '#e7a020', c: '#fff2b0', need: 'champion' },
};

const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
let biome = BIOMES[0], outfit = 'ranger', hearts = 3, dist = 0, t = 0;
let hero = { x: 34, jump: 0, vy: 0, state: 'walk', timer: 0 };
let crew = null, seenCells = {}, slashes = {}, monster = null, queue = [], particles = [], texts = [], props = [], coins = [], bubble = null;
let nextEvent = 3, shake = 0, flash = 0, calm = false, muted = false, onSound = () => {};

const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
function rect(x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); }
function sprite(rows, pal, x, y, flip, tint) {
  rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const col = pal[row[flip ? row.length - 1 - i : i]]; if (col) rect(x + i, y + j, 1, 1, tint || col); } });
}
function say(msg, secs = 1.6) { bubble = { msg, life: secs }; }
function floatText(msg, x, y, color, size = 8) { texts.push({ msg, x, y, color, size, life: 1.2 }); }
function burst(x, y, colors, n = 24) {
  for (let i = 0; i < n; i++) particles.push({ x, y, vx: (Math.random() - .5) * 90, vy: -Math.random() * 70, life: .4 + Math.random() * .6, c: pick(colors), grav: 160 });
}

/* cosmetic: a new random land */
function travel() {
  const others = BIOMES.filter(b => b !== biome);
  biome = pick(others);
  monster = null; queue = []; particles = []; texts = []; coins = [];
  hero.state = 'walk'; hero.x = 34;
  say(pick(['Onward!', 'New land!', 'Hmm...', 'Stay sharp.']));
  return biome.name;
}

/* events from the puzzle */
function attack(info = {}) {
  const pool = info.boss ? ['dragon', 'golem'] : ['slime', 'bat', 'skeleton', 'ghost', 'imp', 'golem'];
  queue.push({ type: info.boss && Math.random() < .5 ? 'dragon' : pick(pool), boss: !!info.boss, dmg: info.damage || 0, big: !!info.big, streak: info.streak || 1, win: true });
}
function hurt() { queue.push({ type: pick(['slime', 'bat', 'skeleton', 'ghost', 'imp']), win: false }); }
function cheer() { queue.push({ cheer: true }); }
function fall() { queue = []; monster = null; hero.state = 'down'; say('Oof...', 4); }
function coin() { coins.push({ x: W + 4 }); }
function poke() { say(pick(['Hey!', 'Which number?', 'I trust you!', 'Onward!', '♪', 'My boots ache.']), 1.4); if (!hero.jump) hero.vy = 70; }

function startNext() {
  if (monster || !queue.length || hero.state === 'down') return;
  const e = queue.shift();
  if (e.cheer) { hero.state = 'cheer'; hero.timer = 1.6; say(pick(['Victory!', 'Hooray!', 'We did it!'])); return; }
  const m = MONSTERS[e.type];
  monster = { ...e, x: W + 4, y: GROUND - m.rows.length - (m.fly ? 8 : 0), dead: 0 };
  hero.state = 'run';
  say(e.boss ? 'A BEAST!' : pick(['!', 'Foe!', 'Have at you!']), .8);
}

function idleEvent() {
  const roll = rnd(7);
  if (hearts <= 1 && roll < 3) say(pick(['Careful...', 'One heart left!', '*gulp*']));
  else if (roll === 0) say('♪ ♫');
  else if (roll === 1) { hero.state = 'look'; hero.timer = 1.4; say('?'); }
  else if (roll === 2) { coin(); }
  else if (roll === 3) { hero.state = 'trip'; hero.timer = .7; say('Whoa!'); }
  else if (roll === 4) { hero.vy = 80; say('Hup!'); }
  else if (roll === 5) say(biome.weather === 'snow' ? 'Brrr!' : biome.weather === 'ember' ? 'So hot...' : biome.weather === 'fog' ? 'Spooky...' : 'Nice view.');
  else say(pick(['Think it through.', 'You got this.', '...', 'Any time now.']));
}

function update(dt) {
  t += dt;
  const fast = queue.length > 2 ? 1.8 : 1;
  let speed = hero.state === 'walk' ? 18 : hero.state === 'run' ? 8 : 0;
  dist += speed * dt;
  if (hero.vy || hero.jump) { hero.jump += hero.vy * dt; hero.vy -= 300 * dt; if (hero.jump <= 0) hero.jump = hero.vy = 0; }
  if (hero.timer > 0 && (hero.timer -= dt) <= 0) hero.state = 'walk';
  if (hero.state === 'cheer' && !hero.jump && Math.random() < dt * 5) hero.vy = 75;
  startNext();

  if (monster) {
    if (monster.dead) { if ((monster.dead -= dt * fast) <= 0) { monster = null; if (hero.state !== 'down') hero.state = 'walk'; } }
    else {
      monster.x -= (monster.boss ? 90 : 120) * dt * fast;
      if (monster.win && monster.x <= hero.x + 24 && hero.state === 'run') { hero.state = 'attack'; hero.timer = .35; onSound('slash'); }
      if (monster.x <= hero.x + 14) {
        const mx = monster.x + 6, my = monster.y + 4;
        if (monster.win) {
          monster.dead = .45;
          burst(mx, my, Object.values(MONSTERS[monster.type].pal), monster.boss || monster.big ? 60 : 26);
          if (monster.dmg) floatText(monster.dmg.toLocaleString(), mx, my - 6, monster.big ? '#ff5ad0' : '#ffe35a', monster.big ? 12 : 9);
          if (monster.streak >= 3) floatText(`${monster.streak} COMBO!`, W / 2, 8, '#5af0ff', 9);
          shake = monster.big || monster.boss ? .35 : .15;
          onSound('boom');
          if (monster.streak >= 5) say('UNSTOPPABLE!'); else if (monster.big) say('CRITICAL!'); else if (Math.random() < .5) say(pick(['Ha!', 'Got him!', 'Next!', 'Too easy.']), .9);
        } else {
          monster.dead = .7; hero.state = 'hurt'; hero.timer = .8; shake = .4; flash = .35;
          burst(hero.x + 6, GROUND - 8, ['#ff5a6a', '#ffffff'], 14);
          floatText('-1 ♥', hero.x + 6, GROUND - 18, '#ff5a6a', 10);
          say(hearts <= 1 ? 'I can\'t take more!' : pick(['Ouch!', 'Hey!', 'Argh!', 'Wrong one!']));
          onSound('hurt');
        }
      }
    }
  } else if ((nextEvent -= dt) <= 0 && hero.state === 'walk') { idleEvent(); nextEvent = 3 + Math.random() * 4; }

  for (const c of coins) {
    c.x -= speed * dt;
    if (c.x < hero.x + 10 && !c.got) { c.got = true; floatText('✦', hero.x + 8, GROUND - 16, '#ffe35a'); say('Shiny!', .9); onSound('coin'); }
  }
  coins = coins.filter(c => !c.got);
  particles.forEach(p => { p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; });
  particles = particles.filter(p => p.life > 0);
  texts.forEach(x => { x.y -= 12 * dt; x.life -= dt; });
  texts = texts.filter(x => x.life > 0);
  if (bubble && (bubble.life -= dt) <= 0) bubble = null;
  shake = Math.max(0, shake - dt); flash = Math.max(0, flash - dt);
}

function layer(speed, spacing, draw) {
  const off = dist * speed, first = Math.floor(off / spacing) - 1;
  for (let i = first; i < first + Math.ceil(W / spacing) + 3; i++) draw(i * spacing - off, i);
}
function prop(x, i) {
  const h = 10 + Math.floor(hash(i + 7) * 10), y = GROUND;
  if (hash(i) < .3) return;
  if (biome.prop === 'tree') { rect(x + 3, y - h, 3, h, '#4a2c34'); rect(x - 2, y - h - 8, 13, 9, biome.ground); rect(x, y - h - 11, 9, 4, biome.ground); }
  else if (biome.prop === 'pine') { rect(x + 3, y - 4, 2, 4, '#3a2c44'); for (let k = 0; k < 4; k++) rect(x - 2 + k * 1.5, y - 7 - k * 4, 12 - k * 3, 4, k % 2 ? '#2c7068' : '#215a60'); rect(x + 3, y - 20, 2, 2, '#fff'); }
  else if (biome.prop === 'cactus') { rect(x + 4, y - h, 3, h, '#2f8a5a'); rect(x, y - h + 4, 3, 2, '#2f8a5a'); rect(x, y - h + 1, 2, 4, '#2f8a5a'); rect(x + 7, y - h + 7, 3, 2, '#2f8a5a'); rect(x + 9, y - h + 3, 2, 5, '#2f8a5a'); }
  else if (biome.prop === 'crystal') { const c = hash(i + 3) < .5 ? '#5af0ff' : '#ff6ad8'; rect(x + 3, y - h, 3, h, c); rect(x, y - h / 2, 3, h / 2, c); rect(x + 4, y - h, 1, h, '#fff'); }
  else if (biome.prop === 'grave') { rect(x + 1, y - 9, 8, 9, '#8a93a8'); rect(x + 2, y - 11, 6, 2, '#8a93a8'); rect(x + 4, y - 8, 2, 6, '#4a5268'); rect(x + 2, y - 6, 6, 2, '#4a5268'); }
  else { for (let k = 0; k < h; k += 3) rect(x + k / 4, y - h + h - k - 3, 9 - k / 2, 3, '#14060c'); rect(x + 3, y - 3, 3, 1, '#ff8a3a'); }
}

/* everyone else in the race room walks the same road: ahead or behind by squares solved */
function rivalX(p, me) { return Math.max(2, Math.min(W - 14, hero.x + (p.cells - me.cells) * 2.5 + (p.order - me.order) * 11)); }
function tag(name, x, order, color) {
  g.font = 'bold 5px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const label = name.slice(0, 7), y = GROUND - 17 - (order % 3) * 6, w = g.measureText(label).width + 3;
  rect(x + 6 - w / 2, y - 3, w, 6, '#000a'); g.fillStyle = color === '#3f9a5a' ? '#8affb0' : '#fff'; g.fillText(label, x + 6, y);
  rect(x + 6 - w / 2, y + 3, w, 1, color);
}
function rivals() {
  const me = crew.find(p => p.you);
  if (!me) return;
  for (const p of crew) {
    if (p.you) continue;
    const x = rivalX(p, me), skin = { h: '#5a3a2a', s: '#f4c49a', k: '#1b1330', t: p.color, c: '#222a', b: '#5a3a2a', p: '#4a4a7a', d: '#2a1c20' };
    if (p.out) { rect(x - 2, GROUND - 4, 11, 4, p.color); rect(x + 9, GROUND - 5, 5, 5, '#f4c49a'); }
    else {
      const frame = Math.floor(t * 7 + p.order) % 4, y = GROUND - 13 + (frame % 2 ? -1 : 0);
      sprite(HERO_TOP, skin, x, y); sprite(LEGS[frame], skin, x, y + 10);
      if (slashes[p.name] > t) { rect(x + 10, y + 7, 8, 2, '#e8f4ff'); rect(x + 16, y + 2, 2, 8, '#fff8'); }
    }
    tag(p.name, x, p.order, p.color);
  }
  tag('YOU', hero.x, me.order, me.color);
}

function draw() {
  g.setTransform(K, 0, 0, K, 0, 0);
  g.save();
  if (shake && !calm) g.translate(rnd(3) - 1, rnd(3) - 1);
  const sky = g.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, biome.sky[0]); sky.addColorStop(1, biome.sky[1]);
  g.fillStyle = sky; g.fillRect(-2, -2, W + 4, H + 4);
  for (let i = 0; i < 24; i++) if (Math.sin(t * 2 + i) > -.6) rect(hash(i) * W, hash(i + 50) * 22, 1, 1, '#fff8');
  rect(116, 6, 9, 9, '#ffe9b0'); rect(115, 7, 11, 7, '#ffe9b0');
  layer(.15, 46, (x, i) => { const h = 12 + hash(i) * 14; for (let k = 0; k < h; k += 2) rect(x + k, GROUND - k - 2, Math.max(2, (h - k) * 2), 2, biome.far); });
  layer(.4, 30, (x, i) => { const h = 7 + hash(i + 9) * 10; rect(x, GROUND - h, 31, h, biome.mid); rect(x + 5, GROUND - h - 3, 20, 3, biome.mid); });
  layer(.75, 38, prop);
  rect(-2, GROUND, W + 4, 3, biome.ground); rect(-2, GROUND + 3, W + 4, H - GROUND, biome.dirt);
  layer(1, 11, (x, i) => { rect(x, GROUND + 5 + hash(i) * 7, 2, 1, '#ffffff30'); if (hash(i + 2) > .7) rect(x, GROUND - 1, 1, 1, biome.ground); });
  for (const c of coins) { const w = Math.abs(Math.sin(t * 6)) * 4 + 1; rect(c.x - w / 2, GROUND - 7, Math.ceil(w), 5, '#ffd23a'); }

  if (crew) rivals();
  // hero
  const o = crew ? { ...OUTFITS[outfit], t: (crew.find(p => p.you) || {}).color || OUTFITS[outfit].t } : OUTFITS[outfit], pal = { h: o.h, s: '#f4c49a', k: '#1b1330', t: o.t, c: o.c, b: '#5a3a2a', p: '#4a4a7a', d: '#2a1c20' };
  const moving = hero.state === 'walk' || hero.state === 'run';
  const frame = moving ? Math.floor(t * (hero.state === 'run' ? 12 : 7)) % 4 : 1;
  const hx = hero.x + (hero.state === 'attack' ? 5 : hero.state === 'hurt' ? -5 : hero.state === 'trip' ? 3 : 0);
  const hy = GROUND - 13 - hero.jump + (moving && frame % 2 ? -1 : 0) + (hero.state === 'trip' ? 2 : 0);
  rect(hx + 2, GROUND, 9, 1, '#0006');
  if (hero.state === 'down') { rect(hx - 2, GROUND - 4, 12, 4, o.t); rect(hx + 10, GROUND - 5, 5, 5, '#f4c49a'); rect(hx - 6, GROUND - 3, 4, 3, '#4a4a7a'); }
  else {
    const tint = hero.state === 'hurt' && Math.floor(t * 14) % 2 ? '#fff' : null;
    sprite(HERO_TOP, pal, hx, hy, hero.state === 'look' && Math.floor(t * 3) % 2, tint);
    sprite(LEGS[frame], pal, hx, hy + 10, false, tint);
    if (hero.state === 'attack') { rect(hx + 10, hy + 7, 10, 2, '#e8f4ff'); rect(hx + 17, hy + 1, 2, 6, '#fff8'); rect(hx + 19, hy + 3, 2, 9, '#fff8'); }
    else if (hero.state === 'cheer') { rect(hx + 10, hy - 3, 2, 9, '#e8f4ff'); rect(hx + 9, hy + 5, 4, 1, '#ffd23a'); }
    else { rect(hx + 10, hy + 2, 1, 6, '#e8f4ff'); rect(hx + 9, hy + 8, 3, 1, '#ffd23a'); }
    if (hearts <= 1 && moving) rect(hx + 2, hy + 2 + (t * 8) % 4, 1, 2, '#7ad8ff');
  }
  if (monster && !(monster.dead && monster.win)) {
    const m = MONSTERS[monster.type];
    const bob = m.fly ? Math.sin(t * 7) * 2 : monster.type === 'slime' ? Math.abs(Math.sin(t * 9)) * -3 : 0;
    sprite(m.rows, m.pal, monster.x, monster.y + bob);
  }
  for (const p of particles) rect(p.x, p.y, 2, 2, p.c);
  for (let i = 0; i < 14; i++) {
    const w = biome.weather, x = ((hash(i) * W - dist * (w === 'sand' ? 4 : .6) - (w === 'sand' ? t * 40 : 0)) % W + W) % W;
    if (w === 'snow') rect(x + Math.sin(t + i) * 3, (hash(i + 20) * GROUND + t * 12) % GROUND, 1, 1, '#fff');
    else if (w === 'ember') rect(x, GROUND - (hash(i + 20) * GROUND + t * 10) % GROUND, 1, 1, '#ff9a3a');
    else if (w === 'firefly') rect(x + Math.sin(t * 1.4 + i) * 5, 16 + hash(i + 20) * 26 + Math.cos(t + i) * 4, 1, 1, Math.sin(t * 3 + i) > 0 ? '#e8ff7a' : '#e8ff7a40');
    else if (w === 'sand') rect(x, 20 + hash(i + 20) * 24, 3, 1, '#ffe0a060');
    else rect(x, 32 + hash(i + 20) * 12, 22, 2, '#cfe0ff14');
  }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const x of texts) { g.font = `bold ${x.size}px monospace`; g.fillStyle = '#000'; g.fillText(x.msg, x.x + 1, x.y + 1); g.fillStyle = x.color; g.fillText(x.msg, x.x, x.y); }
  if (bubble) {
    g.font = 'bold 7px monospace';
    const w = Math.ceil(g.measureText(bubble.msg).width) + 7, x = Math.max(2, Math.min(W - w - 2, hero.x + 6 - w / 2)), y = GROUND - 30 - hero.jump / 2;
    rect(x, y, w, 11, '#fff'); rect(hero.x + 6, y + 11, 2, 2, '#fff');
    g.fillStyle = '#1b1330'; g.fillText(bubble.msg, x + w / 2, y + 6);
  }
  g.font = 'bold 6px monospace'; g.fillStyle = '#ffffffb0'; g.fillText(biome.name.toUpperCase(), W / 2, H - 3);
  if (flash && !calm) { g.fillStyle = `rgba(255,40,70,${flash})`; g.fillRect(-2, -2, W + 4, H + 4); }
  g.restore();
}

let last = 0;
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  if (canvas.isConnected) { update(dt); draw(); }
  requestAnimationFrame(loop);
}
canvas.addEventListener('click', poke);
requestAnimationFrame(loop);

root.Scene = {
  canvas, OUTFITS, travel, attack, hurt, cheer, fall, coin, say,
  party(list) {
    crew = list;
    for (const p of list || []) { if (p.cells > (seenCells[p.name] ?? p.cells)) slashes[p.name] = t + .4; seenCells[p.name] = p.cells; }
    if (!list) seenCells = {};
  },
  set(o) { if (o.outfit && OUTFITS[o.outfit]) outfit = o.outfit; if (o.hearts != null) hearts = o.hearts; if (o.calm != null) calm = o.calm; },
  revive() { hero.state = 'walk'; },
  onSound(fn) { onSound = fn; },
  get land() { return biome.name; },
};
})(this);
