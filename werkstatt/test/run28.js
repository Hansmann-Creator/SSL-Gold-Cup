// Spielmodi im Browser: Auswahl und kleines i im Menü, Stand oben, Rundenende, Verlauf; auf zwei Handys gilt der Modus dessen, der einlädt.
// node test/run28.js [Ordner für Bilder] [lokal|zwei]; braucht test/serve.js auf 8766 (siehe README)
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const path = require('path'), fake = require('./fakeroom.js'), out = process.argv[2], teil = process.argv[3];
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let ok = true; const errs = [], need = (c, m, x = '') => { if (!c) ok = false; console.log(c ? 'ok  ' : 'FAIL', m, c ? '' : x); };
  const mk = async (ctx, raum) => { const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(() => { window.__CROK_TEST = true; window.__CROK_MENU = true; }); if (raum) await p.addInitScript(fake);
    await p.goto('http://localhost:8766/'); await p.waitForFunction(() => !!window.__crok && !!window.__zettel, null, { timeout: 60000 }); return p; };
  const step = (p, n) => p.evaluate((n) => { for (let i = 0; i < n; i++) window.__crok.tick(1 / 60); }, n);
  const bild = async (p, n) => { if (!out) return; await p.evaluate(() => { for (let i = 0; i < 3; i++) { window.__crok.tick(1 / 60); window.__crok.render(); } }); await p.screenshot({ path: path.join(out, n + '.jpg'), type: 'jpeg', quality: 80 }); };
  const text = (p, id) => p.evaluate((id) => document.getElementById(id).innerText.replace(/\s+/g, ' ').trim(), id);
  const M = (p) => p.evaluate(() => { const m = window.__crok.M(); return m && JSON.parse(JSON.stringify({ modus: m.modus, round: m.round, nr: m.nr, games: m.games, pts: m.pts, phase: m.phase, v: m.v })); });
  // eine Runde abkürzen: Steine im Loch setzen, dann auszählen
  const runde = async (p, a, b) => { await p.evaluate(([a, b]) => { const c = window.__crok, m = c.M(); if (c.G.aimDisc) { c.G.aimDisc.st = 9; c.world().discs.length = 0; c.G.aimDisc = null; } m.tw = [a, b]; m.left = [0, 0]; c.finishRound(); c.showRound(); }, [a, b]); await step(p, 20); };
  const los = async (p) => { await p.click('#roundGo'); await step(p, 60); if (await p.evaluate(() => document.getElementById('pass').classList.contains('open'))) { await p.click('#passGo'); await step(p, 40); } };

  if (teil !== 'zwei') {
    const p = await mk(await browser.newContext({ viewport: { width: 390, height: 844 } }));
    await step(p, 60); await bild(p, 'menue');
    const passt = () => p.evaluate(() => { const r = (i) => document.getElementById(i).getBoundingClientRect(), l = r('mHist'); return { unten: innerHeight - l.bottom, buehne: r('mBuehne').height, breit: [...document.querySelectorAll('#mModus button')].every((b) => b.scrollWidth <= b.clientWidth + 1) }; });
    for (const [w, h] of [[360, 640], [844, 390], [390, 844]]) { await p.setViewportSize({ width: w, height: h }); await step(p, 40); const r = await passt(); need(r.unten >= 0 && r.breit && r.buehne >= 150, 'Menü passt bei ' + w + 'x' + h, JSON.stringify(r)); if (w !== 390) await bild(p, 'menue-' + w); }
    await p.click('#mModus [data-m=match]'); need((await text(p, 'mModusKurz')).startsWith('Wer zuerst 2 Spiele'), 'Kurztext folgt der Wahl');
    await p.click('#mInfo'); await step(p, 5); need((await text(p, 'infoTitel')).includes('Match'), 'i im Menü erklärt die Wahl'); await bild(p, 'info'); await p.click('#infoZu');
    need(await p.evaluate(() => document.getElementById('menu').classList.contains('open')), 'zurück im Menü');
    await p.click('#mLocal'); await step(p, 90);
    need((await text(p, 'zPin')).includes('Spiele 0:0'), 'Stand oben zeigt das Match', await text(p, 'zPin')); await bild(p, 'spiel-match');
    await p.click('#zPin'); await step(p, 3); need((await text(p, 'infoTitel')).includes('Match'), 'i am Stand erklärt den laufenden Modus'); await p.click('#infoZu'); await step(p, 3);
    need(await p.evaluate(() => !document.querySelector('.ov.open') && window.__crok.G.phase === 'aim'), 'danach geht es am Brett weiter');
    for (let i = 0; i < 4; i++) { await runde(p, 2, 1); if (i < 3) await los(p); }
    let m = await M(p); need(m.phase === 'roundEnd' && String(m.games) === '1,0' && (await text(p, 'roundGo')) === 'Nächstes Spiel', '1. Spiel gewonnen', JSON.stringify(m)); await bild(p, 'ende-spiel1');
    await los(p); m = await M(p); need(m.round === 1 && m.nr === 5 && String(m.pts) === '0,0', '2. Spiel beginnt', JSON.stringify(m)); await bild(p, 'spiel-match2');
    for (const [a, b] of [[2, 1], [1, 2], [2, 1], [1, 2]]) { await runde(p, a, b); await los(p); }
    m = await M(p); need(m.round === 5 && (await text(p, 'zPin')).includes('extra'), 'Extrarunde bei Gleichstand', JSON.stringify(m)); await bild(p, 'spiel-extra');
    await runde(p, 3, 1); m = await M(p); need(m.phase === 'matchEnd' && String(m.games) === '2,0' && (await text(p, 'roundTitle')).includes('das Match'), 'Match zu Ende', JSON.stringify(m)); await bild(p, 'ende-match');
    await los(p); m = await M(p); need(m.modus === 'match' && m.nr === 1 && String(m.games) === '0,0', 'Revanche im selben Modus', JSON.stringify(m));
    await p.click('#btnMenu'); await p.click('#mModus [data-m=hundert]'); await step(p, 5); await bild(p, 'menue-laufend'); await p.setViewportSize({ width: 360, height: 640 }); await step(p, 20); { const r = await passt(); need(r.unten >= 0 && r.buehne >= 100, 'Menü passt auch mit „Weiterspielen“ bei 360x640', JSON.stringify(r)); await bild(p, 'menue-360-laufend'); } await p.setViewportSize({ width: 390, height: 844 }); await step(p, 5); need((await M(p)).modus === 'match', 'neue Wahl ändert die laufende Partie nicht');
    await p.click('#mLocal'); await step(p, 90); await runde(p, 4, 2); await bild(p, 'ende-hundert'); need((await text(p, 'roundWie')).includes('80 − 40 = 40'), 'Rechnung am Rundenende', await text(p, 'roundWie'));
    await los(p); await bild(p, 'spiel-hundert'); await runde(p, 3, 3); await los(p); await runde(p, 1, 2); await los(p); await runde(p, 5, 1); m = await M(p); need(m.phase === 'matchEnd' && String(m.pts) === '120,20', 'Bis 100 endet', JSON.stringify(m));
    await p.setViewportSize({ width: 360, height: 640 }); await los(p); await p.evaluate(() => { const m = window.__crok.M(); m.pts = [88, 97]; m.tw = [5, 6]; }); await step(p, 12); await bild(p, 'spiel-360');
    need(await p.evaluate(() => { const e = document.getElementById('zPin'); return e.scrollWidth <= e.clientWidth + 8 && [...e.children].every((k) => k.scrollWidth <= k.clientWidth + 1); }), 'Stand oben passt bei 360 Breite');
    await p.setViewportSize({ width: 390, height: 844 }); await p.click('#btnMenu'); await p.click('#mHist'); await step(p, 3);
    const h = await p.evaluate(() => window.__crok.hist().list.map((e) => [e.modus, String(e.pts), e.rounds.length])); need(JSON.stringify(h) === '[["hundert","120,20",4],["match","2,0",9]]', 'Verlauf kennt den Modus', JSON.stringify(h)); await bild(p, 'verlauf');
    await p.reload(); await p.waitForFunction(() => !!window.__crok); need(await p.evaluate(() => window.__crok.hist().list.length === 2 && window.__crok.settings.modus === 'hundert'), 'Verlauf und Wahl überstehen das Neuladen');
  }
  if (teil !== 'lokal') for (const lauf of [0, 1, 2]) {      // mehrfach, weil der Zufall bestimmt, welches Handy das Brett aufbaut
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }), A = await mk(ctx, true), wahl = ['hundert', 'match', 'match'][lauf];
    await A.click('#mModus [data-m=' + wahl + ']'); await A.click('#mOnline'); await step(A, 5);
    if (!lauf) { need((await text(A, 'lobbyModus')).includes('Bis 100'), 'Warteraum nennt den Modus'); await bild(A, 'warteraum'); }
    const B = await mk(ctx, true); await B.evaluate(() => { window.__crok.settings.modus = 'spiel'; });
    let a, b; const bis = async (f, n = 80) => { for (let i = 0; i < n; i++) { await step(A, 8); await step(B, 8); await new Promise((r) => setTimeout(r, 15)); a = await M(A); b = await M(B); if (a && b && f()) return true; } return false; };
    need(await bis(() => true) && a.modus === wahl && b.modus === wahl, 'Lauf ' + lauf + ': beide spielen „' + wahl + '“, Brett von ' + (await A.evaluate(() => window.__crok.seat()) ? 'Gast' : 'Gastgeber'), JSON.stringify([a, b]));
    // eine echte Runde: der Schütze entscheidet, der andere übernimmt
    if (lauf !== 1) { let n = 0; while (n++ < 40 && a.phase === 'play') { await bis(() => a.v === b.v, 60); const v = a.v;
      for (const p of [A, B]) await p.evaluate(() => { const c = window.__crok, d = c.G.aimDisc; if (c.M().turn !== c.seat() || !d || c.G.phase !== 'aim') return; const L = Math.hypot(d.x, d.z); c.launch(d, -d.x / L * 104, -d.z / L * 104, 0); });
      await bis(() => (a.v > v && b.v > v), 60); }
      await bis(() => a.phase === 'roundEnd' && b.phase === 'roundEnd'); need(JSON.stringify(a) === JSON.stringify(b) && a.phase === 'roundEnd', 'Runde zu Ende, gleicher Stand auf beiden', JSON.stringify([a, b]));
      await step(A, 90); await step(B, 90); await A.click('#roundGo'); need(await bis(() => a.v === b.v && a.nr === 2 && b.nr === 2), 'Runde 2 auf beiden', JSON.stringify([a, b])); 
      need(await A.evaluate(() => window.__fake.max()) < 4096, 'Zustand passt in die Verbindung'); 
      await B.reload(); await B.waitForFunction(() => !!window.__crok); await bis(() => b.nr === 2); need(b && b.modus === wahl && b.nr === 2, 'nach Neuladen derselbe Modus und Stand', JSON.stringify(b)); }
    await ctx.close();
  }
  need(!errs.length, 'keine Skriptfehler', errs.join()); console.log(ok ? 'ok' : 'FAILED'); await browser.close(); process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
