const { open, step, shot } = require('./browser2.js');
(async () => {
  const { browser, page, errs } = await open({ width: 390, height: 844 });
  const S = () => page.evaluate(() => { const c = window.__crok, w = c.world(); return { ph: c.G.phase, shots: c.G.shots, tw: c.G.tw, n: w.discs.length }; });
  const until = async (ph) => { for (let i = 0; i < 700 && (await S()).ph !== ph; i++) await step(page, 8); };
  let ok = true; const need = (c, m) => { if (!c) { ok = false; console.log('FAIL', m); } };
  await until('aim'); await step(page, 10); await shot(page, 'u1-aim');
  // 1. the strike model, fed directly: speed on the glass -> disc speed; off-centre -> sideways and spin
  const model = await page.evaluate(() => {
    const c = window.__crok, p = c.discPx(), out = { contact: p.contact, K: c.DISC_MAX, rows: [] }; c.settings.off = 25;      // the sideways effect is optional now; this part tests it switched on
    for (const px of [1000, 1600, 2500, 3200, 3800, 5100, 6400, 7700, 20000]) { const f = c.flickVector({ x: 0, y: -px }, px, p.x, p.y + p.contact, p); out.rows.push([px, +f.speed.toFixed(0), +f.vx.toFixed(1), +f.w.toFixed(2)]); }
    out.off = [];
    for (const k of [-0.9, -0.6, -0.2, 0, 0.2, 0.6, 0.9]) { const o = Math.round(k * p.contact); const f = c.flickVector({ x: 0, y: -3200 }, 3200, p.x + o, p.y + p.contact, p); out.off.push([o, +f.speed.toFixed(0), +(Math.atan2(f.vx, -f.vz) * 180 / Math.PI).toFixed(1), +f.w.toFixed(1)]); }
    c.settings.off = 0;
    return out;
  });
  console.log('contact radius px', model.contact.toFixed(1), 'disc max', model.K.toFixed(0));
  console.log('px/s -> disc cm/s, vx, spin:', JSON.stringify(model.rows));
  console.log('finger passes x px beside centre -> speed, angle (deg, + = right), spin:', JSON.stringify(model.off));
  need(model.rows.every((r, i, a) => i === 0 || r[1] > a[i - 1][1]), 'speed must grow with finger speed');
  need(model.rows[8][1] <= model.K + 1 && model.rows[8][1] > 0.8 * model.K, 'the fastest finger comes close to the human limit and never passes it');
  need(Math.abs(model.rows[3][3]) < 0.05 && Math.abs(model.off[3][3]) < 0.05, 'centre hit: no spin');
  const C0 = model.off[3][2], L = model.off[1].slice(), R = model.off[5].slice(); L[2] -= C0; R[2] -= C0;      // angles relative to the centre hit: the seat looks at the board slightly from the side
  need(L[2] > 1 && R[2] < -1, 'finger left of centre pushes the disc to the right, and the other way round: ' + L[2] + ' ' + R[2]);
  need(Math.abs(L[2] + R[2]) < 0.6 && Math.abs(L[3] + R[3]) < 0.3 && Math.abs(L[3]) > 0.5, 'mirror symmetry and spin');
  need(model.off[0][1] < model.off[3][1], 'a grazing hit is weaker');
  // 2. a real pointer stroke through the middle
  const d = await page.evaluate(() => { window.__crok.setMode('flick'); return window.__crok.discPx(); });
  await page.mouse.move(d.x, d.y + 90); await page.mouse.down(); const t0 = Date.now();
  for (let i = 1; i <= 10; i++) { while (Date.now() < t0 + i * 8) {} await page.mouse.move(d.x, d.y + 90 - i * 40); }
  await page.mouse.up();
  const v1 = await page.evaluate(() => { const c = window.__crok, s = c.world().shot; return s ? { v: Math.hypot(s.disc.vx, s.disc.vz), ctx: !!c.snd.ctx, bank: c.snd.bank ? Object.keys(c.snd.bank).length : 0, state: c.snd.ctx && c.snd.ctx.state } : null; });
  console.log('pointer stroke ->', v1, await S());
  need(v1 && v1.v > 15 && v1.bank === 9, 'pointer stroke launches and the sounds are built');
  await step(page, 6); await shot(page, 'u2-moving');
  // 3. a run of shots: knocks, posts, ditch, hole; count what the sound engine was asked to play
  await page.evaluate(() => { const s = window.__crok.snd; s.log = {}; const p = s.play; s.play = function (n, o) { s.log[n] = (s.log[n] || 0) + 1; s.maxGain = Math.max(s.maxGain || 0, (o && o.gain) || 1); s.maxAt = Math.max(s.maxAt || 0, (o && o.at) || 0); return p.call(s, n, o); }; });
  for (let k = 0; k < 16; k++) {
    await until('aim');
    await page.evaluate((k) => { const c = window.__crok, d = c.G.aimDisc, L = Math.hypot(d.x, d.z); const v = [100, 180, 260, 96, 290, 104, 230, 98][k % 8], a = (k % 5 - 2) * 0.03; const ux = -d.x / L, uz = -d.z / L; c.launch(d, (ux * Math.cos(a) - uz * Math.sin(a)) * v, (ux * Math.sin(a) + uz * Math.cos(a)) * v, k % 3 ? 0 : 20); }, k);
    if (k === 9) { await step(page, 12); await shot(page, 'u3-midshot'); }
  }
  await until('aim'); await step(page, 20);
  const snd = await page.evaluate(() => { const s = window.__crok.snd; return { log: s.log, maxGain: s.maxGain, maxAt: s.maxAt, voices: s.voices }; });
  console.log('sounds played', JSON.stringify(snd), await S());
  need(snd.log.flick === 16 && snd.log.clack > 3 && snd.log.place > 10, 'flick, clack and place sounds were played');
  need(snd.maxGain <= 1 && snd.maxAt < 0.9, 'gains and delays in range');
  // 4. sliders change the physics
  await page.click('#btnSens');
  const phys = await page.evaluate(() => { const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input')); }; set('mu', 18); set('rest', 90); set('off', 0); const c = window.__crok; const p = c.discPx(); const f = c.flickVector({ x: 0, y: -3200 }, 3200, p.x + 8, p.y + p.contact, p), f0 = c.flickVector({ x: 0, y: -3200 }, 3200, p.x, p.y + p.contact, p); return { mu: c.C.MU, e: c.C.E_DD, decel: c.C.DECEL, vx: f.vx - f0.vx, out: document.getElementById('muOut').textContent }; });
  console.log('sliders', phys); need(Math.abs(phys.mu - 0.18) < 1e-9 && Math.abs(phys.e - 0.9) < 1e-9 && Math.abs(phys.vx) < 0.01, 'sliders reach the physics');
  await shot(page, 'u4-panel');
  await page.click('#btnDefaults'); const def = await page.evaluate(() => window.__crok.C.MU); need(Math.abs(def - 0.1) < 1e-9, 'defaults restore');
  const real = errs.filter((e) => !/ERR_FAILED/.test(e));
  console.log('errors', real); need(real.length === 0, 'no script errors');
  console.log(ok ? 'ok' : 'FAILED');
  await browser.close(); process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
