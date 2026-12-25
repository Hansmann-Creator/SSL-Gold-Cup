// Replays finger strokes with exact timing: the same flick, started at different distances from the disc, sampled at
// 60 or 120 Hz, a little beside the centre. How often does it shoot, and how even is the result?
const { open, step } = require('./browser2.js');
(async () => {
  const { browser, page, errs } = await open({ width: 390, height: 844 });
  const until = async (ph) => { for (let i = 0; i < 400; i++) { if (await page.evaluate(() => window.__crok.G.phase) === ph) return; await step(page, 6); } };
  // one stroke: start at rest D px below the disc, speed up to peak V within 70 ms, keep going 70 px past the disc, lift
  const run = (o) => page.evaluate(async (o) => {
    const c = window.__crok, gl = document.getElementById('gl'), p = c.discPx(), id = 7 + Math.floor(Math.random() * 1e6);
    const ang = (o.ang || 0) * Math.PI / 180, ux = Math.sin(ang), uy = -Math.cos(ang), nx = -uy, ny = ux;
    const x0 = p.x - ux * o.D + nx * (o.side || 0), y0 = p.y - uy * o.D + ny * (o.side || 0), T = 0.07, L = o.D + (o.past || 420), dt = 1 / o.hz;
    const pos = (t) => (t < T ? o.V * (t / 2 - T / (2 * Math.PI) * Math.sin(Math.PI * t / T)) : o.V * (T / 2 + (t - T)));     // smooth start, then steady
    const ev = (type, x, y, t) => { const e = new PointerEvent(type, { pointerId: id, isPrimary: true, clientX: x, clientY: y, bubbles: true, pointerType: 'touch' }); Object.defineProperty(e, 'timeStamp', { value: t }); gl.dispatchEvent(e); };
    const base = performance.now() + 5, before = c.G.shots;
    ev('pointerdown', x0, y0, base);
    if (o.rest) { /* finger lies still for a moment first */ }
    let t = (o.phase || 0) * dt + (o.rest || 0), fired = false;
    for (let i = 0; i < 400; i++) {
      const tt = Math.max(0, t - (o.rest || 0)), s = Math.min(pos(tt), L), jx = (Math.sin(i * 12.9898 + o.D) * 0.5) * (o.jit || 0), jt = (Math.sin(i * 78.233 + o.V) * 0.5) * (o.tj || 0);
      ev('pointermove', x0 + ux * s + nx * jx, y0 + uy * s + ny * jx, base + (t * 1000) + jt);
      if (s >= L) break;
      t += dt;
    }
    if (o.hold) { await new Promise((r) => setTimeout(r, 160)); c.tick(1 / 60); }
    ev('pointerup', x0 + ux * L, y0 + uy * L, base + t * 1000 + 8);
    c.tick(1 / 60);
    const sh = c.world().shot;
    fired = c.G.shots > before;
    return fired ? { v: Math.hypot(sh.disc.vx, sh.disc.vz), dir: Math.atan2(sh.disc.vx, -sh.disc.vz) * 180 / Math.PI } : null;
  }, o);
  const reset = async () => { await page.evaluate(() => window.__crok.startSolo()); await until('aim'); await step(page, 4); await page.evaluate(() => window.__crok.setMode('flick')); };
  await until('aim'); await step(page, 6);
  const Ds = [8, 20, 28, 36, 50, 80, 130, 200], rows = [];
  let all = 0, hit = 0;
  const table = {};
  for (const V of process.env.QUICK ? [] : [2200, 3500, 6000]) for (const D of Ds) {
    const vs = []; let n = 0;
    for (const hz of [60, 120]) for (const phase of [0.1, 0.9]) for (const side of [-5, 0, 5]) {
      await reset(); const r = await run({ D, V, hz, phase, side, jit: 2, tj: 3 }); n++; all++;
      if (r) { vs.push(r.v); hit++; }
    }
    table[V + ':' + D] = { n, vs };
    const mean = vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : 0;
    rows.push([V, D, vs.length + '/' + n, mean.toFixed(0), vs.length ? Math.min(...vs).toFixed(0) + '-' + Math.max(...vs).toFixed(0) : '-']);
  }
  console.log('peak px/s | start px below disc | shots | mean cm/s | range');
  for (const r of rows) console.log(String(r[0]).padStart(6), String(r[1]).padStart(5), r[2].padStart(7), r[3].padStart(5), r[4].padStart(10));
  // the same flick should give about the same shot wherever it starts (from just outside the disc on)
  let ok = true; const need = (c, m) => { if (!c) { ok = false; console.log('FAIL', m); } };
  for (const V of process.env.QUICK ? [] : [2200, 3500, 6000]) {
    const vs = [].concat(...Ds.filter((D) => D >= 20).map((D) => table[V + ':' + D].vs)), n = Ds.filter((D) => D >= 20).reduce((a, D) => a + table[V + ':' + D].n, 0);
    const mean = vs.reduce((a, b) => a + b, 0) / (vs.length || 1), sd = Math.sqrt(vs.reduce((a, b) => a + (b - mean) * (b - mean), 0) / (vs.length || 1));
    console.log('peak', V, ': fired', vs.length + '/' + n, 'mean', mean.toFixed(0), 'spread (sd/mean)', (100 * sd / (mean || 1)).toFixed(0) + '%');
    need(vs.length === n, 'every flick from outside the disc must shoot (peak ' + V + ')');
    need(sd / mean < 0.1, 'same flick, same strength, whatever the run-up (peak ' + V + ')');
  }
  if (!process.env.QUICK) need(table['2200:8'].vs.length === 0 && table['6000:8'].vs.length === 0, 'a finger put down on the disc itself must not shoot');
  // direction: a straight stroke with a shaky finger (2 px) should give a straight shot, also from a short run-up
  for (const D of [30, 36, 80, 200]) { const ds = []; for (const hz of [60, 120]) for (const phase of [0.1, 0.4, 0.7, 0.95]) { await reset(); const r = await run({ D, V: 3500, hz, phase, jit: 2, tj: 3 }); if (r) ds.push(r.dir); }
    const mean = ds.reduce((a, b) => a + b, 0) / ds.length, sd = Math.sqrt(ds.reduce((a, b) => a + (b - mean) * (b - mean), 0) / ds.length); console.log('start', D, 'px: direction scatter', sd.toFixed(2), 'deg over', ds.length, 'strokes'); need(ds.length === 8 && sd < 1.5, 'straight strokes give straight shots (start ' + D + ')'); }
  // special cases
  await reset(); const slow = await run({ D: 80, V: 450, hz: 60, phase: 0.3 }); need(!slow, 'a slow push does not shoot');
  await reset(); const adj = await run({ D: 90, V: 3500, hz: 60, phase: 0.3, rest: 0.5 }); need(!!adj, 'resting first, then flicking, shoots');
  await reset(); const hold = await run({ D: 26, V: 3500, hz: 60, phase: 0.3, hold: true, past: 30 }); need(!!hold, 'a finger that stops right after the disc still shoots');
  for (const D of [30, 40]) { await reset(); const sh = await run({ D, V: 3500, hz: 60, phase: 0.4, past: 45 }); console.log('short stroke, start', D, 'px, ends 45 px past the disc ->', sh && sh.v.toFixed(0), 'cm/s'); need(!!sh, 'a short stroke shoots'); }
  await reset(); const miss = await run({ D: 80, V: 3500, hz: 60, phase: 0.3, side: 45 }); need(!miss, 'a stroke well beside the disc does nothing');
  await reset(); const diag = await run({ D: 80, V: 3500, hz: 120, phase: 0.3, ang: 25 }); need(diag && Math.abs(diag.dir) > 5, 'a slanted stroke gives a slanted shot'); console.log('slanted stroke 25 deg on screen -> shot', diag && diag.dir.toFixed(1), 'deg on the board');
  const c0 = [], cs = []; for (const side of [-7, 0, 7, -16, 16]) { await reset(); const r = await run({ D: 80, V: 3500, hz: 120, phase: 0.4, side }); (Math.abs(side) > 10 ? cs : c0).push(r ? r.dir : NaN); }
  console.log('centre zone (0, +-7 px):', c0.map((d) => d.toFixed(1)).join(' '), ' clearly beside (+-16 px):', cs.map((d) => d.toFixed(1)).join(' '));
  console.log('total', hit + '/' + all, 'errors', errs.filter((e) => !/ERR_FAILED/.test(e)));
  console.log(ok ? 'ok' : 'FAILED'); await browser.close(); process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
