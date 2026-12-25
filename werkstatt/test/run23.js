// Two fingers while aligning: moved together they shift the view (left/right, near/far) up to the edge of the board,
// moved apart they lean in as before; flicking mode ignores them; the score box sums up a round.
const { open, step, shot } = require('./browser2.js');
(async () => {
  const { browser, page, errs } = await open({ width: 360, height: 760 });
  let ok = true; const need = (c, m) => { if (!c) { ok = false; console.log('FAIL', m); } };
  for (let i = 0; i < 300; i++) { if (await page.evaluate(() => window.__crok.G.phase) === 'aim') break; await step(page, 6); }
  await step(page, 30);
  const two = (o) => page.evaluate((o) => {
    const gl = document.getElementById('gl'), c = window.__crok;
    const ev = (type, id, x, y, prim) => gl.dispatchEvent(new PointerEvent(type, { pointerId: id, isPrimary: prim, clientX: x, clientY: y, bubbles: true, pointerType: 'touch' }));
    const half = o.d0 / 2, cx = 180, cy = 380;
    ev('pointerdown', 21, cx - half, cy, true); ev('pointerdown', 22, cx + half, cy, false);
    for (let i = 1; i <= o.n; i++) {
      const k = i / o.n, h = (o.d0 + (o.d1 - o.d0) * k) / 2 + (i % 2 ? 1.5 : -1.5), x = cx + o.dx * k, y = cy + o.dy * k;     // the fingers wobble a little, as real ones do
      ev('pointermove', 21, x - h, y, true); ev('pointermove', 22, x + h, y, false);
      c.tick(1 / 60);
    }
    ev('pointerup', 21, 0, 0, true); ev('pointerup', 22, 0, 0, false);
    for (let i = 0; i < 40; i++) c.tick(1 / 60);
    c.render();
  }, o);
  const st = () => page.evaluate(() => { const c = window.__crok, h = c.toScreen(0, 0, 0); return { px: c.cs.px, pz: c.cs.pz, fw: c.cs.fwT, sx: c.cs.sxT, el: c.cs.elT, hx: h.x, hy: h.y, shots: c.G.shots, mode: c.G.mode }; });
  const s0 = await st();
  let s;
  // fingers kept together and moved right: the board follows the fingers, and nothing leans
  await two({ d0: 70, d1: 70, dx: 70, dy: 0, n: 20 }); s = await st();
  console.log('right ', JSON.stringify(s, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v));
  need(Math.abs(s.hx - s0.hx - 70) < 14, 'the middle of the board follows the fingers to the right: ' + (s.hx - s0.hx).toFixed(1) + ' px for 70');
  need(Math.abs(s.fw - s0.fw) < 1e-6, 'moving two fingers together does not lean');
  need(Math.abs(s.sx - s0.sx) < 1e-6 && Math.abs(s.el - s0.el) < 1e-6, 'and does not turn the head as one finger would');
  await shot(page, 'pan-right');
  const s1 = s;
  await two({ d0: 70, d1: 70, dx: -140, dy: 0, n: 30 }); s = await st();
  need(s.hx < s1.hx - 100, 'and back to the left: ' + (s.hx - s1.hx).toFixed(1));
  await page.evaluate(() => { const c = window.__crok; c.cs.pxT = 0; c.cs.pzT = 0; }); await step(page, 40);
  // up and down
  const s2 = await st();
  await two({ d0: 70, d1: 70, dx: 0, dy: 40, n: 20 }); s = await st();
  console.log('down  ', JSON.stringify(s, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v));
  need(s.hy > s2.hy + 20, 'fingers down: the board comes down the screen, the far side comes into view: ' + (s.hy - s2.hy).toFixed(1));
  await shot(page, 'pan-down');
  await two({ d0: 70, d1: 70, dx: 0, dy: -90, n: 30 }); const s3 = await st();
  need(s3.hy < s.hy - 30, 'fingers up: back towards the near edge: ' + (s3.hy - s.hy).toFixed(1));
  // the limit of the seat
  for (let i = 0; i < 6; i++) await two({ d0: 70, d1: 70, dx: 150, dy: 0, n: 20 });
  s = await st(); const far = await page.evaluate(() => { const c = window.__crok; return Math.hypot(c.cs.sxT * 3 * (1 - 0) + c.cs.pxT, c.cs.pzT); });
  console.log('limit ', s.px.toFixed(1), s.pz.toFixed(1));
  need(Math.hypot(s.px, s.pz) < 30 && Math.hypot(s.px, s.pz) > 12, 'the view stops near the edge of the board: ' + Math.hypot(s.px, s.pz).toFixed(1) + ' cm');
  await shot(page, 'pan-limit');
  // pinch still leans, double tap resets everything
  const f0 = (await st()).fw;
  await two({ d0: 60, d1: 200, dx: 0, dy: 0, n: 20 }); s = await st();
  need(s.fw > f0 + 0.3 || s.fw === 1, 'fingers apart still lean in: ' + f0.toFixed(2) + ' -> ' + s.fw.toFixed(2));
  // fingers together, past sitting back: the player stands up and looks down on the board; turned against each other: lean to the side
  await page.evaluate(() => { const c = window.__crok; c.cs.fwT = 0.5; c.cs.elT = 0.3; c.cs.pxT = 0; c.cs.pzT = 0; }); await step(page, 60);
  await two({ d0: 220, d1: 60, dx: 0, dy: 0, n: 20 }); await two({ d0: 220, d1: 60, dx: 0, dy: 0, n: 20 }); s = await st();
  need(s.fw === 0 && s.el > 0.6, 'pinching further in stands the player up for a view from above: lean ' + s.fw + ', height ' + s.el.toFixed(2));
  await two({ d0: 60, d1: 240, dx: 0, dy: 0, n: 20 }); await two({ d0: 60, d1: 240, dx: 0, dy: 0, n: 20 }); s = await st();
  need(Math.abs(s.el - 0.3) < 1e-6 && s.fw > 0.3, 'and spreading the fingers sits down again and leans in: ' + s.fw.toFixed(2));
  const sxA = s.sx;
  await page.evaluate(() => {
    const gl = document.getElementById('gl'), c = window.__crok, ev = (type, id, x, y, prim) => gl.dispatchEvent(new PointerEvent(type, { pointerId: id, isPrimary: prim, clientX: x, clientY: y, bubbles: true, pointerType: 'touch' }));
    const at = (a, k) => [180 + Math.cos(a) * 60 * k, 380 + Math.sin(a) * 60 * k];
    ev('pointerdown', 41, ...at(0, -1), true); ev('pointerdown', 42, ...at(0, 1), false);
    for (let i = 1; i <= 20; i++) { const a = i / 20 * 0.7; ev('pointermove', 41, ...at(a, -1), true); ev('pointermove', 42, ...at(a, 1), false); c.tick(1 / 60); }
    ev('pointerup', 41, 0, 0, true); ev('pointerup', 42, 0, 0, false); for (let i = 0; i < 30; i++) c.tick(1 / 60);
  });
  s = await st(); need(Math.abs(s.sx - sxA) > 0.3, 'turning two fingers against each other leans the player to the side: ' + sxA.toFixed(2) + ' -> ' + s.sx.toFixed(2));
  await page.evaluate(() => {
    const gl = document.getElementById('gl');
    const tap = (t) => { for (const type of ['pointerdown', 'pointerup']) { const e = new PointerEvent(type, { pointerId: 31, isPrimary: true, clientX: 40, clientY: 300, bubbles: true, pointerType: 'touch' }); Object.defineProperty(e, 'timeStamp', { value: t + (type === 'pointerup' ? 60 : 0) }); gl.dispatchEvent(e); } };
    const t = performance.now(); tap(t); tap(t + 200);
  });
  await step(page, 120); s = await st();
  need(Math.abs(s.px) < 0.05 && Math.abs(s.pz) < 0.05 && Math.abs(s.fw - 0.5) < 0.01, 'double tap sits back and looks at the middle again');
  need(Math.abs(s.hx - s0.hx) < 1 && Math.abs(s.hy - s0.hy) < 1, 'the same picture as at the start');
  await shot(page, 'pan-aimhint');
  // the score box
  await page.evaluate(() => window.__crok.startLocal()); await step(page, 30);
  await page.evaluate(() => { const g = document.getElementById('passGo'); if (g && g.offsetParent) g.click(); }); await step(page, 60);
  const read = (tw, pts, won, round, online) => page.evaluate(([tw, pts, won, round, online]) => {
    const c = window.__crok, w = c.world(), M = c.M();
    if (!w.discs.some((d) => d.owner === 1 && d.st === 0)) for (const [o, x, z] of [[1, 2, 12], [0, -9, 5], [1, -14, -9], [0, 11, -13], [1, 19, 3]]) c.addMesh(c.K.addDisc(w, o, x, z));
    M.tw = tw; M.left = [5, 6]; M.pts = pts; M.won = won; M.round = round; if (online) M.mode = 'online'; c.scoreHud(); M.mode = 'local'; document.querySelectorAll('.tot').forEach((b) => b.classList.remove('bump'));      // measure the row at rest, not in mid-bounce
    const q = (s) => document.querySelector(s), r = (el) => el.getBoundingClientRect(), box = r(q('#score')), b = c.K.boardScore(w), vis = (el) => getComputedStyle(el).visibility !== 'hidden';
    const rows = [0, 1].map((i) => { const row = q('#scRow' + i); return { name: row.querySelector('.nm').textContent, left: q('#scLeft' + i).textContent, safe: vis(row.querySelector('.safe')) ? row.querySelector('.safe b').textContent : '', tot: +row.querySelector('.tot').textContent,
      fits: r(row.querySelector('.tot')).right <= box.right - 6 && r(row.querySelector('.safe')).left >= r(row.querySelector('.lf')).right + 2 && r(row.querySelector('.tot')).left >= r(row.querySelector('.safe')).right, on: row.classList.contains('on'), ahead: row.classList.contains('ahead'), disc: !!row.querySelector('.lf .ic-disc'), hole: !!row.querySelector('.safe .ic-hole') }; });
    return { rows, board: b, lead: q('#scLead').textContent, round: q('#scRound').textContent, pips: [...document.querySelectorAll('#scPips .pip')].map((p) => p.className.replace('pip', '').trim() || '-'), pipText: q('#scPips').textContent,
      boxRight: box.right, toolsLeft: r(q('#tools')).left, h: Math.round(box.height), bottom: box.bottom, cueTop: parseFloat(getComputedStyle(q('#cue')).top), headFits: q('#scHead').scrollWidth <= q('#scHead').clientWidth };
  }, [tw, pts, won, round, !!online]);
  let box = await read([1, 0], [2, 0], [0], 2);
  console.log('score ', JSON.stringify(box));
  need(box.rows[0].tot === box.board[0] + 20 && box.rows[1].tot === box.board[1], 'the large number is hole and board together');
  need(box.rows[0].safe === '20' && box.rows[1].safe === '' && box.rows[0].hole, 'what is safe in the hole is shown with the hole sign, and only where there is something');
  need(box.rows[0].left === '5' && box.rows[1].left === '6' && box.rows[0].disc, 'discs still to play, with the disc sign');
  const d = box.rows[0].tot - box.rows[1].tot;
  need(d === 0 ? /Gleichstand/.test(box.lead) : box.lead === (d > 0 ? 'Blau' : 'Rot') + ' führt mit ' + Math.abs(d), 'one line says who leads by how much: ' + box.lead);
  need(box.round === 'Runde 2/4' && box.pips.join(' ') === 'w0 now - -', 'one point per round: won by blue, running, two to come: ' + box.pips.join(' '));
  need(box.rows.every((r) => r.fits) && box.headFits && box.boxRight <= box.toolsLeft && box.bottom < box.cueTop, 'everything fits, beside the buttons and above the turn cue');
  need(box.h <= 112, 'the box is compact: ' + box.h + ' px');
  box = await read([6, 5], [3, 1], [0, 2], 3, true);
  console.log('wide  ', JSON.stringify(box.rows), box.pips.join(' '), box.h);
  need(box.rows.every((r) => r.fits) && box.rows[0].safe === '120' && box.rows[1].name.length > 3, 'long names and three-digit numbers still fit');
  need(box.pips.join(' ') === 'w0 w2 now -', 'a drawn round shows both colours');
  box = await read([1, 0], [2, 0], [], 2);
  need(box.pips.length === 0 && box.pipText === '1 : 0', 'without the record of earlier rounds the count is shown as numbers: ' + box.pipText);
  await read([1, 0], [2, 0], [0], 2);
  await page.waitForTimeout(800); await shot(page, 'score-box');
  const bad = errs.filter((e) => !/ERR_FAILED/.test(e)); if (bad.length) { ok = false; console.log(bad); }
  console.log(ok ? 'run23 ok' : 'run23 FAILED');
  await browser.close();
})();
