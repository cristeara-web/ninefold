// Balance check: a bot that never makes mistakes and buys the first relic it can.
const NF = require('../src/engine.js');
function bot(seed, errorRate) {
  const run = NF.newRun(seed);
  let rounds = 0, placed = [];
  while (run.phase !== 'won' && run.phase !== 'lost') {
    if (run.phase === 'ready') NF.startRound(run);
    let n = 0;
    while (run.phase === 'play') {
      const r = run.round;
      let best = null;
      for (const card of r.hand) for (let c = 0; c < 81; c++) {
        if (r.grid[c] || (card.edition !== 'wild' && r.solution[c] !== card.digit)) continue;
        r.grid[c] = r.solution[c];
        const s = NF.scoreFor(run, card, c, r.solution[c], NF.completedUnits(r.grid, c)).total;
        r.grid[c] = 0;
        if (!best || s > best.s) best = { s, card, c };
      }
      if (NF.rand(run) < errorRate) r.streak = 0, r.hearts--;
      if (r.hearts <= 0) { run.phase = 'lost'; break; }
      if (best) { NF.play(run, best.card.id, best.c); n++; }
      else if (!NF.discard(run, r.hand.map(c => c.id))) run.phase = 'lost';
    }
    if (run.phase === 'chest') { const o = run.chest.options, i = o.findIndex(x => x.kind === "relic"); NF.claim(run, Math.max(0, i)); }
    if (run.phase === 'shop') {
      rounds++; placed.push(n);
      run.shop.items.forEach((it, i) => it.kind === 'relic' && NF.buy(run, i));
      NF.nextRound(run);
    }
  }
  return { won: run.phase === 'won', rounds, placed, ante: run.ante };
}
for (const err of [0, 0.02]) {
  const res = [...Array(60)].map((_, i) => bot(1000 + i, err));
  const by = Array(18).fill(0).map((_, k) => { const v = res.map(r => r.placed[k]).filter(x => x !== undefined); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : '-'; });
  console.log(`error ${err}: won ${res.filter(r => r.won).length}/60, avg rounds ${(res.reduce((a, r) => a + r.rounds, 0) / 60).toFixed(1)}`);
  console.log('  placements per round:', by.join(' '));
}
