const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path');
const THREE_FILE = path.resolve(__dirname, '../vendor/node_modules/three/build/three.module.min.js');
async function open(viewport) {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, hasTouch: false });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.route('**/cdn.jsdelivr.net/**', (r) => r.fulfill({ body: fs.readFileSync(THREE_FILE), contentType: 'text/javascript' }));
  await page.route('**/fonts.googleapis.com/**', (r) => r.abort());
  await page.route('**/fonts.gstatic.com/**', (r) => r.abort());
  await page.addInitScript(() => { window.__CROK_TEST = true; });
  await page.goto('http://localhost:8766/');
  await page.waitForFunction(() => !!window.__crok, null, { timeout: 30000 });
  return { browser, page, errs };
}
const step = (page, n, dt = 1 / 60) => page.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) window.__crok.tick(dt); window.__crok.render(); }, [n, dt]);
const shot = (page, name) => page.screenshot({ path: path.resolve(__dirname, '../shots/' + name + '.png') });
module.exports = { open, step, shot };
