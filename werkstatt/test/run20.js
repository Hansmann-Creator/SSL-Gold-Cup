// The stand-alone page: two phones find each other by the link alone and play over a message relay (a local one here).
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path'), { spawn } = require('child_process');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errs = [];
  const mk = async (tag, url) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 780 } });     // separate contexts: two different phones, nothing shared
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push(tag + ' pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load resource|WebSocket connection/.test(m.text())) errs.push(tag + ' console: ' + m.text()); });
    await page.route('**/fonts.g*/**', (r) => r.abort());
    await page.addInitScript(() => { window.__CROK_TEST = true; window.__CROK_MENU = true; window.__CROK_BROKERS = ['ws://localhost:1899', 'ws://localhost:1886']; });   // the first relay is dead on purpose
    await page.goto(url); await page.waitForFunction(() => !!window.__crok, null, { timeout: 30000 });
    return page;
  };
  let ok = true; const need = (c, m) => { if (!c) { ok = false; console.log('FAIL', m); } };
  const step = (p, n) => p.evaluate((n) => { for (let i = 0; i < n; i++) window.__crok.tick(1 / 60); }, n);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const info = (p) => p.evaluate(() => { const c = window.__crok, M = c.M(); return M ? { id: M.id, v: M.v, seat: c.seat(), turn: M.turn, left: M.left, phase: M.phase, g: c.G.phase, aim: !!c.G.aimDisc, st: JSON.stringify(c.packState().discs), opp: !!c.net.opp, dev: c.net.dev } : { none: true, lobby: document.getElementById('lobbyText').textContent, ov: [...document.querySelectorAll('.ov.open')].map((e) => e.id).join() }; });
  const settleBoth = async (ps, pred, n = 80) => { for (let i = 0; i < n; i++) { for (const p of ps) await step(p, 6); await wait(40); if (await pred()) return true; } return false; };
  const A = await mk('A', 'http://localhost:8767/');
  const three = await A.evaluate(() => performance.getEntriesByType('resource').map((r) => r.name).filter((n) => /three/.test(n))); console.log('three loaded from', three);
  need(three.length === 1 && /localhost:8767\/three\.module\.min\.js/.test(three[0]), 'the 3D library comes from the page\'s own folder');
  await A.click('#mOnline'); await step(A, 5); await wait(600); await step(A, 20);
  const lob = await A.evaluate(() => ({ hash: location.hash, text: document.getElementById('lobbyText').textContent, qr: !!document.querySelector('#linkQr svg'), url: document.getElementById('linkUrl').textContent, box: !document.getElementById('linkBox').hidden, relays: window.__crok.net.room.relays() }));
  console.log('host lobby', lob);
  need(/^#spiel-[a-z0-9]{6}$/.test(lob.hash) && lob.qr && lob.box && lob.url.endsWith(lob.hash) && /Warte/.test(lob.text), 'the host gets a room link and a QR code and waits');
  need(lob.relays[0] === false && lob.relays[1] === true, 'one dead relay does not matter');
  await A.screenshot({ path: path.resolve(__dirname, '../shots/x1-lobby.png') });
  // the invited phone only opens the link
  const B = await mk('B', 'http://localhost:8767/' + lob.hash);
  const paired = await settleBoth([A, B], async () => { const a = await info(A), b = await info(B); return !a.none && !b.none && a.aim && b.aim; });
  let a = await info(A), b = await info(B); console.log('paired', paired, a.none ? a : [a.seat, a.id], b.none ? b : [b.seat, b.id]);
  need(paired && a.id === b.id && a.seat !== b.seat, 'opening the link is enough: both are at the board');
  const pages = a.seat === 0 ? [A, B] : [B, A];
  let lag = [];
  for (let k = 0; k < 6; k++) {
    await settleBoth(pages, async () => { const x = await info(pages[0]), y = await info(pages[1]); return x.aim && y.aim && x.g === 'aim' && y.g === 'aim' && x.v === y.v; });
    a = await info(pages[0]); b = await info(pages[1]); need(a.st === b.st, 'boards agree before shot ' + k);
    const sh = pages[a.turn], wa = pages[1 - a.turn], t0 = Date.now();
    await sh.evaluate((k) => { const c = window.__crok, d = c.G.aimDisc, L = Math.hypot(d.x, d.z), v = [100, 150, 96, 210, 104, 180][k]; c.launch(d, -d.x / L * v, -d.z / L * v + (k % 2 ? 6 : -4), 0); }, k);
    for (let i = 0; i < 100; i++) { await step(wa, 1); if ((await info(wa)).g === 'moving') break; await wait(10); }
    lag.push(Date.now() - t0);
    await settleBoth(pages, async () => { const x = await info(pages[0]), y = await info(pages[1]); return x.v === y.v && x.v > a.v && x.g !== 'moving' && y.g !== 'moving'; }, 200);
  }
  a = await info(pages[0]); b = await info(pages[1]);
  console.log('after 6 shots', [a.v, b.v], 'same board', a.st === b.st, 'gap between the boards\' own runs', Math.max(a.dev, b.dev), 'ms until the watcher sees the shot', lag);
  need(a.v === 6 && b.v === 6 && a.st === b.st && Math.max(a.dev, b.dev) < 0.001, 'six shots played and watched, boards identical');
  // one phone reloads (same link): it gets its seat back
  const R = pages[1], before = await info(R);
  await R.reload(); await R.waitForFunction(() => !!window.__crok);
  await settleBoth(pages, async () => { const y = await info(R); return !y.none && y.opp && y.v >= before.v; });
  let after = await info(R); console.log('reload', [before.seat, before.v], '->', after.none ? after : [after.seat, after.v, after.opp]);
  need(!after.none && after.id === before.id && after.seat === before.seat && after.st === (await info(pages[0])).st, 'a reloaded phone is back in the match');
  // the relay goes away for a moment and comes back
  process.kill(+require('fs').readFileSync('/tmp/broker.pid', 'utf8'));
  await wait(1500); for (const p of pages) await step(p, 30);
  const down = await pages[0].evaluate(() => window.__crok.net.room.connected());
  const br = spawn('node', [path.resolve(__dirname, 'broker.js'), '1886'], { detached: true, stdio: 'ignore' }); br.unref(); require('fs').writeFileSync('/tmp/broker.pid', String(br.pid));
  const back = await settleBoth(pages, async () => { const x = await info(pages[0]), y = await info(pages[1]); return x.opp && y.opp; }, 250);
  console.log('relay down ->', down, ', back ->', back);
  need(down === false && back, 'after a relay outage both phones find each other again');
  await settleBoth(pages, async () => { const x = await info(pages[0]), y = await info(pages[1]); return x.aim && y.aim && x.v === y.v; });
  a = await info(pages[0]);
  await pages[a.turn].evaluate(() => { const c = window.__crok, d = c.G.aimDisc, L = Math.hypot(d.x, d.z); c.launch(d, -d.x / L * 120, -d.z / L * 120, 0); });
  const cont = await settleBoth(pages, async () => { const x = await info(pages[0]), y = await info(pages[1]); return x.v === y.v && x.v > a.v && x.g !== 'moving' && y.g !== 'moving'; }, 200);
  need(cont && (await info(pages[0])).st === (await info(pages[1])).st, 'and the match goes on');
  console.log('errors', errs); need(errs.length === 0, 'no script errors');
  console.log(ok ? 'ok' : 'FAILED'); await browser.close(); process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
