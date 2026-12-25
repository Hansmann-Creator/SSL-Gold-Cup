// Renders every sound and measures what can be measured without ears: level, length, where the energy sits, how fast it dies.
require('../../sound.js');
const S = globalThis.CrokSound, sr = S.RATE;
const t0 = Date.now(), bank = S.build(sr), ms = Date.now() - t0;
function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len; for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) { const c = Math.cos(a * k), s = Math.sin(a * k), xr = re[i + k + len / 2] * c - im[i + k + len / 2] * s, xi = re[i + k + len / 2] * s + im[i + k + len / 2] * c; re[i + k + len / 2] = re[i + k] - xr; im[i + k + len / 2] = im[i + k] - xi; re[i + k] += xr; im[i + k] += xi; } } }
function stats(x) {
  let peak = 0, bad = 0; for (const v of x) { if (!isFinite(v)) bad++; peak = Math.max(peak, Math.abs(v)); }
  const N = 32768, re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < Math.min(N, x.length); i++) re[i] = x[i]; fft(re, im);
  let e = 0, c = 0, lo = 0, mid = 0, hi = 0; for (let k = 1; k < N / 2; k++) { const f = k * sr / N, p = re[k] * re[k] + im[k] * im[k]; e += p; c += p * f; if (f < 400) lo += p; else if (f < 3000) mid += p; else hi += p; }
  // time until the smoothed level has fallen 30 dB and 60 dB below its maximum
  const w = Math.round(sr * 0.003); let env = [], acc = 0; for (let i = 0; i < x.length; i++) { acc += x[i] * x[i]; if (i >= w) acc -= x[i - w] * x[i - w]; env.push(Math.sqrt(Math.max(acc, 0) / w)); }
  const m = Math.max(...env), im0 = env.indexOf(m); let t30 = 0, t60 = 0; for (let i = env.length - 1; i > im0; i--) { if (!t60 && env[i] > m * 0.001) t60 = (i - im0) / sr; if (!t30 && env[i] > m * 0.0316) { t30 = (i - im0) / sr; break; } }
  return { peak, bad, centroid: c / e, lo: lo / e, mid: mid / e, hi: hi / e, t30, t60, zeroStart: Math.abs(x[0]), zeroEnd: Math.abs(x[x.length - 1]) };
}
let ok = true; const need = (c, m) => { if (!c) { ok = false; console.log('FAIL', m); } };
console.log('built in', ms, 'ms;', Object.keys(bank).join(', '));
console.log('name      str var  peak  centroid   <400Hz 0.4-3k  >3k   -30dB    -60dB');
const cen = {};
for (const name in bank) bank[name].forEach((vs, s) => vs.forEach((x, v) => {
  const q = stats(x); (cen[name + s] = cen[name + s] || []).push(q.centroid);
  if (v < 2) console.log(name.padEnd(9), s, '  ', v, ' ', q.peak.toFixed(2), (q.centroid.toFixed(0) + ' Hz').padStart(9), (100 * q.lo).toFixed(0).padStart(6) + '%', (100 * q.mid).toFixed(0).padStart(5) + '%', (100 * q.hi).toFixed(0).padStart(5) + '%', (1000 * q.t30).toFixed(0).padStart(5) + ' ms', (1000 * q.t60).toFixed(0).padStart(5) + ' ms');
  need(q.bad === 0, name + ' has non-finite samples'); need(q.peak > 0.85 && q.peak <= 0.9001, name + ' peak ' + q.peak);
  need(q.zeroEnd < 1e-3, name + ' does not end at zero'); need(q.zeroStart < 0.05, name + ' starts with a jump ' + q.zeroStart);
  if (name !== 'bar') need(q.t30 < (/ditch|hole/.test(name) ? 0.3 : 0.11), name + s + ' rings too long for wood: ' + q.t30);
}));
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
for (const n of ['clack', 'peg', 'wall', 'flick']) need(avg(cen[n + 0]) < avg(cen[n + 1]) && avg(cen[n + 1]) < avg(cen[n + 2]), n + ': harder hits must be brighter ' + [0, 1, 2].map((s) => avg(cen[n + s]).toFixed(0)));
need(avg(cen.clack1) > avg(cen.wall1) && avg(cen.clack1) > avg(cen.peg1) * 0.9, 'disc on disc should be the brightest knock');
// variants must differ from each other (no two identical hits)
const a = bank.clack[1][0], b = bank.clack[1][1]; let d = 0, e = 0; for (let i = 0; i < 900; i++) { d += Math.abs(a[i] - b[i]); e += Math.abs(a[i]); } need(d / e > 0.5, 'variants are too alike: ' + (d / e).toFixed(2));
const r = S.room(sr); need(r.length === 2 && r[0].length > 1000, 'room');
console.log(ok ? 'ok' : 'FAILED'); process.exit(ok ? 0 : 1);
