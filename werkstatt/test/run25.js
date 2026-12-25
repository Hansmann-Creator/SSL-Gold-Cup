// How predictable is a flick with strokes shaped like a real finger's (smooth bell-shaped speed, not a ramp)?
// Same stroke, different run-up; a little beside the disc; a slightly curved path. Prints what the disc does.
const { open, step } = require('./browser2.js');
(async () => {
  const { browser, page, errs } = await open({ width: 360, height: 760 });
  const until = async (ph) => { for (let i = 0; i < 400; i++) { if (await page.evaluate(() => window.__crok.G.phase) === ph) return; await step(page, 6); } };
  const run = (o) => page.evaluate(async (o) => {
    const c = window.__crok, gl = document.getElementById('gl'), p = c.discPx(), id = 7 + Math.floor(Math.random() * 1e6);
    // straight up the screen through the disc, optionally `side` px beside it; `bend`: sideways sag of the path in px (an arc)
    const x0 = p.x + (o.side || 0), y0 = p.y + o.D, dt = 1 / o.hz, L = o.L, T = o.T, cut = o.cut || 1;
    const pos = (t) => { const u = Math.min(1, t / T); return L * (10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5); };
    const ev = (type, x, y, t) => { const e = new PointerEvent(type, { pointerId: id, isPrimary: true, clientX: x, clientY: y, bubbles: true, pointerType: 'touch' }); Object.defineProperty(e, 'timeStamp', { value: t }); gl.dispatchEvent(e); };
    const base = performance.now() + 5, before = c.G.shots; let vPass = 0, last = 0;
    ev('pointerdown', x0, y0, base);
    let t = (o.phase || 0.3) * dt;
    for (let i = 0; i < 400 && t <= T * cut; i++, t += dt) {
      const s = pos(t), bx = (o.bend || 0) * Math.sin(Math.PI * s / L);
      if (!vPass && s >= o.D) vPass = (pos(t) - pos(t - 0.004)) / 0.004;
      ev('pointermove', x0 + bx, y0 - s, base + t * 1000); last = s;
    }
    ev('pointerup', x0, y0 - last, base + t * 1000 + 4);
    c.tick(1 / 60);
    const sh = c.world().shot, fired = c.G.shots > before;
    return { v: fired ? Math.hypot(sh.disc.vx, sh.disc.vz) : 0, dir: fired ? Math.atan2(sh.disc.vx, -sh.disc.vz) * 180 / Math.PI : NaN, vPass, peak: 1.875 * L / T, toast: document.getElementById('toast').className ? document.getElementById('toast').textContent : '' };
  }, o);
  const reset = async () => { await page.evaluate(() => { window.__crok.startSolo(); document.getElementById('toast').className = ''; }); await until('aim'); await step(page, 4); await page.evaluate(() => window.__crok.setMode('flick')); };
  await until('aim'); await step(page, 6);
  const px = await page.evaluate(() => window.__crok.discPx()); console.log('disc on screen: radius about', (px.core / 1.15).toFixed(0), 'px; corridor +-', px.hit.toFixed(0), 'px; core', px.core.toFixed(0));
  const f = (n, d = 0) => (Number.isFinite(n) ? n.toFixed(d) : '  -').padStart(5);
  for (const [L, T, cut, name] of [[350, 0.2, 1, 'full stroke 350 px in 0.20 s'], [350, 0.2, 0.62, 'same, finger lifted while still fast'], [220, 0.16, 1, 'short stroke 220 px in 0.16 s'], [500, 0.3, 1, 'long calm stroke 500 px in 0.30 s']]) {
    console.log('\n' + name + ' (top speed ' + (1.875 * L / T).toFixed(0) + ' px/s)\n  run-up px | finger at the disc px/s | disc cm/s (60 Hz) | disc cm/s (120 Hz)');
    for (const D of [25, 40, 60, 90, 130, 180, 240]) {
      if (D > L * cut - 20) continue;
      const r = []; for (const hz of [60, 120]) { await reset(); r.push(await run({ D, L, T, hz, cut })); }
      console.log('  ' + f(D) + '     | ' + f(r[0].vPass) + '                 | ' + f(r[0].v) + '             | ' + f(r[1].v) + '   ' + (r[0].toast || r[1].toast));
    }
  }
  console.log('\nbeside the disc (stroke 350 px in 0.20 s, run-up 90): px beside | disc cm/s | direction deg');
  for (const side of [-24, -18, -12, -6, 0, 6, 12, 18, 24]) { await reset(); const r = await run({ D: 90, L: 350, T: 0.2, hz: 120, side }); console.log('  ' + f(side) + ' | ' + f(r.v) + ' | ' + f(r.dir, 1) + '  ' + r.toast); }
  console.log('\ncurved path (sag in px over the stroke), run-up 40 / 90 / 180: direction deg');
  for (const bend of [0, 8, 16]) { const o = []; for (const D of [40, 90, 180]) { await reset(); const r = await run({ D, L: 350, T: 0.2, hz: 120, bend }); o.push(f(r.dir, 1)); } console.log('  sag ' + f(bend) + ': ' + o.join(' ')); }
  await page.evaluate(() => { window.__crok.settings.run = true; });
  console.log('\nwith "Anlauf zählt" (stroke 350 px in 0.20 s): run-up px | finger at the disc px/s | disc cm/s 60 Hz | 120 Hz');
  for (const D of [25, 40, 60, 90, 130, 180]) { const r = []; for (const hz of [60, 120]) { await reset(); r.push(await run({ D, L: 350, T: 0.2, hz })); } console.log('  ' + f(D) + ' | ' + f(r[0].vPass) + ' | ' + f(r[0].v) + ' | ' + f(r[1].v) + '  ' + (r[0].toast || r[1].toast)); }
  await page.evaluate(() => { window.__crok.settings.run = false; });
  console.log(errs.filter((e) => !/ERR_FAILED/.test(e)));
  await browser.close();
})();
