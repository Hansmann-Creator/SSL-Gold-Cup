// Finds the head position (side lean, tilt, forward lean) that reproduces the view in the user's screenshot.
const { open, step } = require('./browser2.js');
const OBS = { hole: [550, 1073], pegs: [[512, 1150], [683, 1135], [757, 1085], [705, 1035], [585, 1003], [452, 1020], [362, 1055], [375, 1105]], disc: [782, 1398],
  ring10: [[560, 1265], [540, 965], [138, 1110], [970, 1118]], surf: [[540, 1472], [540, 928]] };
(async () => {
  for (const [W, H, dpr] of [[360, 635, 3], [384, 677, 2.8125], [412, 727, 2.625]]) {
    const { browser, page } = await open({ width: W, height: H });
    for (let i = 0; i < 60; i++) { if (await page.evaluate(() => window.__crok.G.phase) === 'aim') break; await step(page, 6); }
    const res = await page.evaluate(({ OBS, dpr }) => {
      const c = window.__crok, C = c.C, cs = c.cs, cv = (p) => [p[0] / dpr, (p[1] - 265) / dpr];
      const hole = cv(OBS.hole), pegs = OBS.pegs.map(cv), disc = cv(OBS.disc), r10 = OBS.ring10.map(cv), surf = OBS.surf.map(cv);
      const P = c.K.PEGS;
      const err = (sx, el, fw) => {
        cs.sx = sx; cs.el = el; cs.fw = fw; cs.fx = 0; cs.fz = 0; c.placeCamera();
        let e = 0; const h = c.toScreen(0, 0, 0); e += 2 * ((h.x - hole[0]) ** 2 + (h.y - hole[1]) ** 2);
        const pr = P.map((p) => c.toScreen(p.x, 0, p.z));
        for (const o of pegs) { let m = 1e9; for (const q of pr) m = Math.min(m, (q.x - o[0]) ** 2 + (q.y - o[1]) ** 2); e += m; }
        for (const q of pr) { let m = 1e9; for (const o of pegs) m = Math.min(m, (q.x - o[0]) ** 2 + (q.y - o[1]) ** 2); e += m; }
        const rad = (p, y, R, w) => { const b = c.toBoard(p[0], p[1], y); e += b ? w * (5 * (Math.hypot(b.x, b.z) - R)) ** 2 : 1e5; };
        rad(disc, C.H_DISC, C.R_LINE, 1); for (const p of r10) rad(p, 0, C.R_10, 1); for (const p of surf) rad(p, 0, C.R_SURF, 0.5);
        return e;
      };
      let best = [1e18];
      for (let sx = -1; sx <= 0.3; sx += 0.04) for (let el = 0.3; el <= 1.1; el += 0.02) for (let fw = 0; fw <= 1; fw += 0.02) { const e = err(sx, el, fw); if (e < best[0]) best = [e, sx, el, fw]; }
      let [e0, sx, el, fw] = best;
      for (let it = 0, d = 0.02; it < 60; it++, d *= 0.85) for (const [a, b, g] of [[d, 0, 0], [-d, 0, 0], [0, d, 0], [0, -d, 0], [0, 0, d], [0, 0, -d]]) { const e = err(sx + a, Math.max(0.3, el + b), Math.min(1, Math.max(0, fw + g))); if (e < e0) { e0 = e; sx += a; el = Math.max(0.3, el + b); fw = Math.min(1, Math.max(0, fw + g)); } }
      err(sx, el, fw);
      const h = c.toScreen(0, 0, 0);
      return { rms: Math.sqrt(e0 / 24), sx, el, fw, hole: [h.x * dpr, h.y * dpr + 265].map(Math.round) };
    }, { OBS, dpr });
    console.log(W + 'x' + H, 'dpr', dpr, JSON.stringify(res, (k, v) => typeof v === 'number' ? +v.toFixed(3) : v));
    await browser.close();
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
