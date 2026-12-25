const { chromium } = require('/opt/npm-tools/node_modules/playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 360, height: 760 } })).newPage();
  page.on('pageerror', (e) => console.log('pageerror:', e.message, (e.stack || '').split('\n').slice(0, 4).join(' | ')));
  await page.route('**/cdn.jsdelivr.net/**', (r) => r.fulfill({ body: fs.readFileSync(path.resolve(__dirname, '../vendor/node_modules/three/build/three.module.min.js')), contentType: 'text/javascript' }));
  await page.route('**/fonts.g*/**', (r) => r.abort());
  await page.addInitScript(() => { window.__CROK_TEST = true; });
  await page.goto('http://localhost:' + (process.argv[2] || 8766) + '/'); await page.waitForTimeout(4000); await browser.close();
})();
