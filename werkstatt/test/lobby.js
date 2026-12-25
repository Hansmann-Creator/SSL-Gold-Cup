const { chromium } = require('/opt/npm-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 360, height: 760 }, deviceScaleFactor: 2 })).newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.route('**/fonts.g*/**', (r) => r.abort());
  await page.goto('http://localhost:8767/'); await page.waitForTimeout(6000);
  const menu = await page.evaluate(() => ({ menuOpen: document.getElementById('menu').classList.contains('open'), sub: document.getElementById('mOnlineSub').textContent, link: !!window.CrokLink, qr: !!window.qrcode }));
  console.log('menu', JSON.stringify(menu));
  await page.screenshot({ path: 'shots/web-menu.png' });
  await page.click('#mOnline'); await page.waitForTimeout(2500);
  const lob = await page.evaluate(() => ({ open: document.getElementById('lobby').classList.contains('open'), boxHidden: document.getElementById('linkBox').hidden, svg: !!document.querySelector('#linkQr svg'), qrBox: (() => { const r = document.getElementById('linkQr').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), Math.round(r.top), Math.round(r.bottom)]; })(), url: document.getElementById('linkUrl').textContent, text: document.getElementById('lobbyText').textContent, stat: document.getElementById('linkStat').textContent, hash: location.hash, vh: innerHeight, cardBottom: Math.round(document.querySelector('#lobby .card').getBoundingClientRect().bottom) }));
  console.log('lobby', JSON.stringify(lob));
  await page.screenshot({ path: 'shots/web-lobby.png' });
  console.log('errors', errs);
  await browser.close();
})();
