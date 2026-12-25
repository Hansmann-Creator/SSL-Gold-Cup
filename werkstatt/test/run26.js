// The bare table: one button takes every control off the screen, a faint one brings them back; flicking still works.
const { open, step, shot } = require('./browser2.js');
(async () => {
  const { browser, page, errs } = await open({ width: 360, height: 760 });
  let ok = true; const need = (c, m) => { if (!c) { ok = false; console.log('FAIL', m); } };
  for (let i = 0; i < 300; i++) { if (await page.evaluate(() => window.__crok.G.phase) === 'aim') break; await step(page, 6); }
  await step(page, 150);
  const seen = () => page.evaluate(() => ['top', 'sensPanel', 'score', 'count', 'tools', 'bareBack'].filter((id) => { const e = document.getElementById(id), r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }));
  const tools = await page.evaluate(() => { const t = document.getElementById('tools').getBoundingClientRect(), b = [...document.querySelectorAll('#tools .ib')].filter((x) => x.offsetParent).map((x) => x.id); return { b, bottom: t.bottom, h: t.height }; });
  console.log('buttons', tools.b.join(' '), 'tools height', tools.h);
  need(tools.b.join(' ') === 'btnMenu btnSens btnBare' && tools.h < 50, 'three buttons in one row, the bare-table button among them');
  await shot(page, 'bare-0');
  await page.click('#btnSens'); await step(page, 2);
  const panel = await page.evaluate(() => { const p = document.getElementById('sensPanel').getBoundingClientRect(), t = document.getElementById('tools').getBoundingClientRect(); return { top: p.top, toolsBottom: t.bottom, bottom: p.bottom, h: innerHeight }; });
  need(panel.top >= panel.toolsBottom && panel.bottom < panel.h, 'the settings panel opens below the buttons: ' + JSON.stringify(panel));
  await page.click('#btnBare'); await step(page, 3);
  let s = await seen(); console.log('bare:', s.join(' '));
  need(s.length === 1 && s[0] === 'bareBack', 'nothing but the one button is left');
  const eye = await page.evaluate(() => { const r = document.getElementById('bareBack').getBoundingClientRect(), cs = getComputedStyle(document.getElementById('bareBack')); return { right: innerWidth - r.right, top: r.top, w: r.width, op: +cs.opacity }; });
  need(eye.top < 20 && eye.right < 20 && eye.w >= 40 && eye.op >= 0.7, 'and it is plain to see, in the top right corner: ' + JSON.stringify(eye));
  await shot(page, 'bare-1');
  // flicking still works
  const before = await page.evaluate(() => window.__crok.G.shots);
  await page.evaluate(() => {
    const c = window.__crok, gl = document.getElementById('gl'), p = c.discPx();
    const ev = (type, x, y, t) => { const e = new PointerEvent(type, { pointerId: 5, isPrimary: true, clientX: x, clientY: y, bubbles: true, pointerType: 'touch' }); Object.defineProperty(e, 'timeStamp', { value: t }); gl.dispatchEvent(e); };
    const base = performance.now() + 5; ev('pointerdown', p.x, p.y + 60, base);
    for (let i = 1; i <= 6; i++) ev('pointermove', p.x, p.y + 60 - 50 * i, base + i * 1000 / 60);
    ev('pointerup', p.x, p.y - 240, base + 110); c.tick(1 / 60);
  });
  need(await page.evaluate(() => window.__crok.G.shots) === before + 1, 'a flick still shoots on the bare table');
  // a match: the menu and the round screens still come up, the score box stays away
  await page.evaluate(() => window.__crok.startLocal()); await step(page, 30);
  const pass = await page.evaluate(() => document.getElementById('pass').classList.contains('open')); 
  await page.evaluate(() => { const g = document.getElementById('passGo'); if (g && g.offsetParent) g.click(); }); await step(page, 60);
  s = await seen(); need(!s.includes('score') && !s.includes('turn') && s.includes('bareBack'), 'in a match the score box stays hidden too: ' + s.join(' '));
  await page.click('#bareBack'); await step(page, 3);
  s = await seen(); console.log('back:', s.join(' '));
  need(s.includes('top') && s.includes('score') && !s.includes('bareBack'), 'one tap brings everything back');
  // tapping beside a card closes it
  await page.click('#btnMenu'); await step(page, 2);
  need(await page.evaluate(() => document.getElementById('menu').classList.contains('open')), 'menu opens');
  await page.mouse.click(8, 8); await step(page, 2);
  need(await page.evaluate(() => !document.getElementById('menu').classList.contains('open') && !!window.__crok.M()), 'a tap beside the menu closes it and the match goes on');
  await page.click('#btnMenu'); await page.click('#mHelp'); await page.mouse.click(8, 8); await step(page, 2);
  need(await page.evaluate(() => document.getElementById('menu').classList.contains('open') && !document.getElementById('help').classList.contains('open')), 'a tap beside the help leads back to the menu');
  await page.click('#menu .card h1'); need(await page.evaluate(() => document.getElementById('menu').classList.contains('open')), 'a tap on the card itself does not close it');
  const bad = errs.filter((e) => !/ERR_FAILED/.test(e)); if (bad.length) { ok = false; console.log(bad); }
  console.log(ok ? 'run26 ok' : 'run26 FAILED');
  await browser.close();
})();
