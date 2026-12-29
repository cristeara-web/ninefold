/* Optional visual walkthroughs: a spotlight, a pointing finger and a short note */
(function (root) {
'use strict';
let layer = null;
function close(done) { if (layer) layer.remove(); layer = null; if (done) done(); }
function show(html) {
  if (!layer) { layer = document.createElement('div'); layer.id = 'tut'; document.body.appendChild(layer); }
  layer.innerHTML = html;
  return layer;
}
function step(steps, i, done) {
  const s = steps[i];
  if (!s) return close(done);
  const target = s.sel && document.querySelector(s.sel);
  if (target) target.scrollIntoView({ block: 'center' });
  const card = `<div class="tut-card">${s.art ? `<div class="tut-art">${s.art}</div>` : ''}<h3>${s.title}</h3><p>${s.text}</p>
    <div class="row"><button data-t="skip">Skip</button><span class="dim">${i + 1} / ${steps.length}</span><button class="primary" data-t="next">${i + 1 === steps.length ? 'Play!' : 'Next'}</button></div></div>`;
  let spot = '<div class="tut-shade"></div>';
  let place = 'mid';
  if (target) {
    const r = target.getBoundingClientRect(), h = window.innerHeight;
    const top = Math.max(4, r.top - 4), height = Math.min(r.height + 8, h - top - 4);
    place = top + height / 2 > h / 2 ? 'top' : 'bottom';
    spot = `<div class="tut-spot" style="left:${r.left - 4}px;top:${top}px;width:${r.width + 8}px;height:${height}px"></div>
      <div class="tut-finger ${place}" style="left:${r.left + r.width / 2 - 16}px;top:${place === 'top' ? top - 36 : top + height - 4}px">${place === 'top' ? '👇' : '👆'}</div>`;
  }
  const el = show(`${spot}<div class="tut-wrap ${place}">${card}</div>`);
  el.querySelector('[data-t=next]').onclick = () => step(steps, i + 1, done);
  el.querySelector('[data-t=skip]').onclick = () => close(done);
}
root.Tutorial = {
  get open() { return !!layer; },
  offer(name, steps, done) {
    const el = show(`<div class="tut-shade"></div><div class="tut-wrap mid"><div class="tut-card center"><div class="tut-art">🗺️</div><h3>First time playing ${name}?</h3><p>A quick visual tour shows you how it works.</p>
      <div class="row"><button data-t="skip">No thanks</button><button class="primary" data-t="next">Show me</button></div></div></div>`);
    el.querySelector('[data-t=next]').onclick = () => step(steps, 0, done);
    el.querySelector('[data-t=skip]').onclick = () => close(done);
  },
  close,
};
})(this);
