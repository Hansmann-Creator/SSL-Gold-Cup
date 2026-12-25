const { open, step } = require('./browser2.js');
(async () => {
  const { browser, page, errs } = await open({ width: 360, height: 760 });
  for (let i = 0; i < 300; i++) { if (await page.evaluate(() => window.__crok.G.phase) === 'aim') break; await step(page, 6); }
  await step(page, 200); await page.waitForTimeout(2600); await step(page, 2);
  await page.screenshot({ path: 'shots/n-home.png' });
  await page.evaluate(() => { const c = window.__crok; c.cs.sxT = 0; c.cs.elT = 1.3; c.cs.fwT = 0; }); await step(page, 240); await page.screenshot({ path: 'shots/n-top.png' });
  await page.evaluate(() => { const c = window.__crok; c.cs.sxT = 0.1; c.cs.elT = 0.3; c.cs.fwT = 0.1; c.cs.pxT = 0; c.cs.pzT = -17; }); await step(page, 240); await page.screenshot({ path: 'shots/n-far.png' });
  await page.evaluate(() => { const c = window.__crok; c.cs.sxT = -0.45; c.cs.elT = 0.3; c.cs.fwT = 0.5; c.cs.pxT = 0; c.cs.pzT = 0; document.getElementById('btnMenu').click(); }); await step(page, 100);
  await page.screenshot({ path: 'shots/n-menu.png' });
  console.log(errs.filter((e) => !/ERR_FAILED/.test(e)));
  await browser.close();
})();
