// Soak test of the stand-alone page: a whole match over two relays that each lose a quarter of all messages.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errs = [];
  const mk = async (tag, url) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 780 } }), page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push(tag + ' pageerror: ' + e.message));
    await page.route('**/fonts.g*/**', (r) => r.abort());
    await page.addInitScript(() => { window.__CROK_TEST = true; window.__CROK_MENU = true; window.__CROK_BROKERS = ['ws://localhost:1886', 'ws://localhost:1887']; });
    await page.goto(url); await page.waitForFunction(() => !!window.__crok, null, { timeout: 30000 });
    return page;
  };
  let ok = true; const need = (c, m) => { if (!c) { ok = false; console.log('FAIL', m); } };
  const step = (p, n) => p.evaluate((n) => { for (let i = 0; i < n; i++) window.__crok.tick(1 / 60); }, n);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const info = (p) => p.evaluate(() => { const c = window.__crok, M = c.M(); return M ? { id: M.id, v: M.v, seat: c.seat(), turn: M.turn, round: M.round, left: M.left, pts: M.pts, phase: M.phase, g: c.G.phase, aim: !!c.G.aimDisc, st: JSON.stringify(c.packState().discs), opp: !!c.net.opp, dev: c.net.dev, ov: [...document.querySelectorAll('.ov.open')].map((e) => e.id).join() } : { none: true }; });
  const until = async (ps, pred, n = 400) => { for (let i = 0; i < n; i++) { for (const p of ps) await step(p, 6); await wait(30); if (await pred()) return true; } return false; };
  const A = await mk('A', 'http://localhost:8767/');
  await A.click('#mOnline'); await step(A, 5); await wait(500);
  const hash = await A.evaluate(() => location.hash);
  const B = await mk('B', 'http://localhost:8767/' + hash);
  need(await until([A, B], async () => { const a = await info(A), b = await info(B); return !a.none && !b.none && a.aim && b.aim; }), 'paired over lossy relays');
  let a = await info(A); const pages = a.seat === 0 ? [A, B] : [B, A];
  let shots = 0, late = 0, stuck = 0, resync = 0, t0 = Date.now(), slowest = 0;
  for (let guard = 0; guard < 400; guard++) {
    a = await info(pages[0]); let b = await info(pages[1]);
    if (a.phase === 'matchEnd' && b.phase === 'matchEnd') break;
    if (a.phase !== 'play' || b.phase !== 'play') {
      if (a.phase === b.phase && a.v === b.v && a.ov === 'round' && b.ov === 'round') await pages[shots % 2].click('#roundGo');
      await until(pages, async () => { const x = await info(pages[0]), y = await info(pages[1]); return x.phase === 'play' && y.phase === 'play' && x.v === y.v; }, 300); continue;
    }
    const ready = await until(pages, async () => { const x = await info(pages[0]), y = await info(pages[1]); return (x.phase !== 'play' && y.phase !== 'play') || (x.aim && y.aim && x.g === 'aim' && y.g === 'aim' && x.v === y.v); }, 500);
    a = await info(pages[0]); b = await info(pages[1]);
    if (a.phase !== 'play') continue;
    if (!ready) { stuck++; console.log('STUCK', JSON.stringify(a).slice(0, 200), JSON.stringify(b).slice(0, 200)); break; }
    if (a.st !== b.st) { console.log('MISMATCH before shot', shots, a.st, b.st); need(false, 'boards differ'); break; }
    const k = shots, ts = Date.now();
    await pages[a.turn].evaluate((k) => { const c = window.__crok, d = c.G.aimDisc, w = c.world(), opp = w.discs.filter((o) => o.st === 0 && o.owner !== d.owner && o !== d);
      let tx = 0, tz = 0, v = [100, 104, 96, 112][k % 4]; if (opp.length && k % 3) { const o = opp[k % opp.length]; tx = o.x; tz = o.z; v = [160, 220, 130][k % 3]; }
      const L = Math.hypot(tx - d.x, tz - d.z), j = ((k * 7919) % 11 - 5) * 0.005, ux = (tx - d.x) / L, uz = (tz - d.z) / L; c.launch(d, (ux * Math.cos(j) - uz * Math.sin(j)) * v, (ux * Math.sin(j) + uz * Math.cos(j)) * v, (k % 3 - 1) * 5); }, k);
    shots++;
    const done = await until(pages, async () => { const x = await info(pages[0]), y = await info(pages[1]); return x.v === y.v && x.v > a.v && x.g !== 'moving' && y.g !== 'moving'; }, 600);
    const took = Date.now() - ts; slowest = Math.max(slowest, took); if (took > 6000) late++;
    if (!done) { stuck++; const x = await info(pages[0]), y = await info(pages[1]); console.log('STUCK after shot', shots, JSON.stringify(x).slice(0, 220), JSON.stringify(y).slice(0, 220)); break; }
  }
  a = await info(pages[0]); const b = await info(pages[1]);
  console.log('shots', shots, 'stuck', stuck, 'shots that took over 6 s to settle on both', late, 'slowest (ms)', slowest, 'minutes', ((Date.now() - t0) / 60000).toFixed(1));
  console.log('end', a.phase, a.pts, b.pts, 'same board', a.st === b.st);
  need(shots === 64 && stuck === 0 && a.phase === 'matchEnd' && b.phase === 'matchEnd' && String(a.pts) === String(b.pts) && a.pts[0] + a.pts[1] === 8, 'the whole match gets through with every fourth message lost');
  console.log('errors', errs); need(!errs.length, 'no script errors'); console.log(ok ? 'ok' : 'FAILED');
  await browser.close(); process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
