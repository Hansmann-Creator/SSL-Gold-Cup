require('../../physics.js');
const K = globalThis.CrokCore, C = K.C;
const assert = require('assert');
const run = (w, maxT = 20) => { let t = 0; while (t < maxT) { K.advance(w, 1 / 60); t += 1 / 60; if (K.atRest(w) && !w.discs.some((d) => d.w !== 0 && d.st === 0)) break; } return t; };
const shot = (w, x, z, vx, vz, owner = 0) => { const d = K.addDisc(w, owner, x, z); d.vx = vx; d.vz = vz; K.beginShot(w, d); return d; };
console.log('constants: decel', C.DECEL.toFixed(1), 'R_CAP', C.R_CAP.toFixed(3), 'R_FREE', C.R_FREE.toFixed(3), 'V_CAP', C.V_CAP.toFixed(0));
// 1 stopping distance = v^2 / (2 mu g)
{ const w = K.makeWorld(); const d = shot(w, 17, 20, 0, -80); const t = run(w); const exp = 6400 / (2 * C.DECEL); console.log('1 stop distance', (20 - d.z).toFixed(2), 'expected', exp.toFixed(2), 'time', t.toFixed(2), 'expected', (80 / C.DECEL).toFixed(2)); assert(Math.abs(20 - d.z - exp) < 0.8); }
// 2 head-on, equal masses, e = 0.75: shooter keeps (1-e)/2, target gets (1+e)/2; momentum conserved
{ const w = K.makeWorld(); const b = K.addDisc(w, 1, 17, 10); const a = shot(w, 17, 20, 0, -200); let seen = null; for (let i = 0; i < 40 && !seen; i++) { K.advance(w, 1 / 240); if (Math.abs(b.vz) > 1) seen = { a: a.vz, b: b.vz }; }
  console.log('2 head-on  shooter', seen.a.toFixed(1), 'target', seen.b.toFixed(1), ' momentum', (seen.a + seen.b).toFixed(1), 'of', '~-180 (speed at impact)'); assert(Math.abs(seen.a / seen.b - 0.1 / 0.9) < 0.05); }
// 3 oblique hit: target leaves along the line of centres
{ const w = K.makeWorld(); const b = K.addDisc(w, 1, 18.6, 10); const a = shot(w, 17, 20, 0, -200); let seen = null; for (let i = 0; i < 60 && !seen; i++) { K.advance(w, 1 / 240); if (Math.hypot(b.vx, b.vz) > 1) seen = { ax: a.vx, az: a.vz, bx: b.vx, bz: b.vz, w: a.w, wb: b.w }; }
  const angB = Math.atan2(seen.bx, -seen.bz) * 180 / Math.PI, angA = Math.atan2(seen.ax, -seen.az) * 180 / Math.PI; console.log('3 oblique  target angle', angB.toFixed(1), 'shooter angle', angA.toFixed(1), 'split', (angB - angA).toFixed(1), 'spin picked up', seen.w.toFixed(1), seen.wb.toFixed(1)); }
// 4 chain: disc hits two touching discs in a row
{ const w = K.makeWorld(); const b = K.addDisc(w, 1, 17, 10), c = K.addDisc(w, 1, 17, 10 - 3.2); const a = shot(w, 17, 20, 0, -200); for (let i = 0; i < 30; i++) K.advance(w, 1 / 240); console.log('4 chain    a', a.vz.toFixed(0), 'b', b.vz.toFixed(0), 'c', c.vz.toFixed(0)); assert(Math.abs(c.vz) > Math.abs(b.vz)); }
// 5 a spinning disc slides further; spin and slide end together
{ const w1 = K.makeWorld(); const d1 = shot(w1, 17, 20, 0, -100); run(w1); const w2 = K.makeWorld(); const d2 = shot(w2, 17, 20, 0, -100); d2.w = 80; let tStopV = 0, tStopW = 0, t = 0; while (t < 5) { K.advance(w2, 1 / 240); t += 1 / 240; if (!tStopV && d2.vz === 0) tStopV = t; if (!tStopW && d2.w === 0) tStopW = t; if (tStopV && tStopW) break; }
  console.log('5 spin     no spin', (20 - d1.z).toFixed(1), 'cm, with spin', (20 - d2.z).toFixed(1), 'cm; slide ends', tStopV.toFixed(2), 's, spin ends', tStopW.toFixed(2), 's'); }
// 6 the 20: from the line, which speeds drop in, and how exactly must one aim? And at the hole itself: how fast may a
// disc be, by how far its path misses the middle?
{ const from = (v, deg) => { const a = deg * Math.PI / 180, w = K.makeWorld(); const d = shot(w, 0, C.R_LINE, -Math.sin(a) * v, -Math.cos(a) * v); run(w); return d.st === K.HOLE; };
  let lo = null, hi = null; for (let v = 60; v <= 230; v += 1) if (from(v, 0)) { if (lo === null) lo = v; hi = v; }
  const win = (v) => { const ok = []; for (let deg = -4; deg <= 4; deg += 0.05) if (from(v, deg)) ok.push(deg); return ok.length ? (ok[ok.length - 1] - ok[0]).toFixed(2) : '0'; };
  console.log('6 hole     from the line straight at it: drops between', lo, 'and', hi, 'cm/s; aiming window in degrees at', lo + 2, ':', win(lo + 2), ' at', Math.round((lo + hi) / 2), ':', win(Math.round((lo + hi) / 2)), ' at', hi - 2, ':', win(hi - 2));
  assert(lo && hi > lo + 8 && hi < lo + 40);
  // at the hole: a disc crossing at speed v, its path b beside the middle (in the full simulation, friction included)
  const at = (v, b) => { const w = K.makeWorld(); const d = shot(w, b, 1.2, 0, -v); run(w); return d.st === K.HOLE; };
  const top = (b) => { let m = 0; for (let v = 4; v <= 200; v += 1) if (at(v, b)) m = v; return m; };
  const row = [0, 0.2, 0.4, 0.6, 0.75, 0.85].map((b) => [b * 10, top(b)]);
  console.log('           fastest disc that still drops, by miss distance in mm:', row.map((r) => r[0] + ': ' + r[1]).join('   '), ' (model without friction, through the middle:', C.V_CAP.toFixed(0) + ')');
  assert(row[0][1] > 45 && row[0][1] < 85, 'through the middle a disc of walking pace drops, a hard one does not');
  assert(row.every((r, i) => i === 0 || r[1] <= row[i - 1][1] + 1), 'the further beside the middle, the slower it has to be');
  assert(!at(120, 0) && !at(90, 0.5), 'a fast disc skips the hole');
  assert(at(15, 0.75) && at(16, 0.85), 'a slow one that comes to rest there tips in, even near the edge of the window');
  assert(!at(30, 1.0) && !at(5, 0.95), 'a disc whose centre of mass stays carried never drops');
  // skipping costs some speed and can be heard
  { const w = K.makeWorld(); const d = shot(w, 0, 1.2, 0, -110); for (let i = 0; i < 40; i++) K.advance(w, 1 / 240); assert(d.st === K.BOARD && d.z < -1 && w.ev.some((e) => e.k === 'rim'), 'skipped across, with a knock on the far rim'); }
  // a disc that comes to rest with its middle over the hole falls in, whichever way it came
  { const w = K.makeWorld(); const d = K.addDisc(w, 0, 0.6, 0); K.beginShot(w, d); d.vx = 2; d.vz = 0; run(w); assert(d.st === K.HOLE, 'resting over the hole means falling in'); } }
// 7 hardest human flick straight into a post and into a disc: nothing tunnels
{ const w = K.makeWorld(); const p = K.PEGS[0]; const d = shot(w, p.x, p.z + 18, 0, -290); for (let i = 0; i < 60; i++) K.advance(w, 1 / 60); console.log('7 post     ends at z', d.z.toFixed(1), '(post at', p.z.toFixed(1) + ') state', d.st); assert(d.z > p.z || d.st !== 0);
  const w2 = K.makeWorld(); const b = K.addDisc(w2, 1, 17, 0); const a = shot(w2, 17, 25, 0, -290); for (let i = 0; i < 30; i++) K.advance(w2, 1 / 60); assert(Math.abs(b.z) > 1 || b.st !== 0); console.log('  disc     target moved to z', b.z.toFixed(1), 'state', b.st); }
// 8 off the board into the ditch, stays there
{ const w = K.makeWorld(); const d = shot(w, 0, 20, 150, 60); run(w); const r = Math.hypot(d.x, d.z); console.log('8 ditch    state', d.st, 'r', r.toFixed(1), '(ditch is', (C.R_SURF + C.R_DISC).toFixed(1), '..', (C.R_DITCH - C.R_DISC).toFixed(1) + ')'); assert(d.st === K.DITCH && r > C.R_SURF + 1 && r < C.R_DITCH - 1.4); }
// 9 break into a cluster: energy never grows, nothing NaN
{ const w = K.makeWorld(); for (let i = 0; i < 7; i++) K.addDisc(w, 1, (i % 3 - 1) * 3.3 + 0.2 * i, -4 + Math.floor(i / 3) * 3.3 + 14); const a = shot(w, 0.4, C.R_LINE, 0, -280); let e = Infinity, bad = 0, t0 = Date.now(); for (let i = 0; i < 2400; i++) { K.advance(w, 1 / 480); let en = 0; for (const d of w.discs) { if (!isFinite(d.x + d.z + d.vx + d.vz)) throw new Error('NaN'); if (d.st === 0) en += d.vx * d.vx + d.vz * d.vz + 0.5 * 1.6 * 1.6 * d.w * d.w; } if (en > e * 1.002 + 1) bad++; e = en; }
  console.log('9 cluster  energy increases:', bad, ' 5 s of play simulated in', Date.now() - t0, 'ms'); assert(bad === 0); }
console.log('ok');
// 10 rules: valid and invalid shots
{ // open board, shot stops inside the 15 ring -> valid, nothing removed
  let w = K.makeWorld(); let d = shot(w, 0, C.R_LINE, 0, -Math.sqrt(2 * C.DECEL * (C.R_LINE - 6))); run(w); let r = K.resolve(w);
  assert(r.valid && !r.foul.length && !r.line.length, 'open board, in the 15: valid'); 
  // open board, shot stops short in the 5 zone -> invalid, shooter removed
  w = K.makeWorld(); d = shot(w, 0, C.R_LINE, 0, -40); run(w); r = K.resolve(w); assert(!r.valid && r.reason === 'no15' && r.foul[0] === d, 'open board, short: invalid');
  // opponent on board, missed -> invalid even if it lands in the 20
  w = K.makeWorld(); K.addDisc(w, 1, 20, -5); d = shot(w, 0, C.R_LINE, 0, -90); run(w); r = K.resolve(w); assert(d.st === 1 && !r.valid && r.reason === 'nohit' && r.foul[0] === d && !r.scored.length, 'missed opponent: the 20 does not count');
  // opponent on board, hit -> valid
  w = K.makeWorld(); const o = K.addDisc(w, 1, 0, 12); d = shot(w, 0, C.R_LINE, 0, -150); run(w); r = K.resolve(w); assert(r.valid, 'hit opponent: valid');
  // hit via own disc -> valid
  w = K.makeWorld(); K.addDisc(w, 0, 0, 20); K.addDisc(w, 1, 0, 20 - 3.3); d = shot(w, 0, C.R_LINE, 0, -160); run(w); r = K.resolve(w); assert(r.valid, 'via own disc: valid');
  console.log('10 rules   ok');
}
