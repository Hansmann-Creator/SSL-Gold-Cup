/* Crokinole — the sounds of wood, computed instead of recorded.

   What is modelled:
   - The discs are hard maple, 32 mm across and about 10 mm thick. A piece that small and stiff has no audible ring of its
     own (its bending modes lie far above 20 kHz). What one hears when two discs meet is the contact itself, a pulse of a
     few tenths of a millisecond, and the board answering underneath: a thin wooden panel with many closely spaced,
     heavily damped resonances.
   - Wood damps high resonances faster than low ones. That, more than any pitch, is what makes a knock sound like wood
     (and not like metal or glass), so every resonance here gets a decay that grows with its frequency.
   - A harder hit means a shorter contact, and a shorter contact excites more of the high resonances: hard hits are not
     only louder, they are brighter. Each sound therefore exists in three strengths.
   - Where on the board something happens decides which resonances answer. Each sound exists in several variants with
     different sets of resonances, so no two hits in a row are the same.

   CrokSound.build(sampleRate) returns { name: [ [variant, ...] per strength ] } as Float32Arrays. No Web Audio in here,
   so the same code can be checked outside the browser. */
(function (root) {
  'use strict';
  function mulberry(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* How strongly a contact of length tau (s) excites a resonance at f: the spectrum of a half-sine force pulse. */
  function pulse(f, tau) {
    var x = 2 * f * tau, den = Math.abs(1 - x * x);
    if (den < 1e-3) return Math.PI / 4;
    return Math.min(1, Math.abs(Math.cos(Math.PI * f * tau)) / den);
  }
  var bump = function (f, fc, s) { var l = Math.log(f / fc); return Math.exp(-l * l / (2 * s * s)); };

  /* One decaying resonance, added to out from sample n0 on (two-pole recursion, no sin/exp per sample). */
  function ring(out, sr, n0, f, amp, decay) {
    if (amp < 1e-4 || f > sr * 0.45) return;
    var w = 2 * Math.PI * f / sr, r = Math.exp(-decay / sr), c = 2 * r * Math.cos(w), r2 = r * r;
    var y1 = 0, y0 = amp * r * Math.sin(w), n = Math.min(out.length - n0, Math.ceil(sr * 7.5 / decay));
    for (var i = 1; i < n; i++) { out[n0 + i] += y0; var y = c * y0 - r2 * y1; y1 = y0; y0 = y; }
  }
  /* A wooden panel struck once: closely spaced resonances from lo to hi Hz. Which of them answer, and how strongly,
     depends on the spot (rnd), on the part of the spectrum this kind of hit favours (fc, width), and on the contact time. */
  function panel(out, sr, n0, rnd, o) {
    var f = o.lo * (0.9 + 0.25 * rnd());
    while (f < o.hi) {
      var a = 0.12 + 0.88 * rnd(); a *= a;
      a *= bump(f, o.fc, o.width) * pulse(f, o.tau) * o.gain;
      ring(out, sr, n0, f, a, o.base + Math.PI * f * o.loss);
      f += o.gap * (0.45 + 1.1 * rnd());
    }
  }
  /* The contact itself: a very short burst of band-limited noise (two one-pole filters), dying within milliseconds. */
  function tick(out, sr, n0, rnd, gain, lowHz, highHz, ms) {
    var n = Math.min(out.length - n0, Math.ceil(sr * ms * 0.006)), kl = 1 - Math.exp(-2 * Math.PI * highHz / sr), kh = 1 - Math.exp(-2 * Math.PI * lowHz / sr);
    var lp = 0, hp = 0, d = Math.exp(-1 / (sr * ms * 0.001));
    for (var i = 0, e = 1; i < n; i++, e *= d) {
      lp += kl * ((rnd() * 2 - 1) - lp); hp += kh * (lp - hp);
      out[n0 + i] += (lp - hp) * e * gain * Math.min(1, i / 3);
    }
  }
  /* Noise that swells and fades: a disc starting to slide, a finger brushing wood. */
  function hiss(out, sr, n0, rnd, gain, lowHz, highHz, riseMs, fallMs) {
    var n = Math.min(out.length - n0, Math.ceil(sr * (riseMs + fallMs * 5) / 1000)), kl = 1 - Math.exp(-2 * Math.PI * highHz / sr), kh = 1 - Math.exp(-2 * Math.PI * lowHz / sr);
    var lp = 0, hp = 0;
    for (var i = 0; i < n; i++) {
      var t = i / sr * 1000, e = t < riseMs ? t / riseMs : Math.exp(-(t - riseMs) / fallMs);
      lp += kl * ((rnd() * 2 - 1) - lp); hp += kh * (lp - hp);
      out[n0 + i] += (lp - hp) * e * gain;
    }
  }
  function finish(out, sr, peak) {
    var m = 0, i, n = out.length, fade = Math.floor(sr * 0.006);
    for (i = 0; i < fade; i++) out[n - 1 - i] *= i / fade;
    for (i = 0; i < n; i++) { var a = Math.abs(out[i]); if (a > m) m = a; }
    if (m > 0) { var k = peak / m; for (i = 0; i < n; i++) out[i] *= k; }
    return out;
  }
  var buf = function (sr, sec) { return new Float32Array(Math.ceil(sr * sec)); };
  var at = function (sr, ms) { return Math.round(sr * ms / 1000); };

  /* strengths: 0 soft, 1 medium, 2 hard */
  var RECIPES = {
    /* two maple discs: the bright contact, the short knock of the pieces on the board, the panel underneath */
    clack: { variants: 5, sec: 0.2, make: function (o, sr, rnd, s) {
      var tau = [0.00034, 0.0002, 0.00012][s], det = 0.94 + 0.12 * rnd();
      tick(o, sr, 0, rnd, [0.8, 1.25, 1.7][s], 1700, [5000, 7500, 10000][s], [1.6, 1.3, 1.1][s]);
      ring(o, sr, 0, 2250 * det, 0.8 * pulse(2250, tau), 390);
      ring(o, sr, 0, 3380 * det * (0.97 + 0.06 * rnd()), 0.62 * pulse(3380, tau), 480);
      ring(o, sr, 0, 4850 * det * (0.97 + 0.06 * rnd()), 0.45 * pulse(4850, tau), 620);
      panel(o, sr, 0, rnd, { lo: 300, hi: 3200, gap: 70, fc: 1400, width: 0.7, tau: tau, gain: [0.11, 0.14, 0.18][s], base: 26, loss: 0.05 });
    } },
    /* a disc against a brass post screwed into the board: the post passes the blow into the panel, plus a small bright tick */
    peg: { variants: 4, sec: 0.24, make: function (o, sr, rnd, s) {
      var tau = [0.00032, 0.00022, 0.00015][s], det = 0.95 + 0.1 * rnd();
      tick(o, sr, 0, rnd, [0.3, 0.5, 0.7][s], 1800, 6500, 1.0);
      ring(o, sr, 0, 3900 * det, 0.4 * pulse(3900, tau), 330);
      ring(o, sr, 0, 6150 * det, 0.2 * pulse(6150, tau), 520);
      panel(o, sr, 0, rnd, { lo: 260, hi: 2600, gap: 62, fc: 760, width: 0.7, tau: tau, gain: [0.4, 0.45, 0.5][s], base: 22, loss: 0.045 });
    } },
    /* a disc against the solid rail around the ditch: lower and duller than disc on disc */
    wall: { variants: 4, sec: 0.22, make: function (o, sr, rnd, s) {
      var tau = [0.0005, 0.00034, 0.00024][s];
      tick(o, sr, 0, rnd, [0.4, 0.65, 0.9][s], 1000, [3600, 4600, 5600][s], 1.5);
      panel(o, sr, 0, rnd, { lo: 300, hi: 2800, gap: 105, fc: 900, width: 0.65, tau: tau, gain: 0.5, base: 30, loss: 0.055 });
    } },
    /* a fingernail and fingertip against the disc: a soft thump through the disc into the board, a small tick of the nail,
       and the disc starting to slide */
    flick: { variants: 4, sec: 0.22, make: function (o, sr, rnd, s) {
      var tau = [0.0009, 0.0006, 0.0004][s];
      tick(o, sr, 0, rnd, [0.45, 0.7, 1.0][s], 1500, [3400, 4600, 5800][s], 1.3);
      panel(o, sr, 0, rnd, { lo: 300, hi: 2600, gap: 66, fc: 900, width: 0.62, tau: tau, gain: 0.42, base: 30, loss: 0.06 });
      hiss(o, sr, at(sr, 2), rnd, [0.03, 0.05, 0.08][s], 1800, 5200, 6, [16, 22, 30][s]);
    } },
    /* a disc laid on the board */
    place: { variants: 3, sec: 0.2, make: function (o, sr, rnd) {
      tick(o, sr, 0, rnd, 0.22, 1200, 3600, 1.6);
      panel(o, sr, 0, rnd, { lo: 240, hi: 2000, gap: 70, fc: 560, width: 0.6, tau: 0.0007, gain: 0.7, base: 28, loss: 0.055 });
      panel(o, sr, at(sr, 21 + 6 * rnd()), rnd, { lo: 240, hi: 2000, gap: 80, fc: 620, width: 0.6, tau: 0.0008, gain: 0.22, base: 28, loss: 0.06 });
    } },
    /* a disc tipping over the edge and clattering to rest on the ditch floor */
    ditch: { variants: 3, sec: 0.42, make: function (o, sr, rnd, s) {
      var t = 0, g = 1, gap = 46 + 14 * rnd();
      for (var i = 0; i < 6; i++) {
        tick(o, sr, at(sr, t), rnd, g * [0.3, 0.42, 0.55][s], 1100, 5000, 1.4);
        panel(o, sr, at(sr, t), rnd, { lo: 230, hi: 2400, gap: 78, fc: 600 + 60 * i, width: 0.7, tau: 0.00028 + 0.00006 * i, gain: g * 0.6, base: 26, loss: 0.05 });
        t += gap; gap *= 0.6; g *= 0.56;
      }
    } },
    /* a disc dropping into the 20 hole: it lands, wobbles ever faster and lies still. The middle of the panel answers low. */
    hole: { variants: 3, sec: 0.5, make: function (o, sr, rnd) {
      var t = 0, g = 1, gap = 34 + 8 * rnd();
      for (var i = 0; i < 9; i++) {
        tick(o, sr, at(sr, t), rnd, g * 0.42, 1000, 4600, 1.5);
        panel(o, sr, at(sr, t), rnd, { lo: 200, hi: 2200, gap: 64, fc: 520 + 45 * i, width: 0.68, tau: 0.0003 + 0.00005 * i, gain: g * 0.75, base: 20, loss: 0.042 });
        t += gap; gap *= 0.72; g *= 0.68;
      }
    } },
    /* the edge of the hole catching a disc that is too fast */
    rim: { variants: 2, sec: 0.14, make: function (o, sr, rnd) {
      tick(o, sr, 0, rnd, 0.7, 1800, 7000, 1.0);
      panel(o, sr, 0, rnd, { lo: 300, hi: 2600, gap: 90, fc: 1300, width: 0.6, tau: 0.00022, gain: 0.3, base: 34, loss: 0.055 });
    } },
    /* a wooden bar struck with a soft mallet (like a marimba bar: overtones near 4x and 10x, dying quickly) */
    bar: { variants: 1, sec: 0.9, make: function (o, sr, rnd) {
      var f = 660;
      tick(o, sr, 0, rnd, 0.16, 500, 2600, 3);
      ring(o, sr, 0, f, 1, 8.5); ring(o, sr, 0, f * 3.93, 0.3, 38); ring(o, sr, 0, f * 9.6, 0.09, 110);
    } }
  };

  function build(sr) {
    var bank = {};
    for (var name in RECIPES) {
      var r = RECIPES[name], strengths = /clack|peg|wall|flick|ditch/.test(name) ? 3 : 1, layers = [];
      for (var s = 0; s < strengths; s++) {
        var vs = [];
        for (var v = 0; v < r.variants; v++) {
          var o = buf(sr, r.sec), rnd = mulberry(name.length * 7919 + s * 104729 + v * 1299709 + 17);
          r.make(o, sr, rnd, s);
          vs.push(finish(o, sr, 0.9));
        }
        layers.push(vs);
      }
      bank[name] = layers;
    }
    return bank;
  }
  /* A small, furnished room: short, soft, darker towards the end. */
  function room(sr) {
    var len = Math.floor(sr * 0.42), rnd = mulberry(4242), ch = [new Float32Array(len), new Float32Array(len)];
    for (var c = 0; c < 2; c++) {
      var lp = 0;
      for (var i = 0; i < len; i++) {
        var k = i / len, cut = 0.55 - 0.42 * k;
        lp += cut * ((rnd() * 2 - 1) - lp);
        ch[c][i] = lp * Math.pow(1 - k, 3.6) * (i < sr * 0.004 ? 0 : 1);
      }
    }
    return ch;
  }
  root.CrokSound = { build: build, room: room, RATE: 44100 };
})(typeof window !== 'undefined' ? window : globalThis);
