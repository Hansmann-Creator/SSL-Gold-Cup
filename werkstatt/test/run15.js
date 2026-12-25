// Two pages play a whole match against each other over the stand-in room.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path');
const fake = require('./fakeroom.js');
const THREE_FILE = path.resolve(__dirname, '../vendor/node_modules/three/build/three.module.min.js');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const errs = [];
  const mk = async (tag) => {
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push(tag + ' pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(m.text())) errs.push(tag + ' console: ' + m.text()); });
    await page.route('**/cdn.jsdelivr.net/**', (r) => r.fulfill({ body: fs.readFileSync(THREE_FILE), contentType: 'text/javascript' }));
    await page.route('**/fonts.googleapis.com/**', (r) => r.abort()); await page.route('**/fonts.gstatic.com/**', (r) => r.abort());
    await page.addInitScript(() => { window.__CROK_TEST = true; window.__CROK_MENU = true; });
    await page.addInitScript(fake);
    await page.goto('http://localhost:8766/');
    await page.waitForFunction(() => !!window.__crok, null, { timeout: 30000 });
    return page;
  };
  let ok = true; const need = (c, m) => { if (!c) { ok = false; console.log('FAIL', m); } };
  const step = (page, n) => page.evaluate((n) => { for (let i = 0; i < n; i++) window.__crok.tick(1 / 60); }, n);
  const both = async (pages, n) => { for (const p of pages) await step(p, n); };
  const info = (page) => page.evaluate(() => { const c = window.__crok, M = c.M(); return M ? { id: M.id, v: M.v, mode: M.mode, seat: c.seat(), turn: M.turn, round: M.round, left: M.left, tw: M.tw, pts: M.pts, phase: M.phase, g: c.G.phase, aim: !!c.G.aimDisc, st: JSON.stringify(c.packState().discs), dev: c.net.dev, opp: !!c.net.opp } : { none: true, status: c.net.status, lobby: document.getElementById('lobbyText').textContent }; });
  const A = await mk('A'), B = await mk('B');
  await A.screenshot({ path: path.resolve(__dirname, '../shots/m0-menu.png') });
  await A.click('#mOnline'); await both([A, B], 5);
  console.log('A alone in the lobby:', (await info(A)).lobby);
  await A.screenshot({ path: path.resolve(__dirname, '../shots/m1-lobby.png') });
  // the second phone only has the page open: it joins by itself
  await both([A, B], 40);
  for (let i = 0; i < 40; i++) { await both([A, B], 6); const a = await info(A), b = await info(B); if (!a.none && !b.none && a.aim && b.aim) break; }
  let a = await info(A), b = await info(B);
  console.log('paired:', { A: [a.seat, a.id, a.v], B: [b.seat, b.id, b.v] });
  need(!a.none && !b.none && a.id === b.id && a.seat !== b.seat && a.mode === 'online', 'both phones are in the same match on opposite seats');
  const pages = a.seat === 0 ? [A, B] : [B, A];            // pages[seat]
  // a shot from the page whose turn it is; kind picks what to aim at
  const shoot = (page, k) => page.evaluate((k) => {
    const c = window.__crok, M = c.M(), d = c.G.aimDisc, w = c.world();
    const opp = w.discs.filter((o) => o.st === 0 && o.owner !== d.owner && o !== d);
    let tx = 0, tz = 0, v = [100, 104, 96, 110, 92, 118][k % 6];
    if (opp.length && k % 4 !== 3) { const o = opp[k % opp.length]; tx = o.x; tz = o.z; v = [170, 230, 140, 200][k % 4]; }
    const L = Math.hypot(tx - d.x, tz - d.z), jit = ((k * 7919) % 13 - 6) * 0.004;
    const ux = (tx - d.x) / L, uz = (tz - d.z) / L, co = Math.cos(jit), si = Math.sin(jit);
    c.launch(d, (ux * co - uz * si) * v, (ux * si + uz * co) * v, (k % 3 - 1) * 6);
  }, k);
  let k = 0, maxDev = 0, shots = 0, mism = 0, rounds = 0, viewOk = 0;
  for (let guard = 0; guard < 4000; guard++) {
    a = await info(pages[0]); b = await info(pages[1]);
    if (a.phase === 'matchEnd' && b.phase === 'matchEnd') break;
    if (a.phase !== 'play' || b.phase !== 'play') {
      const open = async (p) => p.evaluate(() => document.getElementById('round').classList.contains('open'));
      if (a.phase === b.phase && a.v === b.v && await open(pages[0]) && await open(pages[1])) { rounds++; if (rounds === 1) { await pages[1].evaluate(() => window.__crok.render()); await pages[1].screenshot({ path: path.resolve(__dirname, '../shots/m3-round.png') }); } await pages[rounds % 2].click('#roundGo'); }
      await both(pages, 20); continue;
    }
    if (!(a.aim && b.aim && a.g === 'aim' && b.g === 'aim' && a.v === b.v)) { await both(pages, 6); continue; }
    need(a.turn === b.turn && a.st === b.st, 'boards agree before shot ' + shots + ': ' + a.st + ' vs ' + b.st);
    if (a.st !== b.st) mism++;
    if (shots === 5) { await pages[0].evaluate(() => window.__crok.render()); await pages[1].evaluate(() => window.__crok.render()); await pages[0].screenshot({ path: path.resolve(__dirname, '../shots/m2-seat0.png') }); await pages[1].screenshot({ path: path.resolve(__dirname, '../shots/m2-seat1.png') }); }
    // the watching phone follows the shooter's disc along the line
    if (shots === 3) { const sh = pages[a.turn], wa = pages[1 - a.turn]; await sh.evaluate(() => { const c = window.__crok; c.setMode('aim'); c.G.aimDisc.phi = 0.3; const q = c.K.shotPos(c.G.aimDisc.owner, 0.3); c.G.aimDisc.x = q.x; c.G.aimDisc.z = q.z; c.net.set({ aim: 0.3 }); c.setMode('flick'); }); await both(pages, 20); const phi = await wa.evaluate(() => window.__crok.G.aimDisc.phi); need(Math.abs(phi - 0.3) < 0.02, 'the opponent\'s disc follows along the line: ' + phi); }
    await shoot(pages[a.turn], k++); shots++;
    // the other page must start moving within a few frames
    await both(pages, 3); const w = await info(pages[1 - a.turn]); if (w.g === 'moving') viewOk++;
    for (let i = 0; i < 300; i++) { await both(pages, 10); const x = await info(pages[0]), y = await info(pages[1]); if (x.v === y.v && x.v > a.v && x.g !== 'moving' && y.g !== 'moving') break; }
    const d0 = (await info(pages[0])).dev, d1 = (await info(pages[1])).dev; maxDev = Math.max(maxDev, d0, d1);
    if (shots === 20) {                                      // one phone is reloaded in the middle of the match
      const R = pages[1]; const before = await info(R);
      await R.reload(); await R.waitForFunction(() => !!window.__crok);      // no tap needed: the page finds its match again
      for (let i = 0; i < 60; i++) { await both(pages, 6); const y = await info(R); if (!y.none && y.v >= before.v && y.opp) break; }
      const after = await info(R), other = await info(pages[0]);
      console.log('reload: before', [before.v, before.seat, before.round], 'after', [after.v, after.seat, after.round], 'other', [other.v]);
      need(!after.none && after.id === before.id && after.seat === before.seat && after.st === other.st, 'a reloaded phone gets its seat and the board back');
    }
  }
  a = await info(pages[0]); b = await info(pages[1]);
  console.log('STATE0', JSON.stringify(a)); console.log('STATE1', JSON.stringify(b)); console.log('ov', await pages[0].evaluate(() => [...document.querySelectorAll('.ov.open')].map((e) => e.id)), await pages[1].evaluate(() => [...document.querySelectorAll('.ov.open')].map((e) => e.id)));
  console.log('shots', shots, 'rounds', rounds, 'watcher started at once', viewOk + '/' + shots, 'largest gap between the two boards\' own runs (cm)', maxDev);
  console.log('end', { phase: a.phase, pts: a.pts, ptsB: b.pts, v: [a.v, b.v] });
  need(a.phase === 'matchEnd' && b.phase === 'matchEnd' && a.pts[0] + a.pts[1] === 8 && String(a.pts) === String(b.pts), 'match ends with 8 points shared, same on both phones');
  need(shots === 64 && viewOk >= shots - 1, 'all 64 shots were played and watched live');
  need(maxDev < 0.001, 'both phones compute the same shot (gap ' + maxDev + ')');
  const sizes = [await A.evaluate(() => window.__fake.max()), await B.evaluate(() => window.__fake.max())];
  console.log('largest presence object (bytes)', sizes); need(Math.max(...sizes) < 3600, 'presence stays under 4 KiB');
  for (let i = 0; i < 40; i++) await both(pages, 6);
  await pages[1].evaluate(() => window.__crok.render());
  await pages[1].screenshot({ path: path.resolve(__dirname, '../shots/m4-end.png') });
  // rematch from the end screen
  await pages[0].click('#roundGo'); for (let i = 0; i < 30; i++) { await both(pages, 6); }
  a = await info(pages[0]); b = await info(pages[1]); need(a.phase === 'play' && b.phase === 'play' && a.round === 1 && b.round === 1 && a.turn === 1 && String(a.pts) === '0,0', 'rematch starts on both phones, the other player begins');
  // the opponent leaves: the strip says so
  await pages[1].evaluate(() => window.__fake.drop()); await both(pages, 30);
  const strip = await pages[0].evaluate(() => [document.getElementById('turn').textContent, window.__crok.net.opp === null]); console.log('opponent gone ->', strip);
  console.log('errors', errs); need(errs.length === 0, 'no script errors');
  console.log(ok ? 'ok' : 'FAILED');
  await browser.close(); process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
