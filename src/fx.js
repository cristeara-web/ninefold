/* Full-screen effects layer: particles, rings, flying chips and pixel wipes */
(function (root) {
'use strict';
const c = document.createElement('canvas');
c.id = 'fx'; document.body.appendChild(c);
const g = c.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let parts = [], running = false, last = 0, W = 0, H = 0;

function size() {
  const d = Math.min(2, root.devicePixelRatio || 1);
  W = root.innerWidth; H = root.innerHeight;
  c.width = W * d; c.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
}
size(); root.addEventListener('resize', size);

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
function centre(el) {
  if (!el) return { x: W / 2, y: H / 2 };
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}
function add(p) {
  if (calm) return;
  parts.push({ age: 0, delay: 0, vx: 0, vy: 0, grav: 0, spin: 0, rot: 0, size: 5, ...p });
  if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
}

function frame(now) {
  const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now;
  g.clearRect(0, 0, W, H);
  parts = parts.filter(p => {
    if (p.delay > 0) { p.delay -= dt; if (p.shape === 'block') { g.fillStyle = p.color; g.fillRect(p.x, p.y, p.size, p.size); } return true; }
    p.age += dt;
    const k = p.age / p.life;
    if (k >= 1) return false;
    g.save();
    g.globalAlpha = 1 - k * k;
    g.fillStyle = g.strokeStyle = p.color;
    if (p.shape === 'fly') { // curve from start to target
      const e = k * k, mx = (p.x + p.tx) / 2 + p.bend, my = (p.y + p.ty) / 2;
      const x = (1 - e) * (1 - e) * p.x + 2 * (1 - e) * e * mx + e * e * p.tx, y = (1 - e) * (1 - e) * p.y + 2 * (1 - e) * e * my + e * e * p.ty;
      g.globalAlpha = 1; g.fillRect(x - 3, y - 3, 6, 6);
    } else if (p.shape === 'ring') {
      g.lineWidth = 5 * (1 - k) + 1; g.beginPath(); g.arc(p.x, p.y, 6 + k * p.size, 0, 7); g.stroke();
    } else if (p.shape === 'flash') {
      g.globalAlpha = .45 * (1 - k); g.fillRect(0, 0, W, H);
    } else if (p.shape === 'block') {
      g.globalAlpha = 1; const s = p.size * (1 - k); g.fillRect(p.x + (p.size - s) / 2, p.y + (p.size - s) / 2, s, s);
    } else {
      p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt;
      g.translate(p.x, p.y); g.rotate(p.rot);
      const s = p.size;
      if (p.shape === 'shard') { g.beginPath(); g.moveTo(-s, s); g.lineTo(0, -s * 1.4); g.lineTo(s * .7, s * .4); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1; g.stroke(); }
      else if (p.shape === 'coin') { g.scale(Math.abs(Math.cos(p.rot * 2)) + .15, 1); g.beginPath(); g.arc(0, 0, s, 0, 7); g.fill(); g.strokeStyle = '#8a5a10'; g.lineWidth = 1.5; g.stroke(); }
      else if (p.shape === 'star') { g.fillRect(-s, -1.5, s * 2, 3); g.fillRect(-1.5, -s, 3, s * 2); }
      else g.fillRect(-s / 2, -s / 2, s, s);
    }
    g.restore();
    return true;
  });
  if (parts.length) requestAnimationFrame(frame);
  else { running = false; g.clearRect(0, 0, W, H); }
}

function burst(el, colors, n = 20, shape = 'square', power = 190) {
  const { x, y } = centre(el);
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 7), v = rnd(power * .3, power);
    add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, grav: 420, spin: rnd(-9, 9), size: rnd(3, 7), life: rnd(.5, 1.1), color: pick(colors), shape });
  }
}
const ring = (el, color, size = 90, delay = 0) => add({ ...centre(el), color, size, delay, life: .5, shape: 'ring' });
const flash = color => add({ x: 0, y: 0, color, life: .3, shape: 'flash' });
function fly(from, to, color, n = 8) {
  const a = centre(from), b = centre(to);
  for (let i = 0; i < n; i++) add({ x: a.x, y: a.y, tx: b.x + rnd(-20, 20), ty: b.y, bend: rnd(-90, 90), delay: i * .03, life: rnd(.45, .65), color, shape: 'fly' });
}
function confetti() {
  for (let i = 0; i < 90; i++) add({ x: rnd(0, W), y: rnd(-H * .4, 0), vx: rnd(-30, 30), vy: rnd(80, 220), grav: 60, spin: rnd(-8, 8), size: rnd(5, 9), life: rnd(1.6, 2.6), color: pick(['#ffd23a', '#ff4fa0', '#5af0ff', '#7cf08a', '#fff']) });
}
/* each special card has its own signature when it lands */
function edition(kind, el) {
  if (kind === 'glass') { flash('#cfefff'); burst(el, ['#e8f8ffcc', '#9fd4ecaa', '#ffffff'], 26, 'shard', 260); ring(el, '#e8f8ff', 110); }
  else if (kind === 'foil') { burst(el, ['#e8fdff', '#8fe4f4'], 22, 'star'); ring(el, '#8fe4f4'); }
  else if (kind === 'holo') { ['#ff4fa0', '#b98bff', '#5af0ff'].forEach((col, i) => ring(el, col, 70 + i * 30, i * .08)); burst(el, ['#ff4fa0', '#b98bff', '#5af0ff'], 18, 'star'); }
  else if (kind === 'gilded') { burst(el, ['#ffd23a', '#ffb01a', '#fff0a0'], 22, 'coin', 230); ring(el, '#ffd23a'); }
  else if (kind === 'wild') { confetti(); ['#7cf08a', '#ffd23a', '#ff4fa0'].forEach((col, i) => ring(el, col, 80 + i * 35, i * .1)); }
}
function wipe() {
  const s = Math.ceil(W / 9);
  for (let y = 0; y < H; y += s) for (let x = 0; x < W; x += s)
    add({ x, y, size: s + 1, delay: (y / H) * .12 + Math.random() * .05, life: .22, color: (x / s + y / s) % 2 ? '#14082e' : '#22104a', shape: 'block' });
}

root.FX = { burst, ring, flash, fly, confetti, edition, wipe };
})(this);
