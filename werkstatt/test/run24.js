// The strength curve, and the list of past matches: a whole match on one phone lands in it, once, and survives a reload.
const { open, step, shot } = require('./browser2.js');
(async () => {
  const { browser, page, errs } = await open({ width: 360, height: 760 });
  let ok = true; const need = (c, m) => { if (!c) { ok = false; console.log('FAIL', m); } };
  for (let i = 0; i < 300; i++) { if (await page.evaluate(() => window.__crok.G.phase) === 'aim') break; await step(page, 6); }
  // ---- strength
  const tab = await page.evaluate(() => {
    const c = window.__crok, dec = c.C.DECEL, out = [];
    for (const px of [200, 320, 640, 1000, 1600, 2000, 2560, 3200, 4000, 5100, 6400, 8000, 12000]) { const f = c.strikeSpeed(px), v = f * 1.0244; out.push([px, +f.toFixed(1), +(v * v / (2 * dec)).toFixed(1)]); }
    return { out, dec };
  });
  console.log('px/s on glass -> blow cm/s -> run of the disc cm (deceleration ' + tab.dec.toFixed(0) + ')'); for (const r of tab.out) console.log('  ', r.join('\t'));
  const at = (px) => tab.out.find((r) => r[0] === px);
  need(tab.out.every((r, i, a) => i === 0 || r[1] > a[i - 1][1]), 'faster finger, harder blow, everywhere');
  need(Math.abs(at(2560)[1] - 80) < 0.5, 'medium is where it was: ' + at(2560)[1]);
  const step1 = at(3200)[2] / at(2560)[2], step2 = at(4000)[2] / at(3200)[2];
  console.log('a quarter faster than medium runs', step1.toFixed(2), 'times as far; a quarter faster again', step2.toFixed(2));
  need(step1 < 1.35 && step1 > 1.15 && step2 < 1.35, 'a quarter more speed gives about a quarter more distance (it was 1.56 times)');
  need(at(320)[2] < 3 && at(640)[2] > at(320)[2], 'a gentle stroke still only nudges: ' + at(320)[2] + ' cm');
  need(at(12000)[1] > 180, 'a very fast finger still shoots hard: ' + at(12000)[1]);
  // ---- past matches
  await page.evaluate(() => { try { localStorage.removeItem('crokinole.history.v1'); } catch (e) {} });
  const playMatch = async (totals) => {
    for (let r = 0; r < 4; r++) {
      await page.evaluate(([tw, r]) => {
        const c = window.__crok, M = c.M();
        M.tw = tw; M.left = [0, 0]; c.finishRound(); c.showRound(); c.showRound();            // shown twice on purpose: must be noted once
      }, [totals[r], r]);
      await step(page, 5);
      if (r < 3) { await page.evaluate(() => window.__crok.nextRound()); await step(page, 30); await page.evaluate(() => { const g = document.getElementById('passGo'); if (g && g.offsetParent) g.click(); }); await step(page, 30); }
    }
  };
  await page.evaluate(() => window.__crok.startLocal()); await step(page, 30);
  await playMatch([[2, 1], [0, 3], [1, 1], [4, 0]]);
  let h = await page.evaluate(() => JSON.parse(JSON.stringify(window.__crok.hist())));
  console.log('after one match', JSON.stringify(h.list));
  need(h.list.length === 1, 'one finished match, one entry');
  const e = h.list[0];
  need(e && e.mode === 'local' && e.me === -1 && e.pts[0] === 5 && e.pts[1] === 3, 'the result of the match: ' + (e && e.pts));
  need(e && JSON.stringify(e.rounds) === JSON.stringify([[40, 20, 2, 1], [0, 60, 0, 3], [20, 20, 1, 1], [80, 0, 4, 0]]), 'every round with its totals and its 20s');
  // rematch: a second entry, newest first
  await page.evaluate(() => window.__crok.nextRound()); await step(page, 30); await page.evaluate(() => { const g = document.getElementById('passGo'); if (g && g.offsetParent) g.click(); }); await step(page, 30);
  await playMatch([[0, 1], [0, 1], [0, 1], [1, 0]]);
  h = await page.evaluate(() => JSON.parse(JSON.stringify(window.__crok.hist())));
  need(h.list.length === 2 && h.list[0].pts[0] === 2 && h.list[0].pts[1] === 6 && h.list[1].pts[0] === 5, 'the rematch is its own entry, newest first');
  // the page in the menu
  await page.evaluate(() => { document.getElementById('roundMenu').click(); }); await step(page, 5);
  await page.click('#mHist'); await step(page, 5);
  const ui = await page.evaluate(() => ({ open: document.getElementById('hist').classList.contains('open'), sum: document.getElementById('histSum').textContent, n: document.querySelectorAll('.hEntry').length,
    first: document.querySelector('.hEntry .hTop b').textContent, who: document.querySelector('.hEntry .hWho').textContent, hole: !!document.querySelector('.hEntry .hWho .ic-hole'), rounds: [...document.querySelectorAll('.hEntry')[1].querySelectorAll('.hRounds b')].map((b) => b.textContent),
    fits: document.getElementById('histBack').getBoundingClientRect().bottom <= innerHeight }));
  console.log('page', JSON.stringify(ui));
  need(ui.open && ui.n === 2 && ui.first === 'Rot gewinnt 1 : 3' && / 1 : 3$/.test(ui.who) && ui.hole, 'the list shows result and 20s');
  need(ui.rounds.join(' ') === '40:20 0:60 20:20 80:0', 'and each round');
  need(/2 Partien an einem Handy/.test(ui.sum) && ui.fits, 'summary line; the page fits the screen');
  await shot(page, 'hist');
  // survives a reload
  await page.reload(); await page.waitForFunction(() => !!window.__crok);
  h = await page.evaluate(() => window.__crok.hist().list.length); need(h === 2, 'still there after a reload: ' + h);
  // an entry as the other phone would keep it, and broken data in the storage
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('crokinole.history.v1')); s.list.unshift({ t: Date.now(), mode: 'online', me: 1, pts: [2, 6], rounds: [[30, 45, 0, 1], null, [10, 50, 0, 2], [60, 20, 2, 0]] }, { t: 'x', mode: 'online' }, 7); localStorage.setItem('crokinole.history.v1', JSON.stringify(s)); });
  await page.reload(); await page.waitForFunction(() => !!window.__crok);
  await page.evaluate(() => window.__crok.showHist()); await step(page, 3);
  const ui2 = await page.evaluate(() => ({ n: document.querySelectorAll('.hEntry').length, first: document.querySelector('.hEntry .hTop b').textContent, cls: document.querySelector('.hEntry').className, sum: document.getElementById('histSum').textContent,
    rounds: [...document.querySelector('.hEntry').querySelectorAll('.hRounds b')].map((b) => b.textContent) }));
  console.log('page', JSON.stringify(ui2));
  need(ui2.n === 3 && ui2.first === 'Sieg 3 : 1' && /win/.test(ui2.cls) && ui2.rounds.join(' ') === '45:30 – 50:10 20:60', 'a match on two phones is told from the own side; a missed round shows a dash; rubbish is dropped');
  need(/1 Sieg · 0 Niederlagen · 0 unentschieden/.test(ui2.sum), 'tally: ' + ui2.sum);
  await shot(page, 'hist2');
  await page.click('#histClear'); let n = await page.evaluate(() => window.__crok.hist().list.length); need(n === 3, 'one tap on delete only asks');
  await page.click('#histClear'); n = await page.evaluate(() => window.__crok.hist().list.length); need(n === 0, 'the second tap clears the list');
  const bad = errs.filter((e) => !/ERR_FAILED/.test(e)); if (bad.length) { ok = false; console.log(bad); }
  console.log(ok ? 'run24 ok' : 'run24 FAILED');
  await browser.close();
})();
