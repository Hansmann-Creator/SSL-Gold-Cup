// A phone that comes back without its name (storage wiped) sits down in the empty chair.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path'), fake = require('./fakeroom.js');
const THREE_FILE = path.resolve(__dirname, '../vendor/node_modules/three/build/three.module.min.js');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }), errs = [];
  const mk = async () => { const page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(e.message));
    await page.route('**/cdn.jsdelivr.net/**', (r) => r.fulfill({ body: fs.readFileSync(THREE_FILE), contentType: 'text/javascript' })); await page.route('**/fonts.g*/**', (r) => r.abort());
    await page.addInitScript(() => { window.__CROK_TEST = true; window.__CROK_MENU = true; }); await page.addInitScript(fake);
    await page.goto('http://localhost:8766/'); await page.waitForFunction(() => !!window.__crok); return page; };
  const step = (p, n) => p.evaluate((n) => { for (let i = 0; i < n; i++) window.__crok.tick(1 / 60); }, n);
  const info = (p) => p.evaluate(() => { const c = window.__crok, M = c.M(); return M ? { id: M.id, v: M.v, seat: c.seat(), turn: M.turn, left: M.left, g: c.G.phase, aim: !!c.G.aimDisc, st: JSON.stringify(c.packState().discs), opp: !!c.net.opp, cid: c.net.cid } : null; });
  let ok = true; const need = (c, m) => { if (!c) { ok = false; console.log('FAIL', m); } };
  const A = await mk(), B = await mk();
  // B is practising when A starts waiting: B is offered to join and taps once
  await B.click('#mSolo'); await step(B, 30);
  await A.click('#mOnline'); for (let i = 0; i < 12; i++) { await step(A, 6); await step(B, 6); }
  const chip = await B.evaluate(() => [document.getElementById('joinChip').hidden, window.__crok.M()]); console.log('chip while practising:', chip);
  need(chip[0] === false && chip[1] === null, 'a practising phone is offered to join, not pulled in');
  await B.click('#joinChip');
  for (let i = 0; i < 40; i++) { await step(A, 6); await step(B, 6); const a = await info(A), b = await info(B); if (a && b && a.aim && b.aim) break; }
  let a = await info(A), b = await info(B); const pages = a.seat === 0 ? [A, B] : [B, A];
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i < 60; i++) { a = await info(pages[0]); b = await info(pages[1]); if (a.aim && b.aim && a.v === b.v && a.g === 'aim' && b.g === 'aim') break; await step(pages[0], 6); await step(pages[1], 6); }
    await pages[a.turn].evaluate(() => { const c = window.__crok, d = c.G.aimDisc, L = Math.hypot(d.x, d.z); c.launch(d, -d.x / L * 70, -d.z / L * 70, 0); });
    for (let i = 0; i < 60; i++) { await step(pages[0], 10); await step(pages[1], 10); const x = await info(pages[0]), y = await info(pages[1]); if (x.v === y.v && x.v > a.v && x.g !== 'moving' && y.g !== 'moving') break; }
  }
  const before = await info(pages[1]), other0 = await info(pages[0]);
  await pages[1].evaluate(() => sessionStorage.clear()); await pages[1].reload(); await pages[1].waitForFunction(() => !!window.__crok); for (let i = 0; i < 5; i++) { await step(pages[0], 6); await step(pages[1], 6); }
  await new Promise((r) => setTimeout(r, 3000));
  for (let i = 0; i < 40; i++) { await step(pages[0], 6); await step(pages[1], 6); }
  const after = await info(pages[1]), other = await info(pages[0]);
  console.log('before', before && [before.cid, before.seat, before.v], 'after', after && [after.cid, after.seat, after.v, after.opp], 'other', [other.v, other.opp, other.seat]);
  need(after && after.cid !== before.cid && after.id === before.id && after.seat === before.seat && other.opp && after.opp && after.st === other.st && other.st === other0.st, 'the nameless phone takes the empty chair and gets the board');
  console.log('errors', errs); need(!errs.length, 'no errors'); console.log(ok ? 'ok' : 'FAILED');
  await browser.close(); process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
