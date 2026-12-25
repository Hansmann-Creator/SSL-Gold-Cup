// Replay of the last shot. Practising: one tap, the shot runs again on copies and ends where the real discs lie.
// Two phones: one asks, the other agrees within ten seconds, then it runs on both; without a yes nothing happens.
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
  let ok = true; const need = (c, m) => { if (!c) { ok = false; console.log('FAIL', m); } };
  const st = (p) => p.evaluate(() => { const c = window.__crok, r = c.replay(), b = document.getElementById('btnReplay'); return { g: c.G.phase, btn: !b.hidden, pressed: b.getAttribute('aria-pressed'), chip: !document.getElementById('rpChip').hidden, chipText: document.getElementById('rpChip').textContent, tag: !document.getElementById('rpTag').hidden, on: !!r, shots: c.G.shots,
    copies: r ? r.w.discs.map((d) => [d.owner, d.st, +d.x.toFixed(3), +d.z.toFixed(3)]).sort().join(';') : '', real: c.world().discs.filter((d) => d.st === 0 && d !== c.G.aimDisc).map((d) => [d.owner, +d.x.toFixed(3), +d.z.toFixed(3)]).sort().join(';') }; });
  const A = await mk(), B = await mk();
  // ---- practising
  await A.click('#mSolo'); await step(A, 40);
  let s = await st(A); need(!s.btn, 'no replay button before the first shot');
  // two shots, so that the second one has something to hit: both must stay inside (a valid practice shot stays on the board)
  await A.evaluate(() => { const c = window.__crok, d = c.G.aimDisc, L = Math.hypot(d.x, d.z); c.launch(d, -d.x / L * 62, -d.z / L * 62, 0); });
  for (let i = 0; i < 80; i++) { await step(A, 10); if ((await st(A)).g === 'aim') break; }
  await A.evaluate(() => { const c = window.__crok, d = c.G.aimDisc, L = Math.hypot(d.x, d.z); c.launch(d, -d.x / L * 85 + 3, -d.z / L * 85, 2); });
  for (let i = 0; i < 80; i++) { await step(A, 10); if ((await st(A)).g === 'aim') break; }
  await step(A, 5); s = await st(A); console.log('after two shots', s.real);
  need(s.btn && s.g === 'aim', 'after a shot the replay button is there');
  await A.click('#btnReplay'); await step(A, 2); s = await st(A);
  need(s.on && s.tag && !s.btn, 'one tap starts the replay; a tag says so');
  const hidden = await A.evaluate(() => { let vis = 0; window.__crok.scene && 0; return vis; });
  // no flick while it runs
  const shots0 = s.shots;
  await A.evaluate(() => { const c = window.__crok, gl = document.getElementById('gl'), p = c.toScreen(0, 0, 30); const ev = (t, x, y, ts) => { const e = new PointerEvent(t, { pointerId: 9, isPrimary: true, clientX: x, clientY: y, bubbles: true, pointerType: 'touch' }); Object.defineProperty(e, 'timeStamp', { value: ts }); gl.dispatchEvent(e); }; const b = performance.now(); ev('pointerdown', p.x, p.y + 60, b); for (let i = 1; i < 7; i++) ev('pointermove', p.x, p.y + 60 - 50 * i, b + i * 16); ev('pointerup', p.x, p.y - 240, b + 110); c.tick(1 / 60); });
  need((await st(A)).shots === shots0, 'no flick during a replay');
  let end = '', frames = 0;
  for (let i = 0; i < 200; i++) { await step(A, 10); frames += 10; const x = await st(A); if (x.on) end = x.copies; else break; }
  s = await st(A); console.log('replay took', (frames / 60).toFixed(1), 's; copies ended at', end);
  need(!s.on && !s.tag && s.btn, 'it ends by itself and can be asked for again');
  need(end === s.real.split(';').map((q) => { const v = q.split(','); return [v[0], 0, v[1], v[2]].join(','); }).join(';'), 'the replay ends exactly where the real discs lie');
  // ---- two phones
  await A.click('#btnMenu'); await A.click('#mSets button:nth-child(3)'); await B.click('#mSets button:nth-child(5)'); await A.click('#mOnline');                    // B has just opened the page: it sits down by itself
  const info = (p) => p.evaluate(() => { const c = window.__crok, M = c.M(); return M ? { v: M.v, seat: c.seat(), turn: M.turn, g: c.G.phase, aim: !!c.G.aimDisc } : null; });
  let a, b;
  for (let i = 0; i < 60; i++) { await step(A, 6); await step(B, 6); a = await info(A); b = await info(B); if (a && b && a.aim && b.aim) break; }
  need(a && b && a.aim && b.aim, 'the two phones are in a match');
  const pages = a.seat === 0 ? [A, B] : [B, A];
  need(!(await st(pages[0])).btn, 'nothing to replay before the first shot of the match');
  // the discs of a match are the same on both phones, whatever each had chosen for itself
  const look = (p) => p.evaluate(() => ({ set: window.__crok.M().set, p0: getComputedStyle(document.documentElement).getPropertyValue('--p0').trim(), emo: !document.getElementById('btnEmo').hidden }));
  const la = await look(A), lb = await look(B); console.log('sets', JSON.stringify([la, lb]));
  need(la.set === lb.set && la.p0 === lb.p0 && (la.set === 2 || la.set === 4), 'both phones show the same set of discs');
  need(la.emo && lb.emo, 'the button for faces is there on both');
  // the one who is not on turn taps the board: the other sees a fingertip there; the one on turn does not send taps
  const idle = pages[1 - a.turn], busy = pages[a.turn];
  const tapAt = (p) => p.evaluate(() => { const c = window.__crok, gl = document.getElementById('gl'), q = c.toScreen(8, 0, -6), ev = (t, ts) => { const e = new PointerEvent(t, { pointerId: 61, isPrimary: true, clientX: q.x, clientY: q.y, bubbles: true, pointerType: 'touch' }); Object.defineProperty(e, 'timeStamp', { value: ts }); gl.dispatchEvent(e); }; const b = performance.now(); ev('pointerdown', b); ev('pointerup', b + 80); return q; });
  const pings = (p) => p.evaluate(() => [...document.querySelectorAll('.ping')].map((e) => [e.className, Math.round(parseFloat(e.style.left)), Math.round(parseFloat(e.style.top))]));
  await idle.waitForTimeout(450);
  await tapAt(idle); for (let i = 0; i < 6; i++) { await step(idle, 4); await step(busy, 4); }
  const seen = await pings(busy), own = await pings(idle), where = await busy.evaluate(() => { const q = window.__crok.toScreen(8, 0, -6); return [Math.round(q.x), Math.round(q.y)]; });
  console.log('tap seen by the other', JSON.stringify(seen), 'expected at', where, 'own echo', JSON.stringify(own));
  need(seen.length === 1 && !/own/.test(seen[0][0]) && Math.abs(seen[0][1] - where[0]) < 3 && Math.abs(seen[0][2] - where[1]) < 3, 'the other phone shows the tap at the same spot of the board');
  need(own.length === 1 && /own/.test(own[0][0]), 'the one who tapped sees a small echo');
  await busy.waitForTimeout(1000);
  await tapAt(busy); for (let i = 0; i < 6; i++) { await step(idle, 4); await step(busy, 4); }
  need((await pings(idle)).length === 0, 'a tap of the player on turn is not sent');
  // a face
  await idle.click('#btnEmo'); await idle.click('#emoBar button:nth-child(3)'); for (let i = 0; i < 6; i++) { await step(idle, 4); await step(busy, 4); }
  const face = await busy.evaluate(() => { const e = document.getElementById('emoIn'), r = e.getBoundingClientRect(); return [e.textContent, e.classList.contains('go'), Math.round(r.bottom), innerHeight]; });
  const mine = await idle.evaluate(() => [document.getElementById('emoOut').textContent, document.getElementById('emoBar').hidden]);
  console.log('face', JSON.stringify(face), JSON.stringify(mine));
  need(face[0] === '😮' && face[1] && face[2] < face[3] * 0.3, 'the other phone shows the face, small and at the top');
  need(mine[0] === '😮' && mine[1], 'the sender sees it too and the row closes');
  const v0 = a.v;
  await pages[a.turn].evaluate(() => { const c = window.__crok, d = c.G.aimDisc, L = Math.hypot(d.x, d.z); c.launch(d, -d.x / L * 80, -d.z / L * 80, 0); });
  for (let i = 0; i < 80; i++) { await step(pages[0], 10); await step(pages[1], 10); const x = await info(pages[0]), y = await info(pages[1]); if (x.v === y.v && x.v > v0 && x.g === 'aim' && y.g === 'aim' && x.aim && y.aim) break; }
  const both = async (n) => { await step(pages[0], n); await step(pages[1], n); };
  await both(6);
  let p0 = await st(pages[0]), p1 = await st(pages[1]);
  need(p0.btn && p1.btn, 'both phones offer the replay of the shot');
  // asked, not answered: nothing happens, and after ten seconds the question is gone
  await pages[0].click('#btnReplay'); for (let i = 0; i < 6; i++) await both(6);
  p0 = await st(pages[0]); p1 = await st(pages[1]);
  need(!p0.on && p0.pressed === 'true' && p1.chip && /Wiederholung ansehen/.test(p1.chipText) && !p1.on, 'one asks, the other is asked: ' + JSON.stringify([p0.pressed, p1.chip, p1.chipText]));
  await pages[0].waitForTimeout(10300); await both(6);
  p0 = await st(pages[0]); p1 = await st(pages[1]);
  need(!p0.on && !p1.on && p0.pressed === 'false' && !p1.chip, 'no answer within ten seconds: no replay, the question is gone');
  // asked and agreed: it runs on both
  await pages[1].click('#btnReplay'); for (let i = 0; i < 6; i++) await both(6);
  p0 = await st(pages[0]); need(p0.chip, 'the other way round: the first phone is asked');
  await pages[0].click('#rpChip'); for (let i = 0; i < 6; i++) await both(4);
  p0 = await st(pages[0]); p1 = await st(pages[1]);
  need(p0.on && p1.on, 'after the yes it runs on both phones: ' + p0.on + ' ' + p1.on);
  let e0 = '', e1 = '';
  for (let i = 0; i < 200; i++) { await both(10); const x = await st(pages[0]), y = await st(pages[1]); if (x.on) e0 = x.copies; if (y.on) e1 = y.copies; if (!x.on && !y.on) break; }
  p0 = await st(pages[0]); p1 = await st(pages[1]);
  need(!p0.on && !p1.on && e0 === e1 && e0.length > 0, 'both saw the same replay to the end: ' + e0 + ' | ' + e1);
  // the match goes on
  a = await info(pages[0]); const v1 = a.v;
  await pages[a.turn].evaluate(() => { const c = window.__crok, d = c.G.aimDisc, L = Math.hypot(d.x, d.z); c.launch(d, -d.x / L * 80, -d.z / L * 80, 0); });
  for (let i = 0; i < 80; i++) { await both(10); const x = await info(pages[0]), y = await info(pages[1]); if (x.v === y.v && x.v > v1 && x.g === 'aim' && y.g === 'aim') break; }
  a = await info(pages[0]); b = await info(pages[1]); need(a.v === b.v && a.v > v1, 'and the match goes on afterwards');
  console.log('errors', errs); if (errs.length) ok = false;
  console.log(ok ? 'run27 ok' : 'run27 FAILED');
  await browser.close();
})();
