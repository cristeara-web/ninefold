// Ninefold online service: high score boards and race rooms (Cloudflare Worker + Durable Objects)
const BOARDS = { quest: 'high', race: 'high', 'word-easy': 'high', 'word-medium': 'high', 'word-hard': 'high',
  'classic-easy': 'low', 'classic-medium': 'low', 'classic-hard': 'low', 'classic-extreme': 'low' };
const LIMIT = { high: 1e9, low: 86400 };
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': 'content-type' };
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', ...CORS } });
const BAD = /fuck|shit|cunt|nigg|fag|rape|bitch|dick|cock|porn|nazi|slut|whore/i;
export const cleanName = n => {
  const s = String(n || '').replace(/[^A-Za-z0-9 _-]/g, '').trim().slice(0, 12);
  return s.length >= 2 && !BAD.test(s.replace(/[ _-]/g, '')) ? s : null;
};
const isId = s => typeof s === 'string' && /^[a-z0-9]{12,40}$/.test(s);
export const week = now => 'w' + Math.floor((now / 86400000 + 3) / 7); // weeks start on Monday (UTC)

export default {
  async fetch(request, env) {
    const url = new URL(request.url), path = url.pathname;
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (path === '/top' || path === '/score') return env.BOARD.get(env.BOARD.idFromName('global')).fetch(request);
    const m = path.match(/^\/room\/([A-Z]{4})$/);
    if (m) return env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(request);
    if (path === '/') return json({ ok: true, service: 'ninefold' });
    return json({ error: 'not found' }, 404);
  },
};

export class Board {
  constructor(ctx) {
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, secret TEXT, name TEXT, last INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS scores (board TEXT, period TEXT, id TEXT, value INTEGER, at INTEGER, PRIMARY KEY (board, period, id))');
  }
  rows(q, ...a) { return this.sql.exec(q, ...a).toArray(); }
  async fetch(request) {
    const url = new URL(request.url), now = Date.now();
    if (url.pathname === '/top') {
      const board = url.searchParams.get('board'), dir = BOARDS[board];
      if (!dir) return json({ error: 'unknown board' }, 400);
      const period = url.searchParams.get('period') === 'week' ? week(now) : 'all';
      const order = dir === 'low' ? 'ASC' : 'DESC';
      const top = this.rows(`SELECT s.id, p.name, s.value FROM scores s JOIN players p ON p.id = s.id WHERE s.board = ? AND s.period = ? ORDER BY s.value ${order}, s.at ASC LIMIT 25`, board, period);
      const id = url.searchParams.get('id');
      const mine = isId(id) ? this.rows('SELECT value FROM scores WHERE board = ? AND period = ? AND id = ?', board, period, id)[0] : null;
      let rank = null;
      if (mine) rank = 1 + this.rows(`SELECT COUNT(*) AS n FROM scores WHERE board = ? AND period = ? AND value ${dir === 'low' ? '<' : '>'} ?`, board, period, mine.value)[0].n;
      // player ids stay private: only say which row is the caller's
      return json({ top: top.map(r => ({ name: r.name, value: r.value, you: r.id === id })), you: mine ? { value: mine.value, rank } : null });
    }
    if (request.method !== 'POST') return json({ error: 'method' }, 405);
    let b;
    try { b = await request.json(); } catch { return json({ error: 'bad body' }, 400); }
    const dir = BOARDS[b.board], name = cleanName(b.name), value = Math.round(b.value);
    if (!name) return json({ error: 'name' }, 400);
    if (!dir || !isId(b.id) || !isId(b.secret) || !(value > 0 && value <= LIMIT[dir])) return json({ error: 'bad score' }, 400);
    const who = this.rows('SELECT secret, last FROM players WHERE id = ?', b.id)[0];
    if (who && who.secret !== b.secret) return json({ error: 'not yours' }, 403);
    if (who && now - who.last < 1000) return json({ error: 'slow down' }, 429);
    this.sql.exec('INSERT INTO players VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, last = excluded.last', b.id, b.secret, name, now);
    const better = dir === 'low' ? '<' : '>';
    for (const period of ['all', week(now)]) {
      this.sql.exec(`INSERT INTO scores VALUES (?, ?, ?, ?, ?) ON CONFLICT(board, period, id) DO UPDATE SET value = excluded.value, at = excluded.at WHERE excluded.value ${better} scores.value`, b.board, period, b.id, value, now);
    }
    return json({ ok: true });
  }
}

/* ---------- race rooms: the rules are pure functions so they can be tested ---------- */
export const newRoom = () => ({ status: 'lobby', host: null, seed: 0, round: 0, players: {} });
const fresh = p => Object.assign(p, { cells: 0, stage: 1, hearts: 3, out: false });
export function join(room, id, name, outfit, now) {
  let p = room.players[id];
  if (!p) {
    if (Object.keys(room.players).length >= 8) return 'full';
    if (room.status === 'playing') return 'started';
    p = room.players[id] = fresh({ name, outfit, order: Object.keys(room.players).length });
  }
  Object.assign(p, { name, outfit, online: true, seen: now });
  if (!room.players[room.host]) room.host = id;
  return null;
}
function finish(room) {
  if (room.status === 'playing' && Object.values(room.players).every(p => p.out)) room.status = 'done';
}
export function leave(room, id, now) {
  const p = room.players[id];
  if (!p) return;
  p.online = false; p.seen = now;
  if (room.status !== 'playing') delete room.players[id];
  if (room.host === id) room.host = Object.keys(room.players).find(k => room.players[k].online) || null;
}
export function message(room, id, msg, now, random) {
  const p = room.players[id];
  if (!p) return false;
  p.seen = now;
  if ((msg.type === 'start' && room.status === 'lobby') || (msg.type === 'again' && room.status === 'done')) {
    if (id !== room.host) return false;
    for (const k of Object.keys(room.players)) if (!room.players[k].online) delete room.players[k];
    Object.values(room.players).forEach(fresh);
    Object.assign(room, { status: msg.type === 'start' ? 'playing' : 'lobby', seed: Math.floor(random() * 4294967296), round: room.round + 1 });
    return true;
  }
  if (msg.type === 'progress' && room.status === 'playing' && msg.round === room.round && !p.out) {
    const n = v => Math.max(0, Math.min(100000, Math.round(Number(v)) || 0));
    const next = { cells: Math.max(p.cells, n(msg.cells)), stage: n(msg.stage), hearts: n(msg.hearts), out: !!msg.out };
    const changed = Object.keys(next).some(k => next[k] !== p[k]);
    Object.assign(p, next);
    finish(room);
    return changed;
  }
  return false;
}
/* players who vanished or went silent are out */
export function sweep(room, now) {
  let changed = false;
  for (const p of Object.values(room.players)) {
    if (room.status === 'playing' && !p.out && now - p.seen > (p.online ? 90000 : 30000)) { p.out = true; changed = true; }
  }
  finish(room);
  return changed;
}

export class Room {
  constructor(ctx) { this.ctx = ctx; }
  async load() { return (await this.ctx.storage.get('room')) || newRoom(); }
  async save(room) {
    await this.ctx.storage.put('room', room);
    await this.ctx.storage.setAlarm(Date.now() + (room.status === 'playing' ? 15000 : 3600000));
  }
  broadcast(room) {
    for (const ws of this.ctx.getWebSockets()) {
      const { id } = ws.deserializeAttachment();
      const players = Object.entries(room.players).map(([k, p]) => ({ you: k === id, host: k === room.host, name: p.name, outfit: p.outfit, order: p.order, cells: p.cells, stage: p.stage, hearts: p.hearts, out: p.out, online: p.online }));
      try { ws.send(JSON.stringify({ type: 'room', status: room.status, seed: room.seed, round: room.round, players })); } catch {}
    }
  }
  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') return json({ error: 'websocket only' }, 426);
    const q = new URL(request.url).searchParams, id = q.get('id'), name = cleanName(q.get('name'));
    const [client, server] = Object.values(new WebSocketPair());
    const room = await this.load();
    const error = !isId(id) || !name ? 'name' : q.get('create') && Object.keys(room.players).length ? 'taken'
      : !q.get('create') && !Object.keys(room.players).length ? 'missing' : join(room, id, name, String(q.get('outfit') || '').slice(0, 12), Date.now());
    if (error) {
      server.accept();
      server.send(JSON.stringify({ type: 'error', error }));
      server.close(4000, error);
    } else {
      for (const old of this.ctx.getWebSockets(id)) old.close(4001, 'replaced');
      this.ctx.acceptWebSocket(server, [id]);
      server.serializeAttachment({ id });
      await this.save(room);
      this.broadcast(room);
    }
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(ws, text) {
    let msg;
    try { msg = JSON.parse(text); } catch { return; }
    const room = await this.load();
    if (message(room, ws.deserializeAttachment().id, msg, Date.now(), Math.random)) { await this.save(room); this.broadcast(room); }
    else await this.ctx.storage.put('room', room);
  }
  async webSocketClose(ws) {
    const { id } = ws.deserializeAttachment();
    if (this.ctx.getWebSockets(id).some(other => other !== ws && other.readyState === 1)) return;
    const room = await this.load();
    leave(room, id, Date.now());
    await this.save(room);
    this.broadcast(room);
  }
  async webSocketError(ws) { return this.webSocketClose(ws); }
  async alarm() {
    const room = await this.load();
    if (!this.ctx.getWebSockets().length && room.status !== 'playing') return this.ctx.storage.deleteAll();
    const changed = sweep(room, Date.now());
    await this.save(room);
    if (changed) this.broadcast(room);
  }
}
