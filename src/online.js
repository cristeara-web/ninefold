/* Talking to the leaderboard and race room service */
(function (root) {
'use strict';
const SERVER = root.NINEFOLD_SERVER || 'https://ninefold.cristeara.workers.dev';
const ID_KEY = 'ninefold-identity-v1';
const random = () => [...crypto.getRandomValues(new Uint8Array(20))].map(b => (b % 36).toString(36)).join('');
let me;
try { me = JSON.parse(localStorage.getItem(ID_KEY)); } catch {}
if (!me || !me.id || !me.secret) { me = { id: random(), secret: random(), pending: {} }; }
me.pending = me.pending || {};
const keep = () => { try { localStorage.setItem(ID_KEY, JSON.stringify(me)); } catch {} };
keep();

async function call(path, options) {
  const res = await fetch(SERVER + path, options);
  const data = await res.json();
  if (!res.ok) throw Object.assign(new Error(data.error || 'server error'), { status: res.status });
  return data;
}

let sending = false;
/* scores wait here until the server has them, so nothing is lost offline */
async function flush() {
  if (sending || !me.name) return;
  sending = true;
  try {
    for (const board of Object.keys(me.pending)) {
      const value = me.pending[board];
      try {
        await call('/score', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ board, value, id: me.id, secret: me.secret, name: me.name }) });
      } catch (e) {
        if (e.status !== 400) break; // try again later
      }
      if (me.pending[board] === value) delete me.pending[board];
      keep();
      await new Promise(r => setTimeout(r, 1100));
    }
  } finally { sending = false; }
}

root.Net = {
  get name() { return me.name || ''; },
  setName(n) {
    const s = String(n).replace(/[^A-Za-z0-9 _-]/g, '').trim().slice(0, 12);
    if (s.length < 2) return false;
    me.name = s; keep(); flush();
    return true;
  },
  /* lower = true for boards where a smaller number wins (times) */
  record(board, value, lower) {
    me.best = me.best || {};
    const old = me.best[board];
    if (!(value > 0) || (old != null && (lower ? value >= old : value <= old))) return;
    me.best[board] = value; me.pending[board] = value; keep(); flush();
  },
  flush,
  top: (board, period) => call(`/top?board=${board}&period=${period}&id=${me.id}`),
  room(code, { create, outfit }, onMessage, onClose) {
    const q = new URLSearchParams({ id: me.id, name: me.name, outfit, ...(create ? { create: '1' } : {}) });
    const ws = new WebSocket(`${SERVER.replace(/^http/, 'ws')}/room/${code}?${q}`);
    ws.onmessage = e => onMessage(JSON.parse(e.data));
    ws.onclose = e => onClose(e.code);
    return { send: m => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); }, close: () => { ws.onclose = ws.onmessage = null; ws.close(1000); } };
  },
};
flush();
})(this);
