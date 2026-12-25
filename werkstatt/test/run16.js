// One phone, two players: menu, hand-over, far seat input, round screen. Also the lobby without a live connection.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path');
const THREE_FILE = path.resolve(__dirname, '../vendor/node_modules/three/build/three.module.min.js');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errs = [], page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await page.route('**/cdn.jsdelivr.net/**', (r) => r.fulfill({ body: fs.readFileSync(THREE_FILE), contentType: 'text/javascript' }));
  await page.route('**/fonts.googleapis.com/**', (r) => r.abort()); await page.route('**/fonts.gstatic.com/**', (r) => r.abort());
  await page.addInitScript(() => { window.__CROK_TEST = true; window.__CROK_MENU = true; });
  await page.goto('http://localhost:8766/'); await page.waitForFunction(() => !!window.__crok);
  let ok = true; const need = (c, m) => { if (!c) { ok = false; console.log('FAIL', m); } };
  const step = (n) => page.evaluate((n) => { for (let i = 0; i < n; i++) window.__crok.tick(1 / 60); window.__crok.render(); }, n);
  const pic = (n) => page.screenshot({ path: path.resolve(__dirname, '../shots/' + n + '.png') });
  const ov = () => page.evaluate(() => [...document.querySelectorAll('.ov.open')].map((e) => e.id).join());
  const info = () => page.evaluate(() => { const c = window.__crok, M = c.M(); return M ? { seat: c.seat(), turn: M.turn, round: M.round, left: M.left, tw: M.tw, pts: M.pts, phase: M.phase, g: c.G.phase, aim: !!c.G.aimDisc } : null; });
  await step(5); await pic('n0-menu'); need(await ov() === 'menu', 'menu is shown first');
  // no live connection in this view
  await page.click('#mOnline'); await step(5);
  const lob = await page.evaluate(() => [document.getElementById('lobbyText').textContent, window.__crok.net.status]); console.log('lobby without a room:', lob);
  need(lob[1] === 'none' && /nicht zur Verfügung/.test(lob[0]), 'lobby says the connection is unavailable'); await pic('n1-lobby-none');
  await page.click('#lobbyBack'); need(await ov() === 'menu', 'back to the menu');
  // one phone
  await page.click('#mLocal'); await step(30);
  let s = await info(); need(s && s.seat === 0 && s.turn === 0 && s.aim && await ov() === '', 'local match starts with blue'); await pic('n2-local');
  const vis = await page.evaluate(() => ({ count: getComputedStyle(document.getElementById('count')).display, score: getComputedStyle(document.getElementById('score')).display, clear: document.getElementById('btnClear').parentNode.hidden ? 'none' : 'shown', scoreRight: document.getElementById('score').getBoundingClientRect().right, toolsLeft: document.getElementById('tools').getBoundingClientRect().left, toolsRight: document.getElementById('tools').getBoundingClientRect().right }));
  console.log('hud', vis); need(vis.count === 'none' && vis.score !== 'none' && vis.clear === 'none' && vis.scoreRight <= vis.toolsLeft && vis.toolsRight <= 390, 'match HUD fits the screen');
  // blue shoots short: open board, not in the 15 -> invalid, removed
  await page.evaluate(() => { const c = window.__crok, d = c.G.aimDisc; c.launch(d, 0, -40, 0); });
  for (let i = 0; i < 60 && await ov() !== 'pass'; i++) await step(10);
  s = await info(); const pt = await page.evaluate(() => document.getElementById('passTitle').textContent);
  console.log('after blue\'s short shot:', s, pt, await page.evaluate(() => window.__crok.world().discs.filter((d) => d.st === 0).length));
  need(await ov() === 'pass' && pt === 'Rot ist dran' && s.left[0] === 7 && s.turn === 1 && s.seat === 0, 'invalid shot removed, phone is to be passed on'); await pic('n3-pass');
  await page.click('#passGo'); await step(20);
  s = await info(); need(s.seat === 1 && s.aim, 'red sits down on the far side');
  // red, in aligning mode, drags the disc along its own line
  const st0 = await page.evaluate(() => { const c = window.__crok; c.setMode('aim'); const p = c.discPx(), d = c.G.aimDisc; return { p, x: d.x, z: d.z }; });
  need(st0.z < -20 && st0.p.y > 500, 'red\'s disc is on the far line of the board but at the bottom of red\'s screen: ' + JSON.stringify(st0));
  await page.mouse.move(st0.p.x, st0.p.y); await page.mouse.down(); for (let i = 1; i <= 8; i++) await page.mouse.move(st0.p.x + i * 8, st0.p.y - 1); await page.mouse.up(); await step(3);
  const st1 = await page.evaluate(() => { const c = window.__crok, d = c.G.aimDisc, p = c.discPx(); c.setMode('flick'); return { px: p.x, x: d.x, z: d.z, r: Math.hypot(d.x, d.z), phi: d.phi }; });
  console.log('drag right on screen: disc px', st0.p.x.toFixed(0), '->', st1.px.toFixed(0), 'board', st1.x.toFixed(1), st1.z.toFixed(1));
  need(st1.px > st0.p.x + 30 && Math.abs(st1.r - 30.48) < 0.1 && st1.z < -20, 'the disc follows the finger along red\'s line');
  // red flicks with a real stroke, straight up the screen: the disc must head for the centre
  const d = await page.evaluate(() => window.__crok.discPx());
  await page.mouse.move(d.x, d.y + 90); await page.mouse.down(); const t0 = Date.now(); for (let i = 1; i <= 10; i++) { while (Date.now() < t0 + i * 8) {} await page.mouse.move(d.x, d.y + 90 - i * 40); } await page.mouse.up();
  const v = await page.evaluate(() => { const s = window.__crok.world().shot; return s ? { owner: s.disc.owner, vx: s.disc.vx, vz: s.disc.vz, x: s.disc.x, z: s.disc.z } : null; });
  console.log('red\'s stroke:', v); need(v && v.owner === 1 && (v.vx * -v.x + v.vz * -v.z) > 0.6 * Math.hypot(v.vx, v.vz) * Math.hypot(v.x, v.z), 'red\'s flick goes towards the centre');
  await step(8); await pic('n4-red-shot');
  // play the round out with shots at the centre
  for (let k = 0; k < 40; k++) {
    for (let i = 0; i < 80; i++) { const o = await ov(); s = await info(); if (o === 'pass' || o === 'round' || (s.g === 'aim' && s.aim)) break; await step(10); }
    const o = await ov();
    if (o === 'round') break;
    if (o === 'pass') { await page.click('#passGo'); await step(10); continue; }
    await page.evaluate((k) => { const c = window.__crok, d = c.G.aimDisc, L = Math.hypot(d.x, d.z), v = k % 3 === 0 ? 60 : 102; c.launch(d, -d.x / L * v, -d.z / L * v, 0); }, k);
  }
  s = await info(); await step(5); await pic('n5-round');
  const rd = await page.evaluate(() => ({ title: document.getElementById('roundTitle').textContent, rows: [...document.querySelectorAll('#roundTab tbody tr')].map((r) => r.textContent.replace(/\s+/g, ' ').trim()), note: document.getElementById('roundNote').textContent, menuBtn: getComputedStyle(document.getElementById('roundMenu')).display }));
  console.log('round end:', s, rd); need(s.phase === 'roundEnd' && s.left[0] + s.left[1] === 0 && s.pts[0] + s.pts[1] === 2 && rd.menuBtn === 'none', 'round is scored after 16 shots');
  await page.click('#roundGo'); for (let i = 0; i < 20 && await ov() !== 'pass'; i++) await step(10);
  s = await info(); console.log('round 2:', s, await ov());
  need(s.round === 2 && s.turn === 1 && s.left[0] === 8, 'round 2: the other player starts');
  // menu and back, then practice
  await page.click('#btnMenu'); need(await ov() === 'menu' && await page.evaluate(() => !document.getElementById('mResume').hidden), 'menu offers the way back');
  await page.click('#mResume'); await page.click('#btnMenu'); await page.click('#mSolo'); await step(40);
  const solo = await page.evaluate(() => { const c = window.__crok; return { M: c.M(), seat: c.seat(), aim: !!c.G.aimDisc, owner: c.G.aimDisc && c.G.aimDisc.owner, count: getComputedStyle(document.getElementById('count')).display, mu: document.getElementById('mu').disabled }; });
  console.log('practice:', solo); need(solo.M === null && solo.seat === 0 && solo.aim && solo.owner === 0 && solo.count !== 'none' && !solo.mu, 'practice works after a match');
  console.log('errors', errs); need(errs.length === 0, 'no script errors');
  console.log(ok ? 'ok' : 'FAILED'); await browser.close(); process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
