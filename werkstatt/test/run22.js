// Tutorial and help page.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path');
const THREE_FILE = path.resolve(__dirname, '../vendor/node_modules/three/build/three.module.min.js');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 360, height: 635 }, deviceScaleFactor: 2 }), page = await ctx.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await page.route('**/cdn.jsdelivr.net/**', (r) => r.fulfill({ body: fs.readFileSync(THREE_FILE), contentType: 'text/javascript' })); await page.route('**/fonts.g*/**', (r) => r.abort());
  await page.addInitScript(() => { window.__CROK_TEST = true; window.__CROK_MENU = true; });
  await page.goto('http://localhost:8766/'); await page.waitForFunction(() => !!window.__crok);
  let ok = true; const need = (c, m) => { if (!c) { ok = false; console.log('FAIL', m); } };
  const step = (n) => page.evaluate((n) => { for (let i = 0; i < n; i++) window.__crok.tick(1 / 60); window.__crok.render(); }, n);
  const pic = (n) => page.screenshot({ path: path.resolve(__dirname, '../shots/' + n + '.png') });
  const ov = () => page.evaluate(() => [...document.querySelectorAll('.ov.open')].map((e) => e.id).join());
  const tut = () => page.evaluate(() => { const c = window.__crok, T = c.T(); return { step: T ? T.step : null, head: document.getElementById('tutStep').textContent, text: document.getElementById('tutText').textContent, shown: !document.getElementById('tut').hidden, g: c.G.phase, mode: c.G.mode, red: c.world().discs.filter((d) => d.owner === 1 && d.st === 0).length }; });
  const until = async (ph) => { for (let i = 0; i < 300; i++) { if ((await tut()).g === ph) return; await step(6); } };
  const settle = async () => { await until('moving'); await until('aim'); await step(4); };
  await step(3); await pic('y0-menu');
  // help page
  await page.click('#mHelp'); need(await ov() === 'help', 'help opens');
  const help = await page.evaluate(() => { const h = document.getElementById('helpText'); return { heads: [...h.querySelectorAll('h3')].map((e) => e.textContent), scroll: h.scrollHeight > h.clientHeight, probe: document.getElementById('helpProbe').hidden, fits: document.getElementById('helpBack').getBoundingClientRect().bottom <= innerHeight }; });
  console.log('help', help); need(help.heads.length >= 6 && help.probe && help.fits, 'help has its sections, scrolls, and the back button is on screen');
  await pic('y1-help'); await page.click('#helpBack'); need(await ov() === 'menu', 'back to the menu');
  // tutorial
  await page.click('#mTut'); await until('aim'); await step(5);
  let t = await tut(); console.log('1', t.head); need(t.shown && t.step === 0 && /1 von 4/.test(t.head), 'tutorial starts with the flick');
  await pic('y2-tut1');
  const lay = await page.evaluate(() => { const a = document.getElementById('tut').getBoundingClientRect(), p = window.__crok.discPx(), h = window.__crok.toScreen(0, 0, 0); return { tutBottom: a.bottom, hole: h.y, disc: p.y }; });
  need(lay.tutBottom < lay.hole - 10, 'the tutorial card does not cover the middle of the board: ' + JSON.stringify(lay));
  // 1: a real stroke
  await page.evaluate(() => { const c = window.__crok, gl = document.getElementById('gl'), p = c.discPx(); const ev = (type, x, y, t) => { const e = new PointerEvent(type, { pointerId: 5, isPrimary: true, clientX: x, clientY: y, bubbles: true, pointerType: 'touch' }); Object.defineProperty(e, 'timeStamp', { value: t }); gl.dispatchEvent(e); }; const b = performance.now(); ev('pointerdown', p.x, p.y + 60, b); for (let i = 1; i <= 5; i++) ev('pointermove', p.x, p.y + 60 - i * 40, b + i * 16.7); ev('pointerup', p.x, p.y - 140, b + 95); c.tick(1 / 60); });
  await settle(); t = await tut(); console.log('2', t.head); need(t.step === 1, 'after one flick comes dosing');
  // 2: a miss first (too short), then into the 15 / 20
  await page.evaluate(() => { const c = window.__crok, d = c.G.aimDisc, L = Math.hypot(d.x, d.z); c.launch(d, -d.x / L * 40, -d.z / L * 40, 0); });
  await settle(); t = await tut(); need(t.step === 1 && /Fast/.test(t.text), 'a miss gives a hint and another try: ' + t.text);
  await page.evaluate(() => { const c = window.__crok, d = c.G.aimDisc, L = Math.hypot(d.x, d.z); c.launch(d, -d.x / L * 100, -d.z / L * 100, 0); });
  await settle(); t = await tut(); console.log('3', t.head); need(t.step === 2, 'a disc in the middle completes dosing');
  // 3: slide the disc with a finger on it
  const p1 = await page.evaluate(() => window.__crok.discPx());
  await page.mouse.move(p1.x, p1.y); await page.mouse.down(); for (let i = 1; i <= 6; i++) await page.mouse.move(p1.x - i * 9, p1.y); await page.mouse.up(); await step(6);
  t = await tut(); console.log('4', t.head, 'red discs', t.red); need(t.step === 3 && t.red === 1 && t.mode === 'flick', 'then a red disc is put on the board');
  await pic('y3-tut4');
  // 4: miss it once, then hit it
  await page.evaluate(() => { const c = window.__crok, d = c.G.aimDisc; c.launch(d, 60, -30, 0); });
  await settle(); t = await tut(); need(t.step === 3 && t.red === 1 && /Nicht getroffen/.test(t.text), 'missing the red disc: try again, the red disc is back');
  await page.evaluate(() => { const c = window.__crok, d = c.G.aimDisc, o = c.world().discs.find((x) => x.owner === 1 && x.st === 0), L = Math.hypot(o.x - d.x, o.z - d.z); c.launch(d, (o.x - d.x) / L * 150, (o.z - d.z) / L * 150, 0); });
  await until('moving'); await until('aim'); await step(5);
  const end = await page.evaluate(() => ({ T: window.__crok.T(), tut: document.getElementById('tut').hidden, kraft: document.getElementById('app').classList.contains('tutor'), banner: document.getElementById('banner').textContent, toast: document.getElementById('toast').textContent }));
  console.log('end', end); need(end.T === null && end.tut && !end.kraft && /Geschafft/.test(end.banner) && /Hilfe/.test(end.toast), 'hitting it ends the tutorial; practice goes on');
  // leaving in the middle
  await page.click('#btnMenu'); await page.click('#mTut'); await until('aim'); await page.click('#tutSkip');
  need(await page.evaluate(() => window.__crok.T() === null && document.getElementById('tut').hidden), 'the tutorial can be ended at any time');
  console.log('errors', errs); need(!errs.length, 'no errors'); console.log(ok ? 'ok' : 'FAILED');
  await browser.close(); process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
