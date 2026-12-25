/* Crokinole: the board, the flick, the look-around camera, the match for two (on one phone or on two) and solo practice.
   Disc physics and the rules for a shot live in physics.js, the sounds in sound.js. */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

const K = window.CrokCore, C = K.C;
const { BOARD, HOLE, DITCH, GONE } = K;
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = Math.random;
const TEST = !!window.__CROK_TEST;

const TABLE_Y = -3.4, RAIL_TOP = 2.2, R_OUT = C.R_DITCH + 1.7;
/* The flick is a collision between a fingertip and the disc.
   - A finger swung forward counts, at its tip, as about a third of its own mass: roughly 15 g. The disc weighs 5.5 g.
   - A free flick reaches about 3 m/s at the fingertip (finger joints open at up to some 1300 degrees per second).
   - Nail and fingertip are softer than wood, so the bounce between finger and disc is modest (0.4); skin grips (0.5).
   From these follow how much of the finger's speed the disc takes over, along the line through the point of contact
   (K_N) and across it (K_T; the rest of a sideways blow goes into spin). */
const FINGER_MASS = 15, FINGER_E = 0.4, FINGER_MU = 0.5, FINGER_MAX = 290;
const K_N = (1 + FINGER_E) / (1 + C.MASS / FINGER_MASS), K_T = 1 / (3 + C.MASS / FINGER_MASS);
const DISC_MAX = FINGER_MAX * K_N;
/* How fast is the finger? A phone shows 64 px to the centimetre, so 6400 px/s is a fingertip moving at 1 m/s on the
   glass. From that speed follows the speed of the blow, along a curve with one fixed point: MID_GLASS on the glass gives
   MID_BLOW, the blow that carries a disc from the line to the middle of the board. Around it the blow grows with the
   finger's speed to the power CURVE. A disc runs as far as the square of its speed, so with 0.55 the distance it runs
   grows almost in step with the finger: half as fast again goes about half as far again. (In a straight line, which
   was tried first, the same step carried the disc more than twice as far, and medium and a little harder lay too far
   apart to dose.) Below LOW_GLASS the blow falls off in a straight line, so the gentlest stroke that still counts as a
   flick moves a disc only a few centimetres.
   What happens between finger and disc after that is unchanged physics. The ceiling is what a finger can do at a real
   board; "Kraft" scales the blow. */
const PX_PER_CM = 64, GLASS = 1 / PX_PER_CM;
const MID_GLASS = 40, MID_BLOW = 80, CURVE = 0.55, LOW_GLASS = 20;
function strikeSpeed(px) {                    // speed of the blow (cm/s) for a finger moving at px/s on the glass
  const g = px * GLASS, shape = (x) => MID_BLOW * Math.pow(x / MID_GLASS, CURVE);
  const raw = (g >= LOW_GLASS ? shape(g) : shape(LOW_GLASS) * g / LOW_GLASS) * settings.sens / 100, knee = FINGER_MAX - 80;
  return raw <= knee ? raw : knee + 80 * Math.tanh((raw - knee) / 80);
}
const COL = ['76,155,255', '255,100,85'], GOLD = '255,201,74';
const SET_HEX = '255,201,74';

/* ---------- settings and statistics (this device only) ---------- */
const SKEY = 'crokinole.settings.v5';
const settings = { sound: true, sens: 100, mu: 10, e: 80, off: 0, run: false, xmas: true, ver: 6 };   // mu and e in hundredths, off in per cent
try {
  const st = JSON.parse(localStorage.getItem(SKEY) || '{}');
  Object.assign(settings, st);
  /* Up to version 5 a stroke that passed a little beside the middle of the disc sent it off to the side. On a phone the
     disc is some 6 mm across and lies under the fingertip: nobody can steer by which side of it the finger passes, so
     that only made shots wander. It is off unless switched on by hand, also for those who had the old default stored. */
  if (st.ver !== 6) { settings.off = 0; settings.ver = 6; }
} catch (e) { /* storage unavailable */ }
const applyPhysics = () => K.setParams({ mu: settings.mu / 100, e: settings.e / 100 });
applyPhysics();
function saveSettings() { try { localStorage.setItem(SKEY, JSON.stringify(settings)); } catch (e) { /* ignore */ } }

/* ---------- renderer ---------- */
const gl = $('gl'), fx = $('fx'), fxc = fx.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 2);
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  $('ovErr').classList.add('open');
  throw e;
}
renderer.setPixelRatio(DPR);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x170c06, 210, 560);
const cam = new THREE.PerspectiveCamera(50, 1, 4, 1200);

/* Light: a warm lamp from the left throws long, soft shadows across the board and lets the grain and the edges show;
   a weak light from the player's side keeps the faces of the discs readable; the candle adds its flicker. */
scene.add(new THREE.HemisphereLight(0xffe2bd, 0x2a180c, 0.5));
const lamp = new THREE.SpotLight(0xffd9a6, 4.3, 0, 0.66, 0.85, 0);
lamp.position.set(-62, 124, 30);
lamp.target.position.set(2, 0, -4);
lamp.castShadow = true;
lamp.shadow.mapSize.set(2048, 2048);
lamp.shadow.camera.near = 60; lamp.shadow.camera.far = 320;
lamp.shadow.bias = -0.0004; lamp.shadow.normalBias = 0.06; lamp.shadow.radius = 4;
scene.add(lamp, lamp.target);
const fill = new THREE.DirectionalLight(0xffc79a, 0.55);
fill.position.set(30, 50, 120);
scene.add(fill);
const candleLight = new THREE.PointLight(0xff9034, 900, 300, 2);
candleLight.position.set(-31, 9, -57);
scene.add(candleLight);

/* ---------- procedural textures: wood grown from noise, a painted room ---------- */
const maxAniso = renderer.capabilities.getMaxAnisotropy();
function canvasOf(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function texOf(c, o = {}) {
  const t = new THREE.CanvasTexture(c);
  if (!o.data) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  if (o.repeat) { t.wrapS = t.wrapT = o.mirror ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping; t.repeat.set(o.repeat[0], o.repeat[1]); }
  return t;
}
const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
/* Smooth noise on a repeating lattice. */
function noise2(seed) {
  const rnd = K.mulberry(seed), N = 256, g = new Float32Array(N * N);
  for (let i = 0; i < g.length; i++) g[i] = rnd();
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const x0 = xi & 255, x1 = (xi + 1) & 255, y0 = (yi & 255) * N, y1 = ((yi + 1) & 255) * N, a = g[y0 + x0], b = g[y0 + x1], c = g[y1 + x0], d = g[y1 + x1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
/* Wood as a field of values 0..1 (0 = the dark line of a growth ring, 1 = pale wood): long streaks along the grain (x),
   growth lines that wander, and fine pores. One field can be stained in different colours. */
function woodField(W, H, seed, o) {
  const n = noise2(seed), f = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W, warp = n(u * o.warpF, v * o.warpF + 7.3) * o.warp;
      const streak = 0.6 * n(u * o.along, v * o.across + warp * 6) + 0.4 * n(u * o.along * 2.3 + 31, v * o.across * 2.7);
      let ring = 0.5 + 0.5 * Math.sin((v * o.rings + warp + streak * o.wobble) * 6.2832);
      ring = ring * ring * (3 - 2 * ring);
      const pore = n(u * o.along * 9 + 5, v * o.across * 6 + 9);
      f[y * W + x] = clamp(o.ringMix * ring + (1 - o.ringMix) * streak + (pore - 0.5) * o.pore, 0, 1);
    }
  }
  return f;
}
function paintWood(f, W, H, dark, light, gamma = 1) {
  const c = canvasOf(W, H), ctx = c.getContext('2d'), im = ctx.createImageData(W, H), p = im.data, a = rgb(dark), b = rgb(light);
  for (let i = 0, j = 0; i < f.length; i++, j += 4) {
    const k = gamma === 1 ? f[i] : Math.pow(f[i], gamma);
    p[j] = a[0] + (b[0] - a[0]) * k; p[j + 1] = a[1] + (b[1] - a[1]) * k; p[j + 2] = a[2] + (b[2] - a[2]) * k; p[j + 3] = 255;
  }
  ctx.putImageData(im, 0, 0);
  return c;
}
function grain(ctx, S, rnd, n, cols, aMin, aMax, wMax, ampMax) {      // hair-fine lines on top: the detail a close look needs
  for (let i = 0; i < n; i++) {
    const y0 = rnd() * S, amp = 1 + rnd() * ampMax, wl = S * (0.6 + rnd() * 1.4), ph = rnd() * 6.283;
    ctx.beginPath();
    for (let x = -8; x <= S + 8; x += S / 28) { const y = y0 + Math.sin(x / wl * 6.283 + ph) * amp; if (x <= -8) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.strokeStyle = cols[(rnd() * cols.length) | 0];
    ctx.globalAlpha = aMin + rnd() * (aMax - aMin);
    ctx.lineWidth = 0.5 + rnd() * wMax;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
const MAPLE = { along: 3, across: 64, rings: 19, warp: 1.1, warpF: 2.2, wobble: 0.7, ringMix: 0.42, pore: 0.14 };

/* The playing surface: one piece of maple, as on a real board. All three scoring fields are the same wood and their
   numbers are equally strong: a disc may come to rest in any of them. Only the narrow band outside the outer line is
   stained a shade darker, because a disc touching that line is out. */
const boardField = woodField(1024, 1024, 1876, MAPLE);
const boardTex = (() => {
  const S = 2048, c = canvasOf(S, S), ctx = c.getContext('2d'), rnd = K.mulberry(77), pp = S / (2 * C.R_SURF), m = S / 2;
  const ring = (r) => { ctx.beginPath(); ctx.arc(m, m, r * pp, 0, 6.2832); };
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(paintWood(boardField, 1024, 1024, '#c79a5c', '#efd09a'), 0, 0, S, S);
  let y = 0;                                                    // the boards the surface is glued from
  while (y < S) {
    const h = S * (0.1 + rnd() * 0.08);
    ctx.fillStyle = rnd() < 0.5 ? '#b98a4c' : '#f6dcae'; ctx.globalAlpha = 0.05 + rnd() * 0.1; ctx.fillRect(0, y, S, h);
    ctx.globalAlpha = 0.16; ctx.fillStyle = '#7a5226'; ctx.fillRect(0, y, S, 1.5);
    y += h;
  }
  ctx.globalAlpha = 1;
  grain(ctx, S, rnd, 520, ['#9a6c34', '#7d5226', '#f7e2b8'], 0.04, 0.16, 1.8, 7);
  ctx.save(); ring(C.R_SURF + 1); ring(C.R_LINE + C.LINE_W / 2); ctx.clip('evenodd'); ctx.fillStyle = 'rgba(92,52,20,.3)'; ctx.fillRect(0, 0, S, S); ctx.restore();      // outside the outer line
  let g = ctx.createRadialGradient(m, m, (C.R_SURF - 1.6) * pp, m, m, C.R_SURF * pp);        // the surface darkens a little towards its edge
  g.addColorStop(0, 'rgba(40,20,6,0)'); g.addColorStop(1, 'rgba(40,20,6,.3)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = '#1d1008'; ctx.lineCap = 'butt';
  ctx.lineWidth = Math.max(4, C.LINE_W * pp);
  for (const r of [C.R_15, C.R_10, C.R_LINE]) { ring(r); ctx.stroke(); }
  for (let k = 0; k < 4; k++) {
    const a = (45 + 90 * k) * Math.PI / 180, sx = Math.sin(a), cz = Math.cos(a);
    ctx.beginPath(); ctx.moveTo(m + C.R_10 * pp * sx, m + C.R_10 * pp * cz); ctx.lineTo(m + C.R_LINE * pp * sx, m + C.R_LINE * pp * cz); ctx.stroke();
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(46,24,8,.62)';
  ctx.font = '700 ' + (2.1 * pp).toFixed(0) + 'px Georgia, "Times New Roman", serif';
  for (const [t, r] of [['5', (C.R_10 + C.R_LINE) / 2], ['10', (C.R_15 + C.R_10) / 2], ['15', 6.1]]) for (const s of [-1, 1]) ctx.fillText(t, m + s * r * pp, m);
  for (const p of K.PEGS) {                                      // each post stands in a soft shadow of its own
    const px = m + p.x * pp, pz = m + p.z * pp;
    g = ctx.createRadialGradient(px, pz, C.R_PEG * pp * 0.8, px, pz, C.R_PEG * pp * 3.2);
    g.addColorStop(0, 'rgba(20,9,2,.6)'); g.addColorStop(1, 'rgba(20,9,2,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, pz, C.R_PEG * pp * 3.2, 0, 6.2832); ctx.fill();
  }
  g = ctx.createRadialGradient(m, m, C.R_HOLE * pp, m, m, (C.R_HOLE + 1.1) * pp);              // and the rim of the hole is worn a little darker
  g.addColorStop(0, 'rgba(30,14,4,.55)'); g.addColorStop(1, 'rgba(30,14,4,0)');
  ctx.fillStyle = g; ring(C.R_HOLE + 1.1); ctx.fill();
  return texOf(c);
})();
const boardBump = (() => {            // the grain can be felt under the lacquer: light catches it at a low angle
  const c = canvasOf(1024, 1024), ctx = c.getContext('2d'), im = ctx.createImageData(1024, 1024), p = im.data;
  for (let i = 0, j = 0; i < boardField.length; i++, j += 4) { const v = 255 * boardField[i]; p[j] = p[j + 1] = p[j + 2] = v; p[j + 3] = 255; }
  ctx.putImageData(im, 0, 0);
  return texOf(c, { data: true });
})();
const DISC_STAIN = [['#1c50b4', '#3277e0'], ['#b02a20', '#de4a3a']];
const discTex = [0, 1].map((o) => {
  const S = 256, c = paintWood(woodField(S, S, 40 + o, { along: 2, across: 30, rings: 11, warp: 0.7, warpF: 2, wobble: 0.6, ringMix: 0.35, pore: 0.3 }), S, S, DISC_STAIN[o][0], DISC_STAIN[o][1]);
  const ctx = c.getContext('2d'), g = ctx.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S * 0.5);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.72, 'rgba(0,0,0,.08)'); g.addColorStop(1, 'rgba(0,0,0,.36)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = 2;                          // the fine groove the lathe left inside the rim
  ctx.beginPath(); ctx.arc(S / 2, S / 2, S * 0.5 * (C.R_DISC - 0.47) / C.R_DISC, 0, 6.2832); ctx.stroke();
  return texOf(c);
});
const railTex = texOf(paintWood(woodField(1024, 128, 23, { along: 5, across: 9, rings: 3.5, warp: 0.8, warpF: 3, wobble: 0.9, ringMix: 0.5, pore: 0.2 }), 1024, 128, '#3f1a0c', '#8f4a28', 1.25), { repeat: [6, 1], mirror: true });
const ditchTex = (() => {
  const S = 512, c = paintWood(woodField(S, S, 11, { along: 3, across: 40, rings: 12, warp: 1, warpF: 2, wobble: 0.7, ringMix: 0.45, pore: 0.2 }), S, S, '#1c0f08', '#4a2a17');
  const ctx = c.getContext('2d'), m = S / 2, pp = S / (2 * (C.R_DITCH + 0.4));
  for (const [r, w] of [[C.R_SURF, 2.2], [C.R_DITCH, 2.2]]) {     // darker where floor meets wall
    const g = ctx.createRadialGradient(m, m, (r - w) * pp, m, m, (r + w) * pp);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  }
  return texOf(c);
})();
const plyTex = (() => {               // the edge of the playing surface shows its layers
  const c = canvasOf(8, 64), ctx = c.getContext('2d');
  ['#e2bd82', '#b98a50', '#e6c48c', '#a87a44', '#dcb67c', '#b08048', '#e2bd82'].forEach((col, i, a) => { ctx.fillStyle = col; ctx.fillRect(0, i * 64 / a.length, 8, 64 / a.length + 1); });
  return texOf(c, { repeat: [1, 1] });
})();
const tableTex = (() => {
  const S = 1024, f = woodField(S, S, 9, { along: 2.5, across: 46, rings: 15, warp: 1.3, warpF: 2.4, wobble: 0.8, ringMix: 0.5, pore: 0.22 });
  const c = paintWood(f, S, S, '#2a140a', '#6d3f22', 1.1), ctx = c.getContext('2d'), rnd = K.mulberry(5), n = 8, ph = S / n;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = rnd() < 0.5 ? '#1a0b04' : '#8a5630'; ctx.globalAlpha = 0.06 + rnd() * 0.16; ctx.fillRect(0, i * ph, S, ph);
    ctx.globalAlpha = 0.75; ctx.fillStyle = '#0d0502'; ctx.fillRect(0, i * ph, S, 2.5);
    ctx.globalAlpha = 0.14; ctx.fillStyle = '#c08a58'; ctx.fillRect(0, i * ph + 3, S, 1.5);
  }
  ctx.globalAlpha = 1;
  return texOf(c, { repeat: [11, 11] });
})();
function spriteTex(draw) { const c = canvasOf(128, 128); draw(c.getContext('2d')); return texOf(c); }
const glowTex = spriteTex((ctx) => {
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
});
const flameTex = spriteTex((ctx) => {
  const g = ctx.createRadialGradient(64, 84, 2, 64, 70, 58);
  g.addColorStop(0, 'rgba(255,255,235,1)'); g.addColorStop(0.3, 'rgba(255,205,90,.95)'); g.addColorStop(0.7, 'rgba(255,120,30,.35)'); g.addColorStop(1, 'rgba(255,90,20,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(64, 66, 30, 60, 0, 0, 6.2832); ctx.fill();
});
const shadowTex = spriteTex((ctx) => {
  const g = ctx.createRadialGradient(64, 64, 18, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,.95)'); g.addColorStop(0.45, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
});

{ /* The room around the table, painted as one panorama: a lamp above, a string of small lights and a window at dusk on
     the far wall, a fire glowing behind the player. The camera never changes sides (the far seat turns the board
     instead), so there is one wall to paint. It is shown out of focus behind the table, and the lacquer on
     board and discs mirrors the very same picture, so every highlight has a source one can see.
     Across: 0.25 is straight ahead of the first seat, 0.75 behind it. Down: 0 is straight up, 0.5 the horizon. */
  const W = 1024, H = 512, c = canvasOf(W, H), ctx = c.getContext('2d');
  let g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#ffe7c0'); g.addColorStop(0.07, '#c98f55'); g.addColorStop(0.2, '#4a2e1b'); g.addColorStop(0.42, '#231409'); g.addColorStop(0.5, '#170c06'); g.addColorStop(1, '#070403');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const blob = (u, v, r, col, a) => {
    for (const du of [-1, 0, 1]) {                               // drawn three times so it wraps around the seam
      const x = (u + du) * W, y = v * H, q = ctx.createRadialGradient(x, y, 0, x, y, r);
      q.addColorStop(0, 'rgba(' + col + ',' + a + ')'); q.addColorStop(0.4, 'rgba(' + col + ',' + (a * 0.45) + ')'); q.addColorStop(1, 'rgba(' + col + ',0)');
      ctx.fillStyle = q; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  };
  {                                                              // the far wall: a window at dusk, a string of small lights, a lamp
    const x0 = 0.335 * W, y0 = 0.325 * H, w = 0.07 * W, h = 0.13 * H;
    ctx.save(); ctx.shadowColor = 'rgba(70,110,190,.9)'; ctx.shadowBlur = 26;
    g = ctx.createLinearGradient(0, y0, 0, y0 + h); g.addColorStop(0, '#4a73b8'); g.addColorStop(1, '#22365e');
    ctx.fillStyle = g; ctx.fillRect(x0, y0, w, h); ctx.restore();
    ctx.fillStyle = 'rgba(16,10,6,.85)'; ctx.fillRect(x0 + w / 2 - 2, y0, 4, h); ctx.fillRect(x0, y0 + h * 0.45, w, 4);
    const rnd = K.mulberry(25), cols = ['255,190,110', '255,70,50', '255,214,150', '90,200,110', '255,160,90', '255,236,200'];
    for (let i = 0; i < 17; i++) blob(0.085 + i * 0.0215 + (rnd() - 0.5) * 0.006, 0.445 + Math.sin(i * 0.8) * 0.014 + (rnd() - 0.5) * 0.008, 10 + rnd() * 10, cols[i % 6], 0.8 + rnd() * 0.2);
    blob(0.14, 0.4, 80, '255,170,90', 0.6);
    blob(0.75, 0.47, 130, '255,120,50', 0.5);                    // the fire behind the player's back: only the lacquer shows it
  }
  blob(0.5, 0.0, 150, '255,236,205', 0.9);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  scene.environment = t; scene.environmentIntensity = 0.7;
  scene.background = t; scene.backgroundBlurriness = 0.09; scene.backgroundIntensity = 0.85;
}

const shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false });
/* ---------- board, table and the things on it ---------- */
let waxMat = null;                      // the candle's wax: red while the Christmas decoration is out
const flameSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
const haloSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff9a3c, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true, opacity: 0.4 }));
const arc = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return new THREE.Vector2(cx + r * Math.cos(a), cy + r * Math.sin(a)); });
(function buildScene() {
  const flat = (geo) => geo.rotateX(-Math.PI / 2);
  const add = (geo, mat, y = 0, cast = false, recv = true) => {
    const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = cast; m.receiveShadow = recv; scene.add(m); return m;
  };
  const std = (o) => new THREE.MeshStandardMaterial(o), phys = (o) => new THREE.MeshPhysicalMaterial(o);
  // the playing surface: lacquered maple
  add(flat(new THREE.RingGeometry(C.R_HOLE, C.R_SURF, 160, 1)), phys({ map: boardTex, bumpMap: boardBump, bumpScale: 0.035, roughness: 0.52, clearcoat: 0.45, clearcoatRoughness: 0.28 }));
  add(new THREE.CylinderGeometry(C.R_HOLE, C.R_HOLE, C.HOLE_DEPTH, 48, 1, true), std({ color: 0x8a5d30, roughness: 0.75, side: THREE.BackSide }), -C.HOLE_DEPTH / 2);
  add(flat(new THREE.CircleGeometry(C.R_HOLE, 48)), std({ color: 0x3a2110, roughness: 0.85 }), -C.HOLE_DEPTH);
  add(new THREE.CylinderGeometry(C.R_SURF, C.R_SURF, C.DITCH_DROP, 160, 1, true), std({ map: plyTex, roughness: 0.6 }), -C.DITCH_DROP / 2, true);
  add(flat(new THREE.RingGeometry(C.R_SURF - 0.4, C.R_DITCH + 0.4, 160, 1)), std({ map: ditchTex, roughness: 0.7 }), -C.DITCH_DROP);
  // the rail: rounded on top, stained and lacquered
  const prof = [new THREE.Vector2(R_OUT, TABLE_Y), new THREE.Vector2(R_OUT, RAIL_TOP - 0.7)]
    .concat(arc(R_OUT - 0.7, RAIL_TOP - 0.7, 0.7, 0, Math.PI / 2, 6), arc(C.R_DITCH + 0.7, RAIL_TOP - 0.7, 0.7, Math.PI / 2, Math.PI, 6), [new THREE.Vector2(C.R_DITCH, -C.DITCH_DROP)]);
  add(new THREE.LatheGeometry(prof, 160), phys({ map: railTex, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.25, side: THREE.DoubleSide }), 0, true);
  // the posts: turned brass with a small foot and a domed head
  const brass = std({ color: 0xe6c06a, metalness: 0.9, roughness: 0.34, envMapIntensity: 2.6 });
  const pegProf = [new THREE.Vector2(C.R_PEG + 0.13, 0), new THREE.Vector2(C.R_PEG + 0.13, 0.07), new THREE.Vector2(C.R_PEG, 0.17), new THREE.Vector2(C.R_PEG, C.H_PEG - C.R_PEG)]
    .concat(arc(0, C.H_PEG - C.R_PEG, C.R_PEG, 0, Math.PI / 2, 6));
  const pegGeo = new THREE.LatheGeometry(pegProf, 20);
  for (const p of K.PEGS) { const a = add(pegGeo, brass, 0, true); a.position.x = p.x; a.position.z = p.z; }
  add(flat(new THREE.CircleGeometry(900, 48)), std({ map: tableTex, roughness: 0.55 }), TABLE_Y);
  // candle
  const cx = -31, cz = -57;
  const dish = add(new THREE.LatheGeometry([[0, 0], [4.6, 0], [5.2, 0.5], [5.4, 1.1], [5.0, 1.1], [4.4, 0.5], [0, 0.45]].map((p) => new THREE.Vector2(p[0], p[1])), 32), brass, TABLE_Y, true); dish.position.x = cx; dish.position.z = cz;
  const wax = add(new THREE.LatheGeometry([[0, 0], [2.3, 0], [2.3, 7.2], [2.05, 7.6], [1.2, 7.35], [0, 7.2]].map((p) => new THREE.Vector2(p[0], p[1])), 28), (waxMat = std({ color: 0xf7e8c6, roughness: 0.55, emissive: 0x8a4a14, emissiveIntensity: 0.6 })), TABLE_Y + 0.45, true); wax.position.x = cx; wax.position.z = cz;
  flameSprite.position.set(cx, TABLE_Y + 10.6, cz); flameSprite.scale.set(5, 8.5, 1);
  haloSprite.position.set(cx, TABLE_Y + 10.2, cz); haloSprite.scale.setScalar(46);
  scene.add(flameSprite, haloSprite);
  // mug: glazed stoneware
  const mx = 58, mz = -38, glaze = phys({ color: 0x1d5647, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12, side: THREE.DoubleSide });
  const mug = add(new THREE.LatheGeometry([[0, 0], [3.7, 0], [4.05, 0.4], [4.3, 8.6], [4.15, 9], [3.9, 8.6], [3.65, 0.8], [0, 0.8]].map((p) => new THREE.Vector2(p[0], p[1])), 36), glaze, TABLE_Y, true); mug.position.x = mx; mug.position.z = mz;
  const tea = add(flat(new THREE.CircleGeometry(3.85, 32)), phys({ color: 0x3a1806, roughness: 0.12, clearcoat: 1 }), TABLE_Y + 7.4, false); tea.position.x = mx; tea.position.z = mz;
  const handle = add(new THREE.TorusGeometry(2.5, 0.62, 10, 22, Math.PI * 1.15), glaze, TABLE_Y + 4.7, true); handle.position.x = mx + 4.1; handle.position.z = mz; handle.rotation.z = -Math.PI * 0.575;
})();

/* ---------- Christmas on the table: a wreath of fir twigs laid round the board, open towards the player, with
   baubles spaced along its inner edge and a string of small lights wound through it; four red candles as on an Advent
   wreath, two behind the board and one at either side; cinnamon stars left and right. Everything lies outside the
   rail, so nothing is in the way of a disc or a finger. Can be switched off in the settings. ---------- */
const xmas = new THREE.Group(), twinkle = [], flames = [];
(function buildXmas() {
  const rnd = K.mulberry(2412), Y = TABLE_Y, OPEN = 2.2;                // the wreath runs from -OPEN to +OPEN (radians; 0 = straight behind the board)
  const onArc = (a, R) => [R * Math.sin(a), -R * Math.cos(a)];
  const blob = (x, z, w, d, rot = 0) => { const sh = new THREE.Mesh(shadowGeo, shadowMat); sh.position.set(x, Y + 0.03, z); sh.scale.set(w, 1, d); sh.rotation.y = rot; xmas.add(sh); };
  // fir twigs: a stem each, needles to both sides and along the top; all needles of all twigs are one mesh
  const twigs = [], NT = 30;
  for (let i = 0; i < NT; i++) {
    const a = -OPEN + i * 2 * OPEN / (NT - 1) + (rnd() - 0.5) * 0.03, [x, z] = onArc(a, 55 + (i % 2) * 3.2 + rnd() * 1.2);     // far enough out to show over the rail from the seat
    const along = a + (i % 2 ? 0.42 : -0.38) + (rnd() - 0.5) * 0.25, flip = i % 3 === 0 ? -1 : 1;      // roughly along the ring, alternately leaning in and out
    twigs.push({ x, z, dx: Math.cos(along) * flip, dz: Math.sin(along) * flip, len: 14 + rnd() * 6, lift: 1.1 + rnd() * 2.2 });
  }
  const perTwig = 140, needles = new THREE.InstancedMesh(new THREE.ConeGeometry(0.11, 1, 4, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ roughness: 0.6 }), twigs.length * perTwig);
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x4a3320, roughness: 0.8 }), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UPV = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3(), P = new THREE.Vector3(), S = new THREE.Vector3(), col = new THREE.Color();
  let n = 0;
  for (const t of twigs) {
    const ax = t.x - t.dx * t.len / 2, az = t.z - t.dz * t.len / 2, rise = 1.6 / t.len;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.2, t.len, 5), stemMat);
    stem.position.set(t.x, Y + t.lift + 0.8, t.z); D.set(t.dx, rise, t.dz).normalize(); stem.quaternion.setFromUnitVectors(UPV, D); xmas.add(stem);
    for (let k = 0; k < perTwig; k++) {
      const u = (k + rnd()) / perTwig, side = k % 3, tip = 1 - 0.45 * u * u;         // shorter towards the tip of the twig
      const sx = -t.dz, sz = t.dx, lat = side === 0 ? 1 : side === 1 ? -1 : (rnd() - 0.5) * 0.7, fwd = 0.55 + rnd() * 0.35, up = side === 2 ? 0.75 + rnd() * 0.4 : 0.12 + rnd() * 0.32;
      D.set(t.dx * fwd + sx * lat, up, t.dz * fwd + sz * lat).normalize();
      P.set(ax + t.dx * t.len * u, Y + t.lift + 1.6 * u, az + t.dz * t.len * u);
      Q.setFromUnitVectors(UPV, D); S.set(1.3, (2.3 + rnd() * 1.1) * tip, 1.3);
      needles.setMatrixAt(n, M4.compose(P, Q, S));
      needles.setColorAt(n, col.setHSL(0.36 + rnd() * 0.05, 0.42 + rnd() * 0.2, 0.13 + rnd() * 0.13 + (side === 2 ? 0.04 : 0)));
      n++;
    }
    blob(t.x, t.z, t.len * 1.25, 9, -Math.atan2(t.dz, t.dx));
  }
  needles.instanceMatrix.needsUpdate = true; needles.instanceColor.needsUpdate = true; needles.receiveShadow = true;
  xmas.add(needles);
  // baubles: glass balls with a brass cap, red and gold in turn along the inner edge, a few more outside
  const capMat = new THREE.MeshStandardMaterial({ color: 0xe2bd62, metalness: 0.9, roughness: 0.3, envMapIntensity: 2.4 });
  const ball = (a, R, r, mat) => {
    const [x, z] = onArc(a, R), g = new THREE.Group(), b = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), mat), cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.2, r * 0.24, r * 0.26, 12), capMat), ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.13, r * 0.035, 6, 14), capMat);
    cap.position.y = r * 1.05; ring.position.y = r * 1.26; b.castShadow = true; g.add(b, cap, ring);
    g.position.set(x, Y + r, z); g.rotation.set((rnd() - 0.5) * 0.9, rnd() * 6, (rnd() - 0.5) * 0.9); xmas.add(g);
    blob(x, z, r * 3, r * 3);
  };
  const glass = (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.16, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.6 });
  const red = glass(0xb3121c), gold = new THREE.MeshPhysicalMaterial({ color: 0xd9a63a, roughness: 0.22, metalness: 0.95, clearcoat: 0.6, envMapIntensity: 2.2 });
  const NB = 13;
  for (let i = 0; i < NB; i++) { const a = -2.02 + i * 4.04 / (NB - 1); ball(a, 51.3 + (i % 2) * 0.8, i % 2 ? 2.5 + rnd() * 0.3 : 3.2 + rnd() * 0.4, i % 2 ? gold : red); }
  for (const [a, r, m] of [[-0.22, 2.8, gold], [0.22, 2.8, gold], [-1.38, 2.9, red], [1.38, 2.9, red]]) ball(a, 62.2, r, m);
  // a string of small lights wound through the twigs
  const pts = [], NP = 42;
  for (let i = 0; i < NP; i++) { const a = -OPEN - 0.04 + i * (2 * OPEN + 0.08) / (NP - 1), [x, z] = onArc(a, 56.5 + (i % 2 ? 3 : -2.6)); pts.push(new THREE.Vector3(x, Y + 3.4 + (i % 2 ? 1.6 : 0.2) + rnd() * 0.6, z)); }
  const curve = new THREE.CatmullRomCurve3(pts), wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 320, 0.07, 5), new THREE.MeshStandardMaterial({ color: 0x16301c, roughness: 0.7 }));
  xmas.add(wire);
  const bulbGeo = new THREE.SphereGeometry(0.42, 10, 8), bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8, fog: false }), NL = 56;
  for (let i = 0; i < NL; i++) {
    const p = curve.getPoint((i + 0.5) / NL), b = new THREE.Mesh(bulbGeo, bulbMat), g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffb45a, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true, opacity: 0.8 }));
    b.position.copy(p).y += 0.35; g.position.copy(b.position); g.scale.setScalar(8);
    g.userData = { f: 0.5 + rnd() * 1.1, ph: rnd() * 6.283 };
    xmas.add(b, g); twinkle.push(g);
  }
  // three more candles: with the one that always stands there, four round the board
  const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg);
  const dishGeo = lathe([[0, 0], [4.6, 0], [5.2, 0.5], [5.4, 1.1], [5.0, 1.1], [4.4, 0.5], [0, 0.45]], 28), waxGeo = lathe([[0, 0], [2.3, 0], [2.3, 7.2], [2.05, 7.6], [1.2, 7.35], [0, 7.2]], 24);
  const waxRed = new THREE.MeshStandardMaterial({ color: 0xa3161c, roughness: 0.55, emissive: 0x5a0a08, emissiveIntensity: 0.6 });
  for (const [x, z] of [[31, -57], [-62, 10], [62, 10]]) {
    const dish = new THREE.Mesh(dishGeo, capMat), wax = new THREE.Mesh(waxGeo, waxRed); dish.position.set(x, Y, z); wax.position.set(x, Y + 0.45, z); dish.castShadow = wax.castShadow = true; dish.receiveShadow = true;
    const fl = new THREE.Sprite(flameSprite.material), halo = new THREE.Sprite(haloSprite.material);
    fl.position.set(x, Y + 10.6, z); halo.position.set(x, Y + 10.2, z); halo.scale.setScalar(46);
    xmas.add(dish, wax, fl, halo); flames.push(fl); blob(x, z, 15, 15);
  }
  // cinnamon stars, a few to the left and to the right: brown underneath, white glaze on top
  const star = new THREE.Shape();
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, r = i % 2 ? 1.25 : 2.7, x = Math.cos(a) * r, y = Math.sin(a) * r; if (i) star.lineTo(x, y); else star.moveTo(x, y); }
  star.closePath();
  const starGeo = new THREE.ExtrudeGeometry(star, { depth: 0.55, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.14, bevelSegments: 2, curveSegments: 1 }).rotateX(-Math.PI / 2);
  const starMats = [new THREE.MeshStandardMaterial({ color: 0xf6efe2, roughness: 0.42 }), new THREE.MeshStandardMaterial({ color: 0x7a4a24, roughness: 0.85 })];
  for (const side of [-1, 1]) for (const [x, z, rot, y, tilt] of [[46, -50, 0.3, 0, 0], [51.4, -47.2, 1.1, 0, 0], [48.5, -48.4, 2.0, 0.62, 0.16]]) {
    const c = new THREE.Mesh(starGeo, starMats); c.position.set(side * x, Y + 0.14 + y, z); c.rotation.set(tilt, rot * side, 0); c.castShadow = true; c.receiveShadow = true; xmas.add(c);
    blob(side * x, z, 7, 7);
  }
  scene.add(xmas);
})();
function applyXmas() {
  xmas.visible = !!settings.xmas;
  if (waxMat) { waxMat.color.set(settings.xmas ? 0xa3161c : 0xf7e8c6); waxMat.emissive.set(settings.xmas ? 0x5a0a08 : 0x8a4a14); }
  const b = $('xmasBtn'); if (b) b.setAttribute('aria-pressed', String(!!settings.xmas));
}

/* ---------- discs: turned and stained wood, the face slightly dished inside a raised rim ---------- */
const discGeo = (() => {
  const R = C.R_DISC, h = C.H_DISC / 2, b = 0.17, dish = 0.1;
  const prof = [new THREE.Vector2(0, -h), new THREE.Vector2(R - b, -h)]
    .concat(arc(R - b, -h + b, b, -Math.PI / 2, 0, 4), arc(R - b, h - b, b, 0, Math.PI / 2, 4), [new THREE.Vector2(R - 0.4, h), new THREE.Vector2(R - 0.52, h - dish), new THREE.Vector2(0, h - dish)]);
  const g = new THREE.LatheGeometry(prof, 48), pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / (2 * R) + 0.5, pos.getZ(i) / (2 * R) + 0.5);       // the stain's grain runs across the face
  g.computeVertexNormals();
  return g;
})();
const discMats = [0, 1].map((o) => new THREE.MeshPhysicalMaterial({ map: discTex[o], roughness: 0.4, clearcoat: 0.85, clearcoatRoughness: 0.18, side: THREE.DoubleSide }));
const meshes = new Map();
function addMesh(d, lift = 0) {
  const m = new THREE.Mesh(discGeo, discMats[d.owner]);
  m.castShadow = m.receiveShadow = true;
  m.position.set(d.x * sg(), restY(d) + lift, d.z * sg());
  const sh = new THREE.Mesh(shadowGeo, shadowMat);               // the dark seam where a disc sits on the wood
  sh.scale.set(C.R_DISC * 2.9, 1, C.R_DISC * 2.9); sh.renderOrder = 1; sh.visible = false;
  m.userData.sh = sh;
  scene.add(m, sh); meshes.set(d.id, m);
  return m;
}
function removeMesh(d) { const m = meshes.get(d.id); if (m) { scene.remove(m, m.userData.sh); meshes.delete(d.id); } }
function restY(d) {
  if (d.st === HOLE) return -C.HOLE_DEPTH + C.H_DISC / 2;
  if (d.st === DITCH) return -C.DITCH_DROP + C.H_DISC / 2;
  return C.H_DISC / 2;
}
const qYaw = new THREE.Quaternion(), qTilt = new THREE.Quaternion(), AX = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function syncMeshes(dt) {
  const sgn = sg();
  if (replay && G.phase !== 'moving') return;      // the real discs wait unseen while the copies run
  for (const d of world.discs) {
    const m = meshes.get(d.id);
    if (!m) continue;
    const a = d.anim, sh = m.userData.sh;
    if (a) {
      sh.visible = false;
      a.t += dt;
      if (a.t < 0) continue;
      const k = clamp(a.t / a.dur, 0, 1), e = k * k * (3 - 2 * k);
      m.position.set(a.fx + (a.tx - a.fx) * e, a.fy + (a.ty - a.fy) * e + a.arc * Math.sin(Math.PI * k), a.fz + (a.tz - a.fz) * e);
      if (a.shrink) m.scale.setScalar(1 - 0.8 * e);
      if (a.spin) m.rotation.x = a.spin * k * 6.2832;
      if (k >= 1) { d.anim = null; m.rotation.set(0, 0, 0); a.done(); }
      continue;
    }
    const ty = restY(d);
    let y = m.position.y;
    if (y > ty + 1e-4) { d.yv = (d.yv || 0) - 700 * dt; y += d.yv * dt; if (y <= ty) { y = ty; d.yv = 0; } }
    else { y = ty; d.yv = 0; }
    m.position.set(d.x * sgn, y, d.z * sgn);
    sh.visible = y - ty < 1.2; sh.position.set(d.x * sgn, ty - C.H_DISC / 2 + 0.02, d.z * sgn);
    qYaw.setFromAxisAngle(UP, -d.a);
    if (d.st === DITCH && y > ty + 0.02) {     // tipping over the edge of the playing surface
      const r = Math.hypot(d.x, d.z) || 1, t = clamp((r - C.R_SURF) / (1.3 * C.R_DISC), 0, 1);
      AX.set(d.z / r * sgn, 0, -d.x / r * sgn);
      qTilt.setFromAxisAngle(AX, Math.sin(Math.PI * t) * 0.5);
      m.quaternion.copy(qTilt).multiply(qYaw);
    } else m.quaternion.copy(qYaw);
  }
}
/* ---------- camera = the player's head. The seat never moves: dragging leans the upper body sideways or changes
   how steeply you look down, pinching leans forward over the board. The lens never changes, so nothing here is a zoom. ---------- */
const EL0 = 0.8, EL_MIN = 0.3, EL_MAX = 1.42;
/* Two poses. FIT is only used to choose the field of view (wide enough to see the whole board from there).
   HOME is how the player sits by default: leaning well in, eyes low over the near edge, head to the left of the line
   through the middle, so the board fills the screen and is seen from the side, as from a chair pulled up to the table.
   (Taken from the view the player set up by hand.) Looking around starts from HOME and returns to it. */
const FIT = [-0.28, 0.8, 0.3], SX0 = -0.45, EL_HOME = 0.3, FW0 = 0.5;
const cs = { zoom: 1, zoomT: 1, hold: 0, shake: 0, sx: SX0, sxT: SX0, el: EL_HOME, elT: EL_HOME, fw: FW0, fwT: FW0, fx: 0, fz: 0, px: 0, pz: 0, pxT: 0, pzT: 0, sq: 0.7, rx: 1, rz: 0 };
/* How far from the middle of the board the eyes may wander, in cm. Sitting back, the board stays the subject of the
   picture; leaning in, the head hangs over the board and may look at anything on it, up to its edge. */
const panMax = (f) => 17 + 13 * f;
const view = { W: 1, H: 1, flick: 200, pxPerCm: 5, T: 0.6, shift: 0 };
/* Which side of the board this screen sits at. The room, the light and the camera stay where they are; for the far
   seat everything on the board is drawn turned by half a turn, which on a round board equals walking round the table.
   toScreen and toBoard do that turn, so the rest of the code thinks in the board's own coordinates. */
let seat = 0;
const sg = () => (seat === 0 ? 1 : -1);
const V3 = new THREE.Vector3(), NDC = new THREE.Vector2(), ray = new THREE.Raycaster();

function toScreen(x, y, z) {
  V3.set(x * sg(), y, z * sg()).project(cam);
  return { x: (V3.x + 1) / 2 * view.W, y: (1 - V3.y) / 2 * view.H };
}
function toBoard(sx, sy, yPlane) {
  NDC.set(sx / view.W * 2 - 1, -(sy / view.H * 2 - 1));
  ray.setFromCamera(NDC, cam);
  const o = ray.ray.origin, d = ray.ray.direction;
  if (d.y > -1e-4) return null;
  const t = (yPlane - o.y) / d.y;
  return { x: (o.x + d.x * t) * sg(), z: (o.z + d.z * t) * sg() };
}
function setPose(ex, ey, ez, tx, tz) { cam.position.set(ex, ey, ez); cam.lookAt(tx, 0, tz); cam.updateMatrixWorld(true); }
/* Once per screen size: choose the lens so that the board fills the screen from the neutral seat. */
/* Where the head is and what it looks at: upright on its arc above the seat, shifted sideways when leaning left or
   right; leaning forward brings it down over the board, close to the spot being looked at. */
function headPose(sx, el, fw, fx, fz, px = 0, pz = 0) {
  const p = headPose0(sx, el, fw, fx, fz), f = fw * fw * (3 - 2 * fw);
  /* Shifting the view: sitting upright only the eyes turn to the new spot; the further the player leans in, the more
     the head goes along, because it hangs over the spot being looked at. The seat itself never moves. */
  p[0] += px * f; p[2] += pz * f; p[3] += px; p[4] += pz;
  return p;
}
function headPose0(sx, el, fw, fx, fz) {
  const u = (el - EL_MIN) / (EL_MAX - EL_MIN);
  const ex = sx * 44, ey = 100 * Math.sin(el) * (1 - 0.06 * sx * sx), ez = 100 * Math.cos(el);
  const f = fw * fw * (3 - 2 * fw);
  const nx = fx + ex * 0.3, ny = 14 + 26 * u, nz = fz + 23 - 11 * u;
  return [ex + (nx - ex) * f, ey + (ny - ey) * f, ez + (nz - ez) * f, sx * 3 + (fx - sx * 3) * f, fz * f];
}
function fitView() {
  const { W, H } = view, portrait = H >= W;
  setPose(...headPose(FIT[0], FIT[1], FIT[2], 0, 0));        // the field of view: wide enough to see the whole board from the FIT pose
  const inv = cam.matrixWorldInverse, fitR = portrait ? C.R_SURF + 1.2 : R_OUT;
  let tx = 0, tyMin = 1e9, tyMax = -1e9;
  for (let i = 0; i < 48; i++) {
    const a = i / 48 * 6.2832, sx = Math.sin(a), cz = Math.cos(a);
    V3.set(sx * fitR, 0, cz * fitR).applyMatrix4(inv);
    tx = Math.max(tx, Math.abs(V3.x / -V3.z));
    for (const y of [RAIL_TOP, TABLE_Y]) {
      V3.set(sx * R_OUT, y, cz * R_OUT).applyMatrix4(inv);
      const Y = V3.y / -V3.z;
      if (Y < tyMin) tyMin = Y;
      if (Y > tyMax) tyMax = Y;
    }
  }
  const bandTop = portrait ? 70 : 12, bandBot = H - view.flick, bandH = Math.max(120, bandBot - bandTop);
  view.T = Math.max(tx / (0.985 * W / H), (tyMax - tyMin) * H / (2 * bandH));
  view.shift = bandBot - (H / 2 - (tyMin / view.T) * H / 2);
  cam.fov = 2 * Math.atan(view.T) * 180 / Math.PI;
  cam.setViewOffset(W, H, 0, -view.shift, W, H);
  const a = toScreen(-10, 0, 0), b = toScreen(10, 0, 0);
  view.pxPerCm = Math.hypot(b.x - a.x, b.y - a.y) / 20;          // flick strength is always measured against this seat view
}
function placeCamera() {
  const { W, H } = view;
  setPose(...headPose(cs.sx, cs.el, cs.fw, cs.fx, cs.fz, cs.px, cs.pz));
  const m = cam.matrixWorld.elements;
  cs.rx = m[0]; cs.rz = m[2]; cs.sq = clamp(m[9], 0.12, 1);
  cam.setViewOffset(W, H, 0, -view.shift, W, H);
  const z = cs.zoom;
  if (z > 1.002 || cs.shake > 0.01) {
    const F = toScreen(0, 0, 0), sh = cs.shake * 9;
    cam.setViewOffset(W, H, F.x - F.x / z + (rand() - 0.5) * sh, -view.shift + F.y - F.y / z + (rand() - 0.5) * sh, W / z, H / z);
  }
}
function resetView() { cs.sxT = SX0; cs.elT = EL_HOME; cs.fwT = FW0; cs.fx = 0; cs.fz = 0; cs.pxT = 0; cs.pzT = 0; }
function layout() {
  view.W = window.innerWidth; view.H = window.innerHeight;
  renderer.setSize(view.W, view.H, false);
  fx.width = Math.round(view.W * DPR); fx.height = Math.round(view.H * DPR);
  view.flick = view.H >= view.W ? clamp(view.H * 0.24, 150, 260) : clamp(view.H * 0.18, 56, 140);
  fitView();
  placeCamera();
}
window.addEventListener('resize', layout);
document.addEventListener('fullscreenchange', () => { layout(); setFullIcon(); });
document.addEventListener('webkitfullscreenchange', () => { layout(); setFullIcon(); });

/* ---------- sound: wood, computed in sound.js; here it is played and arranged ---------- */
const tuneOf = (id) => 0.965 + ((id * 0.61803) % 1) * 0.07;      // every disc knocks at its own, slightly different pitch
const snd = {
  ctx: null, out: null, raw: null, bank: null, noiseBuf: null, slideG: null, slideF: null, amb: 0, voices: 0, pick: 0, last: new Map(),
  prepare() { if (!this.raw && window.CrokSound) this.raw = window.CrokSound.build(window.CrokSound.RATE); },
  init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || this.ctx || !window.CrokSound) return;
    this.prepare();
    let ctx;
    try { ctx = new AC(); } catch (e) { return; }
    this.ctx = ctx;
    const mk = (chs, rate) => { const b = ctx.createBuffer(chs.length, chs[0].length, rate); chs.forEach((c, i) => b.getChannelData(i).set(c)); return b; };
    this.bank = {};
    for (const n in this.raw) this.bank[n] = this.raw[n].map((vs) => vs.map((x) => mk([x], window.CrokSound.RATE)));
    const comp = ctx.createDynamicsCompressor();                   // only catches the peaks when many discs knock at once
    comp.threshold.value = -9; comp.knee.value = 6; comp.ratio.value = 4; comp.attack.value = 0.002; comp.release.value = 0.12;
    comp.connect(ctx.destination);
    this.out = ctx.createGain(); this.out.gain.value = settings.sound ? 1 : 0; this.out.connect(comp);
    const conv = ctx.createConvolver(); conv.buffer = mk(window.CrokSound.room(ctx.sampleRate), ctx.sampleRate);
    const wet = ctx.createGain(); wet.gain.value = 0.1;
    this.out.connect(conv); conv.connect(wet); wet.connect(comp);
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), ch = nb.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = rand() * 2 - 1;
    this.noiseBuf = nb;
    const src = ctx.createBufferSource(); src.buffer = nb; src.loop = true;     // lacquered wood sliding over waxed wood: a soft hiss
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 0.45; this.slideF = bp;
    this.slideG = ctx.createGain(); this.slideG.gain.value = 0;
    src.connect(bp); bp.connect(this.slideG); this.slideG.connect(this.out); src.start();
  },
  resume() {
    if (!this.ctx) this.init();
    if (this.ctx && this.ctx.state === 'suspended') { const p = this.ctx.resume(); if (p && p.catch) p.catch(() => {}); }
  },
  setOn(on) { if (this.out) this.out.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.02); },
  /* one recorded-like sound: name, strength layer, loudness, pitch, position left/right, delay */
  play(name, o = {}) {
    const ctx = this.ctx, g = o.gain === undefined ? 1 : o.gain;
    if (!ctx || !this.bank || g < 0.004 || (this.voices > 24 && g < 0.3)) return;
    const layers = this.bank[name], vs = layers[Math.min(layers.length - 1, o.layer || 0)];
    this.pick = (this.pick + 1 + Math.floor(rand() * (vs.length - 1))) % vs.length;          // never the same take twice in a row
    const src = ctx.createBufferSource(), gn = ctx.createGain();
    src.buffer = vs[this.pick % vs.length];
    src.playbackRate.value = (o.rate || 1) * (0.985 + rand() * 0.03);
    gn.gain.value = g; src.connect(gn);
    let node = gn;
    if (o.pan && ctx.createStereoPanner) { const pn = ctx.createStereoPanner(); pn.pan.value = clamp(o.pan, -1, 1); gn.connect(pn); node = pn; }
    node.connect(this.out);
    this.voices++; src.onended = () => { this.voices--; };
    src.start(ctx.currentTime + Math.max(0, o.at || 0));
  },
  layer(v, soft, hard) { return v < soft ? 0 : v < hard ? 1 : 2; },
  lvl(v, ref) { return Math.pow(clamp(v / ref, 0, 1), 0.8); },
  /* All knocks of one frame, arranged: the same two things touching again right away count once, the strongest come
     first, a pile hit at the same instant is fanned out over a few thousandths of a second (as it is on a real board),
     and the more there are, the less each one adds, so a break-up of five discs is fuller but not five times as loud. */
  knocks(list) {
    if (!this.ctx || !list.length) return;
    const now = this.ctx.currentTime, keep = [];
    for (const k of list) {
      const l = this.last.get(k.key);
      if (l && now + k.at - l.t < 0.04 && k.v < l.v * 1.5) continue;
      this.last.set(k.key, { t: now + k.at, v: k.v }); keep.push(k);
    }
    if (this.last.size > 300) this.last.clear();
    keep.sort((a, b) => b.v - a.v);
    const top = keep.slice(0, 7).sort((a, b) => a.at - b.at), duck = 1 / Math.sqrt(1 + 0.3 * (top.length - 1));
    let prev = -1;
    for (const k of top) {
      let at = k.at;
      if (at < prev + 0.0015) at = prev + 0.002 + rand() * 0.003;
      prev = at;
      const base = k.name === 'clack' ? 0.9 : k.name === 'peg' ? 0.85 : 0.7;
      this.play(k.name, { layer: this.layer(k.v, 30, 110), gain: base * this.lvl(k.v, 220) * duck, rate: k.tune, pan: k.pan, at });
    }
  },
  flick(v) { this.play('flick', { layer: this.layer(v, 70, 160), gain: 0.3 + 0.6 * this.lvl(v, DISC_MAX) }); },
  place() { this.play('place', { gain: 0.4 }); },
  fail() { this.play('place', { gain: 0.28, rate: 0.72 }); },
  ditch(v, at, pan) { this.play('ditch', { layer: this.layer(v, 40, 120), gain: 0.4 + 0.5 * this.lvl(v, 200), at, pan }); },
  hole(at) { this.play('hole', { gain: 0.95, at }); },
  rim(at) { this.play('rim', { gain: 0.55, at }); },
  bar(rate, at, gain) { this.play('bar', { rate, at, gain }); },
  twenty(n) { const up = Math.pow(1.122, Math.min(n - 1, 5)); [1, 1.25, 1.5, 2].forEach((r, i) => this.bar(r * up, 0.22 + i * 0.085, 0.24)); this.bar(2.5 * up, 0.6, 0.15); },
  near() { this.bar(1, 0, 0.12); this.bar(0.84, 0.13, 0.12); },
  pop() { this.bar(2, 0, 0.11); },
  ui() { this.play('clack', { layer: 0, gain: 0.14, rate: 1.2 }); },
  slide(level, speed = 0) {
    if (!this.slideG) return;
    this.slideG.gain.setTargetAtTime(level, this.ctx.currentTime, 0.04);
    this.slideF.frequency.setTargetAtTime(2200 + Math.min(speed, 300) * 8, this.ctx.currentTime, 0.06);
  },
  ambient(dt) {                         // the candle crackles now and then
    const ctx = this.ctx;
    if (!ctx || !settings.sound) return;
    this.amb -= dt;
    if (this.amb > 0) return;
    this.amb = 0.2 + rand() * 1.2;
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), dur = 0.012 + rand() * 0.02;
    src.buffer = this.noiseBuf; f.type = 'highpass'; f.frequency.value = 1500 + rand() * 2500;
    g.gain.setValueAtTime(0.01 + rand() * 0.02, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    src.connect(f); f.connect(g); g.connect(this.out);
    src.start(ctx.currentTime, rand() * 1.5); src.stop(ctx.currentTime + dur + 0.03);
  }
};
const buzz = (ms) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* not supported */ } };

/* ---------- state: endless flick practice ---------- */
const G = { mode: 'flick', phase: 'wait', aimDisc: null, phi: 0, phis: [0, 0], movingT: 0, ts: 1, tsT: 1, hitStop: 0, slow: 0, tw: 0, shots: 0, streak: 0, shooter: 0, demo: false, paused: false };
let world = K.makeWorld();
const timers = [];
const after = (sec, fn) => timers.push({ t: sec, fn });
const labels = [];
function addLabel(text, cls, x, y, z, ttl) {
  const el = document.createElement('span');
  el.textContent = text; if (cls) el.className = cls;
  $('labels').appendChild(el);
  const l = { el, x, y, z };
  labels.push(l); placeLabel(l);
  setTimeout(() => { el.remove(); const i = labels.indexOf(l); if (i >= 0) labels.splice(i, 1); }, ttl * 1000);
}
function placeLabel(l) { const s = toScreen(l.x, l.y, l.z); l.el.style.left = s.x + 'px'; l.el.style.top = s.y + 'px'; }
const pop = (text, cls, x, z, ttl = 1.1) => addLabel(text, 'fly ' + cls, x, C.H_DISC, z, ttl);

/* ---------- drawn over the 3D view: dust in the ditch and confetti for a 20. Nothing marks the disc or shows where a flick will go. ---------- */
const parts = [], fxRings = [];
let flashA = 0, ping = null;
function burst(x, y, n, o) {
  for (let i = 0; i < n && parts.length < 420; i++) {
    const a = rand() * 6.2832, sp = o.sp * (0.35 + rand());
    parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * (o.flat ? cs.sq : 1) - (o.up || 0) * (0.5 + rand()), g: o.g || 0, drag: o.drag || 2.5,
      t: 0, max: o.life * (0.6 + rand() * 0.7), size: o.size * (0.6 + rand() * 0.8), col: o.cols[(rand() * o.cols.length) | 0], kind: o.kind || 'spark', rot: rand() * 6, vr: (rand() - 0.5) * 16 });
  }
}
function ringAt(x, z, rCm, col, dur = 0.5, w = 4) { fxRings.push({ x, z, r: rCm, col, dur, w, t: 0 }); }
const CONF = ['255,201,74', '76,155,255', '255,100,85', '255,243,220', '120,220,150'];
function confettiFrom(x, z, n) { const s = toScreen(x, 1, z); burst(s.x, s.y, n, { sp: 330, up: 380, g: 900, drag: 1.2, life: 1.7, size: 7, cols: CONF, kind: 'conf' }); }
function dustAt(x, z) { const s = toScreen(x, 0, z); burst(s.x, s.y, 9, { sp: 55, up: 30, life: 0.7, size: 9, cols: ['200,160,110', '150,110,70'], kind: 'dust', flat: true }); }
function projR(x, z, r) {
  const s = toScreen(x, C.H_DISC, z), p = toScreen(x + r * cs.rx * sg(), C.H_DISC, z + r * cs.rz * sg());
  const rx = Math.hypot(p.x - s.x, p.y - s.y);
  return { x: s.x, y: s.y, rx, ry: rx * cs.sq };
}
function drawFx(dt) {
  fxc.setTransform(DPR, 0, 0, DPR, 0, 0);
  fxc.clearRect(0, 0, view.W, view.H);
  const now = performance.now();
  if (mineDisc() && G.mode === 'aim') {      // while aligning: the stretch of line the disc can slide along
    fxc.beginPath();
    for (let a = -45; a <= 45; a += 5) { const b = K.shotPos(G.aimDisc.owner, a * Math.PI / 180), q = toScreen(b.x, 0.05, b.z); if (a === -45) fxc.moveTo(q.x, q.y); else fxc.lineTo(q.x, q.y); }
    fxc.strokeStyle = 'rgba(255,243,220,.3)'; fxc.lineWidth = 6; fxc.lineCap = 'round'; fxc.stroke();
  }
  fxc.lineCap = 'round';
  for (let i = fxRings.length - 1; i >= 0; i--) {
    const r = fxRings[i]; r.t += dt;
    const k = r.t / r.dur;
    if (k >= 1) { fxRings.splice(i, 1); continue; }
    const e = projR(r.x, r.z, r.r * (0.25 + 0.75 * (1 - (1 - k) * (1 - k))));
    fxc.strokeStyle = 'rgba(' + r.col + ',' + (0.9 * (1 - k)).toFixed(3) + ')'; fxc.lineWidth = r.w * (1 - k) + 1;
    fxc.beginPath(); fxc.ellipse(e.x, e.y, e.rx, e.ry, 0, 0, 6.2832); fxc.stroke();
  }
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.t += dt;
    if (p.t >= p.max || p.y > view.H + 40) { parts.splice(i, 1); continue; }
    const dr = Math.exp(-p.drag * dt);
    p.vx *= dr; p.vy = p.vy * dr + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    const k = p.t / p.max;
    if (p.kind === 'spark') {
      fxc.globalCompositeOperation = 'lighter';
      fxc.fillStyle = 'rgba(' + p.col + ',' + (1 - k).toFixed(3) + ')';
      fxc.beginPath(); fxc.arc(p.x, p.y, p.size * (1 - 0.6 * k), 0, 6.2832); fxc.fill();
    } else if (p.kind === 'dust') {
      fxc.globalCompositeOperation = 'source-over';
      fxc.fillStyle = 'rgba(' + p.col + ',' + (0.3 * (1 - k)).toFixed(3) + ')';
      fxc.beginPath(); fxc.arc(p.x, p.y, p.size * (0.5 + k), 0, 6.2832); fxc.fill();
    } else {
      fxc.globalCompositeOperation = 'source-over';
      fxc.save(); fxc.translate(p.x, p.y); fxc.rotate(p.rot); fxc.scale(1, Math.cos(p.rot * 1.7));
      fxc.fillStyle = 'rgba(' + p.col + ',' + Math.min(1, 3 * (1 - k)).toFixed(3) + ')';
      fxc.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66); fxc.restore();
    }
  }
  fxc.globalCompositeOperation = 'source-over';
  if (ping) {
    const k = (now - ping.t) / 320;
    if (k >= 1) ping = null;
    else { fxc.strokeStyle = 'rgba(' + GOLD + ',' + (0.85 * (1 - k)).toFixed(3) + ')'; fxc.lineWidth = 4; fxc.beginPath(); fxc.arc(ping.x, ping.y, 10 + 40 * k, 0, 6.2832); fxc.stroke(); }
  }
  if (flashA > 0.01) { fxc.fillStyle = 'rgba(255,225,150,' + flashA.toFixed(3) + ')'; fxc.fillRect(0, 0, view.W, view.H); flashA *= Math.exp(-dt * 7); }
}

/* ---------- HUD ---------- */
function banner(html, dur = 1.5) {
  const b = $('banner');
  b.innerHTML = html; b.style.setProperty('--bd', dur + 's');
  b.className = ''; void b.offsetWidth; b.className = 'show';
}
let toastTimer = 0;
function toast(msg, dur = 2.6) { const t = $('toast'); t.textContent = msg; t.className = 'show'; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = ''; }, dur * 1000); }
function hud() { $('nTw').textContent = G.tw; $('nShots').textContent = G.shots; $('nStreak').textContent = G.streak; }

/* ---------- practice flow: a fresh disc after every shot ---------- */
function spawnAim(owner, at) {
  const phi = K.freePhi(world, owner, at || 0, null), q = K.shotPos(owner, phi);
  const d = K.addDisc(world, owner, q.x, q.z);
  d.phi = phi; G.aimDisc = d;
  addMesh(d, 2.6);
  G.phase = 'aim';
  snd.place();
  return d;
}
function nextDisc() { if (M) return; if (T && T.setup) { const f = T.setup; T.setup = null; f(); } spawnAim(0, G.phi); if (T) T.phi0 = G.aimDisc.phi; if (!G.cued) { G.cued = true; cue('Schnipsen', 0); } }
let cueTimer = 0;
function cue(text, owner) {                   // a finger flicking a disc, shown briefly at the top: your move
  const el = $('cue');
  $('cueText').textContent = text;
  el.style.setProperty('--cue', owner ? '#ff6455' : '#4c9bff');
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(cueTimer); cueTimer = setTimeout(() => el.classList.remove('show'), 2300);
}
function setPhi(d, phi) {
  const f = K.freePhi(world, d.owner, phi, d), q = K.shotPos(d.owner, f);
  d.phi = f; d.x = q.x; d.z = q.z;
}
const phiAt = (b, owner) => { let a = Math.atan2(b.x, b.z) - (owner ? Math.PI : 0); while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
function launch(d, vx, vz, w = 0, fromNet = false) {
  const sp = Math.hypot(vx, vz);
  d.vx = vx; d.vz = vz; d.w = w;
  if (M && M.mode === 'online' && !fromNet) net.sendShot(d);
  keepShot(d);
  K.beginShot(world, d);
  G.shots++; G.phi = d.phi; G.phis[d.owner] = d.phi;
  G.aimDisc = null; G.phase = 'moving'; G.movingT = 0;
  snd.flick(sp); buzz(Math.round(6 + 22 * clamp(sp / DISC_MAX, 0, 1)));
  hud();
}
/* ---------- replay of the last shot ----------
   Every shot is noted as it starts: where each disc lay and how the shooter was struck. The physics gives the same
   result for the same start, so a replay is the shot simply run again, on copies of the discs, at half speed, while the
   real discs wait unseen. On one phone a tap starts it. On two phones one asks and the other has to agree within
   RP_WINDOW; then it runs on both. The question travels as a short tag in what each phone tells the other anyway. */
const RP_WINDOW = 10000;
let lastShot = null, replay = null, rpOut = null, rpIn = null, rpSeen = null;
const rpDone = new Set();
function keepShot(d) {
  lastShot = { key: (M ? M.id + '.' + (d.uid || 0) : 'p.' + G.shots), discs: world.discs.filter((x) => x.st !== GONE).map((x) => ({ o: x.owner, x: x.x, z: x.z, a: x.a, st: x.st, vx: x.vx, vz: x.vz, w: x.w, me: x === d })) };
  rpOut = rpIn = null; $('rpChip').hidden = true;
  if (M && M.mode === 'online') net.set({ rp: null });
}
const canReplay = () => !!lastShot && !replay && G.phase === 'aim' && (!M || M.phase === 'play') && !T;
function askReplay() {
  if (!canReplay()) return;
  if (!M || M.mode !== 'online') return startReplay();
  if (rpIn && performance.now() - rpIn.at < RP_WINDOW) return agreeReplay();          // the other one asked first: this tap is the yes
  if (!net.opp) return toast('Gegner nicht verbunden.', 2);
  rpOut = { rid: lastShot.key + ':' + Math.floor(Math.random() * 1e6), at: performance.now() };
  net.set({ rp: rpOut.rid });
  toast('Wiederholung angefragt. Der Gegner muss zustimmen.', 2.6);
}
function agreeReplay() {
  if (!rpIn || !canReplay() || performance.now() - rpIn.at > RP_WINDOW) return;
  net.set({ rp: rpIn.rid });                                   // saying the same tag back is the yes
  rpDone.add(rpIn.rid); rpIn = null; startReplay();
}
function heardReplay(tag) {                    // what the other phone says about replays, each change seen once
  if (tag === rpSeen) return;
  rpSeen = tag;
  if (typeof tag !== 'string' || tag.length > 40 || !lastShot || tag.indexOf(lastShot.key + ':') !== 0 || rpDone.has(tag)) return;
  if (rpOut && tag === rpOut.rid) { if (performance.now() - rpOut.at < RP_WINDOW && canReplay()) { rpDone.add(tag); rpOut = null; startReplay(); } return; }
  rpIn = { rid: tag, at: performance.now() };
}
function startReplay() {
  if (!lastShot || replay) return;
  const w = K.makeWorld(), ms = [];
  for (const q of lastShot.discs) {
    const d = K.addDisc(w, q.o, q.x, q.z); d.a = q.a; d.st = q.st;
    if (q.me) { d.vx = q.vx; d.vz = q.vz; d.w = q.w; K.beginShot(w, d); }
    const m = new THREE.Mesh(discGeo, discMats[q.o]); m.castShadow = m.receiveShadow = true; m.position.y = restY(d); scene.add(m); ms.push([d, m]);
  }
  for (const m of meshes.values()) { m.visible = false; m.userData.sh.visible = false; }
  replay = { w, ms, t: 0, rest: 0 };
  rpOut = rpIn = null; $('rpChip').hidden = true; $('rpTag').hidden = false;
  stepReplay(0);
}
function stepReplay(dt) {
  const r = replay, sgn = sg();
  r.t += dt;
  if (r.t > 0.6) { K.advance(r.w, dt * 0.5); drainEvents(dt * 0.5, r.w, true); if (K.atRest(r.w)) r.rest += dt; }       // a breath first, then the shot at half speed
  for (const [d, m] of r.ms) {
    m.position.set(d.x * sgn, m.position.y + (restY(d) - m.position.y) * Math.min(1, dt * 12), d.z * sgn);
    qYaw.setFromAxisAngle(UP, -d.a); m.quaternion.copy(qYaw);
  }
  if (r.rest > 1.2 || r.t > 16) endReplay();
}
function endReplay() {
  if (!replay) return;
  for (const [, m] of replay.ms) scene.remove(m);
  for (const m of meshes.values()) m.visible = true;
  replay = null; $('rpTag').hidden = true;
}
function replayUi(now) {                       // once a frame: what of all this is on screen
  const btn = $('btnReplay'), chip = $('rpChip'), can = canReplay();
  if (btn.hidden === can) btn.hidden = !can;
  if (rpOut && now - rpOut.at > RP_WINDOW) { rpOut = null; toast('Keine Zustimmung zur Wiederholung.', 2.2); }
  if (rpIn && (now - rpIn.at > RP_WINDOW || !can)) rpIn = null;
  const waiting = !!rpOut; if ((btn.getAttribute('aria-pressed') === 'true') !== waiting) btn.setAttribute('aria-pressed', String(waiting));
  if (chip.hidden === !!rpIn) chip.hidden = !rpIn;
  if (rpIn) { const left = Math.ceil((RP_WINDOW - (now - rpIn.at)) / 1000), txt = 'Wiederholung ansehen? · ' + left; if (chip.textContent !== txt) chip.textContent = txt; }
}

function freeDitchSpot(ang) {
  const rr = (C.R_SURF + C.R_DITCH) / 2;
  for (let k = 0; k < 80; k++) {
    const a = ang + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.095, x = Math.sin(a) * rr, z = Math.cos(a) * rr;
    let ok = true;
    for (const o of world.discs) {
      const an = o.anim && o.anim.ditch, ox = an ? o.anim.bx : o.x, oz = an ? o.anim.bz : o.z;
      if ((o.st === DITCH || an) && Math.hypot(ox - x, oz - z) < 2 * C.R_DISC + 0.15) { ok = false; break; }
    }
    if (ok) return { x, z };
  }
  return { x: Math.sin(ang) * rr, z: Math.cos(ang) * rr };
}
function toDitch(d) {
  const m = meshes.get(d.id), r = Math.hypot(d.x, d.z);
  const s = freeDitchSpot(r > 3 ? Math.atan2(d.x, d.z) : (rand() - 0.5) * 0.8);
  d.st = GONE;
  d.anim = { t: 0, dur: 0.5, fx: m.position.x, fy: m.position.y, fz: m.position.z, tx: s.x * sg(), ty: -C.DITCH_DROP + C.H_DISC / 2, tz: s.z * sg(), bx: s.x, bz: s.z, arc: 3.2, ditch: true,
    done: () => { d.x = s.x; d.z = s.z; d.st = DITCH; d.out = true; snd.ditch(50, 0, panOf(s.x, s.z)); dustAt(s.x, s.z); } };
}
function flyOut(d, delay) {
  const m = meshes.get(d.id);
  d.st = GONE;
  d.anim = { t: -delay, dur: 0.8, fx: m.position.x, fy: m.position.y, fz: m.position.z, tx: d.owner === seat ? -22 : 22, ty: 6, tz: d.owner === seat ? 62 : -62, arc: 16, shrink: true, spin: 2, done: () => removeMesh(d) };
}
function settle() { if (M) matchSettle(); else practiceSettle(); }
function practiceSettle() {
  G.phase = 'wait';
  snd.slide(0);
  const sd = world.shot.disc, sdIn20 = sd.st === HOLE;
  let delay = 0.3, scored = 0;
  for (const d of world.discs) {
    if (d.st === HOLE) { scored++; flyOut(d, 0.25); }
    else if (d.st === BOARD && (d.out || (d.isShot && !d.left))) { pop('Raus', 'sad', d.x, d.z); toDitch(d); delay = 0.7; }
  }
  if (scored) {
    G.tw += scored; G.streak++;
    banner(G.streak >= 3 ? G.streak + '× 20!' : G.streak === 2 ? 'Doppel-20!' : '20!');
    snd.twenty(G.streak); buzz([14, 40, 14, 40, 30]);
    confettiFrom(0, 0, 50); delay = 1.3;
  } else {
    G.streak = 0;
    if (sd.st === BOARD) {
      const v = K.zoneValue(sd);
      if (v) { pop('+' + v, 'p0', sd.x, sd.z); snd.pop(); }
      if (Math.hypot(sd.x, sd.z) < 5.5) after(0.2, () => { pop('Knapp!', '', 0, -3, 1.2); snd.near(); });
    }
  }
  if (T) tutShot({ hitOpp: !!world.shot.hitOpp, in20: sdIn20, zone: sd.st === BOARD ? K.zoneValue(sd) : 0 });
  for (const d of world.discs) { d.chain = false; d.isShot = false; d.out = d.st === DITCH; }
  world.shot = null;
  // keep the board playable: the oldest discs make room
  const on = world.discs.filter((d) => d.st === BOARD);
  for (let i = 0; i < on.length - 8; i++) toDitch(on[i]);
  const dit = world.discs.filter((d) => d.st === DITCH);
  for (let i = 0; i < dit.length - 12; i++) { dit[i].st = GONE; removeMesh(dit[i]); }
  world.discs = world.discs.filter((d) => d.st !== GONE || d.anim);
  hud();
  after(delay, nextDisc);
}
function clearBoard() { if (M) return; wipeBoard(); after(0.15, nextDisc); }
/* ---------- a match: 8 discs each per round, shots in turn, 4 rounds ----------
   M is the running match (null while practising). Everything both players must agree on lives in it and in the list of
   discs on the board; packState() turns that into the one object the two phones exchange. */
const ROUNDS = 4, DISCS = 8;
let M = null;
const r4 = (v) => Math.round(v * 1e4) / 1e4;
const byUid = (u) => world.discs.find((d) => d.uid === u && d.st !== GONE);
const nameOf = (s) => (M.mode === 'online' ? (s === seat ? 'Du' : 'Gegner') : s === 0 ? 'Blau' : 'Rot');
const mineDisc = () => G.phase === 'aim' && !!G.aimDisc && (!M || (M.phase === 'play' && G.aimDisc.owner === seat));
const OVS = ['menu', 'lobby', 'pass', 'round', 'help', 'hist'];
function openOv(id) { for (const o of OVS) $(o).classList.toggle('open', o === id); }
const closeOv = () => openOv(null);
const lockSliders = (on) => { $('mu').disabled = on; $('rest').disabled = on; };

function wipeBoard() {
  endReplay(); lastShot = null; rpOut = rpIn = null;          // a cleared board has no last shot
  for (const d of world.discs) removeMesh(d);
  timers.length = 0;
  world = K.makeWorld(); G.aimDisc = null; G.phase = 'wait';
  ptr.id = null; ptr.mode = null;
  snd.slide(0);
}
function newMatch(mode, extra) {
  M = Object.assign({ mode, id: Math.random().toString(36).slice(2, 10), v: 0, round: 1, first: 0, starter: 0, turn: 0, left: [DISCS, DISCS], tw: [0, 0], pts: [0, 0],
    phase: 'play', sum: null, res: null, seats: null, phys: [settings.mu, settings.e], waitT: 0, won: [] }, extra);
  return M;
}
function enterMatch() {
  $('app').classList.add('match'); $('count').hidden = true; $('score').hidden = false; $('btnClear').parentNode.hidden = true;
  closeOv();
  K.setParams({ mu: M.phys[0] / 100, e: M.phys[1] / 100 }); lockSliders(M.mode === 'online');
  scoreHud();
}
function leaveMatch() {
  tutEnd(false);
  if (M && M.mode === 'online') net.leave();
  M = null; seat = 0;
  $('app').classList.remove('match'); $('count').hidden = false; $('score').hidden = true; $('turn').hidden = true; $('btnClear').parentNode.hidden = false;
  applyPhysics(); lockSliders(false);
}
/* The score at a glance, in three lines. Per player: discs still to play, what is safe in the hole (green), and large
   the number that decides the round, hole and board together as if the round ended now. Below: who leads by how much.
   Above: the round, and one point per round coloured by who won it. */
const lastTot = [-1, -1];
/* The match is counted in rounds won. Inside, a won round is 2 points and a drawn one 1 for each, so half the points
   is the number of rounds, with a drawn round as a half. */
const inRounds = (p) => (p % 2 ? (p > 1 ? (p - 1) / 2 : '') + '½' : String(p / 2));
function scoreHud() {
  if (!M) return;
  const board = K.boardScore(world), tot = [0, 1].map((s) => board[s] + 20 * M.tw[s]), play = M.phase === 'play';
  $('scRound').textContent = M.phase === 'matchEnd' ? 'Ende' : 'Runde ' + M.round + '/' + ROUNDS;
  const pips = $('scPips'), done = play ? M.round - 1 : M.round;
  pips.textContent = '';
  if (M.won.length === done) for (let k = 0; k < ROUNDS; k++) { const i = document.createElement('i'); i.className = 'pip' + (k < done ? ' w' + M.won[k] : k === done && play ? ' now' : ''); pips.append(i); }
  else pips.textContent = inRounds(M.pts[0]) + ' : ' + inRounds(M.pts[1]);      // joined a match whose earlier rounds this phone did not see
  pips.setAttribute('aria-label', 'Gewonnene Runden: ' + nameOf(0) + ' ' + inRounds(M.pts[0]) + ', ' + nameOf(1) + ' ' + inRounds(M.pts[1]));
  for (const s of [0, 1]) {
    const r = $('scRow' + s), b = r.querySelector('.tot'), safe = r.querySelector('.safe');
    r.querySelector('.nm').textContent = nameOf(s);
    $('scLeft' + s).textContent = M.left[s]; r.querySelector('.lf').style.visibility = play ? '' : 'hidden';
    safe.querySelector('b').textContent = 20 * M.tw[s]; safe.style.visibility = M.tw[s] ? '' : 'hidden';
    b.textContent = tot[s]; b.classList.toggle('long', tot[s] >= 100);
    if (lastTot[s] >= 0 && lastTot[s] !== tot[s]) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
    lastTot[s] = tot[s];
    r.classList.toggle('on', play && M.turn === s);
    r.classList.toggle('ahead', tot[s] > tot[1 - s]);
  }
  const d = tot[0] - tot[1], w = d > 0 ? 0 : 1, lead = $('scLead'), gone = M.mode === 'online' && !net.opp;
  lead.textContent = gone ? 'Gegner nicht verbunden' : d === 0 ? 'Gleichstand' : nameOf(w) + (M.mode === 'online' && w === seat ? ' führst' : ' führt') + ' mit ' + Math.abs(d);
  lead.className = gone ? 'warn' : '';
  /* Whose turn: the marked row says it, and the cue at the start of an own turn. A line of its own only while waiting
     for the other phone. */
  const t = $('turn'), mine = M.mode === 'local' || M.turn === seat;
  t.hidden = !play || mine;
  t.textContent = net.opp ? 'Gegner ist dran' : 'Gegner nicht verbunden';
  t.classList.toggle('me', false);
}
function beginTurn() {
  if (!M || M.phase !== 'play' || G.phase === 'moving' || G.aimDisc) return;
  if (M.mode === 'local' && seat !== M.turn) { $('passTitle').textContent = nameOf(M.turn) + ' ist dran'; openOv('pass'); scoreHud(); return; }
  const own = M.mode === 'local' || M.turn === seat;
  const d = spawnAim(M.turn, own ? G.phis[M.turn] : net.oppAim);
  d.uid = (M.round - 1) * 2 * DISCS + (2 * DISCS - M.left[0] - M.left[1]) + 1;
  scoreHud();
  if (own) { if (G.mode !== 'flick') setMode('flick'); cue(M.mode === 'local' ? nameOf(M.turn) + ' ist dran' : 'Du bist dran', M.turn); }
  if (M.mode === 'online') { if (own) net.set({ aim: d.phi }); else net.checkShot(); }
}
function matchSettle() {
  G.phase = 'wait'; snd.slide(0);
  if (M.mode === 'online' && world.shot.shooter !== seat) { M.waitT = 0; net.tryAdopt(); return; }      // the shooter's board decides
  resolveHere();
}
function resolveHere() {
  const res = K.resolve(world), u = (d) => d.uid;
  conclude({ v: M.v, s: res.shooter, valid: res.valid, reason: res.reason, scored: res.scored.map(u), foul: res.foul.map(u), line: res.line.map(u) }, null);
}
/* The shooter's phone has decided where everything came to rest; make this board agree before the result is shown. */
function alignBoard(list, sum) {
  const gone = new Set([...sum.scored, ...sum.foul, ...sum.line]), keep = new Set();
  for (const [u, o, x, z] of list) {
    keep.add(u);
    let d = byUid(u);
    if (!d) { d = K.addDisc(world, o, x, z); d.uid = u; addMesh(d); net.dev = 99; }
    else net.dev = Math.max(net.dev, d.st === BOARD ? Math.hypot(d.x - x, d.z - z) : 99);       // how far this board's own run was off
    d.st = BOARD; d.x = x; d.z = z; d.vx = d.vz = d.w = 0;
  }
  for (const d of world.discs) if ((d.st === BOARD || d.st === HOLE) && !keep.has(d.uid) && !gone.has(d.uid)) { toDitch(d); net.dev = 99; }
}
/* One shot is over. sum says what the rules made of it; st is the shooter's full state when it came over the wire. */
function conclude(sum, st) {
  world.shot = null;
  if (st) alignBoard(st.discs, sum);
  let delay = 0.45, n20 = 0;
  for (const u of sum.scored) { const d = byUid(u); if (!d) continue; M.tw[d.owner]++; n20++; flyOut(d, 0.25); }
  for (const u of sum.foul) { const d = byUid(u); if (d) toDitch(d); }
  for (const u of sum.line) { const d = byUid(u); if (d) { pop('Raus', 'sad', d.x, d.z); toDitch(d); delay = 0.8; } }
  if (!sum.valid) {
    toast(sum.reason === 'nohit' ? 'Ungültig: kein gegnerischer Stein getroffen. Der Stein kommt vom Brett.' : 'Ungültig: Der Stein muss im 15er-Feld liegen bleiben. Er kommt vom Brett.', 3.6);
    snd.fail(); delay = 0.9;
  }
  if (n20) { banner(n20 > 1 ? n20 + '× 20!' : '20!'); snd.twenty(1); buzz([14, 40, 14, 40, 30]); confettiFrom(0, 0, 40); delay = 1.3; }
  for (const d of world.discs) {
    d.chain = false; d.isShot = false; d.out = d.st === DITCH;
    if (d.st === BOARD) { d.x = r4(d.x); d.z = r4(d.z); d.vx = d.vz = d.w = 0; }      // both phones continue from exactly the same numbers
  }
  world.discs = world.discs.filter((d) => d.st !== GONE || d.anim);
  world.discs.sort((a, b) => (a.uid || 0) - (b.uid || 0));
  M.left[sum.s] = Math.max(0, M.left[sum.s] - 1); M.turn = 1 - sum.s; M.sum = sum; M.v++;
  if (M.left[0] + M.left[1] === 0) finishRound();
  if (st) Object.assign(M, { v: st.v, round: st.round, starter: st.starter, turn: st.turn, left: st.left.slice(), tw: st.tw.slice(), pts: st.pts.slice(), phase: st.phase, res: st.res });
  if (M.mode === 'online') net.publish();
  scoreHud();
  if (M.phase === 'play') after(delay, beginTurn); else after(delay + 0.5, showRound);
}
function finishRound() {
  const board = K.boardScore(world), tot = [board[0] + 20 * M.tw[0], board[1] + 20 * M.tw[1]];
  const add = tot[0] > tot[1] ? [2, 0] : tot[1] > tot[0] ? [0, 2] : [1, 1];
  M.pts[0] += add[0]; M.pts[1] += add[1];
  M.won[M.round - 1] = tot[0] > tot[1] ? 0 : tot[1] > tot[0] ? 1 : 2;      // who took this round (2 = drawn)
  M.res = { board, tw: M.tw.slice(), tot, add };
  M.phase = M.round >= ROUNDS ? 'matchEnd' : 'roundEnd';
}
function showRound() {
  if (!M || M.phase === 'play' || !M.res) return;
  histRound();
  const r = M.res, end = M.phase === 'matchEnd', w = r.add[0] === r.add[1] ? -1 : r.add[0] > r.add[1] ? 0 : 1;
  const verb = (s) => (M.mode === 'online' && s === seat ? 'gewinnst' : 'gewinnt');
  let title = 'Runde ' + M.round + ': ' + (w < 0 ? 'unentschieden' : nameOf(w) + ' ' + verb(w));
  if (end) { const mw = M.pts[0] === M.pts[1] ? -1 : M.pts[0] > M.pts[1] ? 0 : 1; title = mw < 0 ? 'Partie unentschieden' : nameOf(mw) + ' ' + verb(mw) + ' die Partie'; }
  $('roundTitle').textContent = title;
  for (const s of [0, 1]) {
    const row = $('rdRow' + s), td = row.querySelectorAll('td');
    row.querySelector('span').textContent = nameOf(s);
    td[0].textContent = r.tw[s] + ' × 20'; td[1].textContent = r.board[s]; td[2].textContent = r.tot[s]; td[3].textContent = r.add[s] ? '+' + inRounds(r.add[s]) : '–';
  }
  $('roundNote').textContent = 'Runden: ' + nameOf(0) + ' ' + inRounds(M.pts[0]) + ' · ' + nameOf(1) + ' ' + inRounds(M.pts[1]);
  $('roundGo').querySelector('b').textContent = end ? 'Revanche' : 'Nächste Runde';
  $('roundMenu').hidden = !end;
  openOv('round'); scoreHud();
  if (end) { snd.twenty(3); confettiFrom(0, 0, 60); }
}
function nextRound() {
  if (!M || M.phase === 'play') return;
  wipeBoard();
  if (M.phase === 'matchEnd') { M.first = 1 - M.first; Object.assign(M, { round: 1, starter: M.first, pts: [0, 0], won: [] }); }
  else { M.round++; M.starter = 1 - M.starter; }
  Object.assign(M, { turn: M.starter, left: [DISCS, DISCS], tw: [0, 0], phase: 'play', sum: null, res: null, v: M.v + 1 });
  closeOv(); scoreHud();
  if (M.mode === 'online') net.publish();
  after(0.3, beginTurn);
}
/* ---------- past matches ----------
   Every round that ends is noted on this phone; when the match ends it joins the list. The notes live in the browser's
   own storage: nothing is sent anywhere, the other phone keeps its own list, and clearing the browser's data clears them. */
const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const pair = (a, lo, hi) => Array.isArray(a) && a.length === 2 && int(a[0], lo, hi) && int(a[1], lo, hi);
const HKEY = 'crokinole.history.v1', HMAX = 60;
let hist = { live: null, list: [] };
try { const h = JSON.parse(localStorage.getItem(HKEY) || 'null'); if (h && Array.isArray(h.list)) hist = { live: h.live && typeof h.live === 'object' ? h.live : null, list: h.list.filter(okEntry).slice(0, HMAX) }; } catch (e) { /* storage unavailable: the list lasts until the page is closed */ }
function okEntry(e) {
  return e && typeof e === 'object' && Number.isFinite(e.t) && (e.mode === 'online' || e.mode === 'local') && int(e.me, -1, 1) && pair(e.pts, 0, 2 * ROUNDS) &&
    Array.isArray(e.rounds) && e.rounds.length === ROUNDS && e.rounds.every((r) => r === null || (Array.isArray(r) && r.length === 4 && r.every((v) => int(v, 0, 800))));
}
function saveHist() { try { localStorage.setItem(HKEY, JSON.stringify(hist)); } catch (e) { /* ignore */ } }
function histRound() {                         // may be called again for the same round (a reload, a state that arrives twice): it notes each round once
  const r = M.res, sig = [M.round, M.pts, r.tot, r.tw].join('|');
  let L = hist.live;
  if (!L || L.id !== M.id || !Array.isArray(L.rounds) || (L.done && L.sig !== sig)) L = hist.live = { id: M.id, done: false, rounds: [] };      // a new match, or a rematch
  if (L.done) return;
  L.rounds[M.round - 1] = [r.tot[0], r.tot[1], r.tw[0], r.tw[1]]; L.sig = sig;
  if (M.phase === 'matchEnd') {
    L.done = true;
    const e = { t: Date.now(), mode: M.mode === 'online' ? 'online' : 'local', me: M.mode === 'online' ? seat : -1, pts: M.pts.slice(), rounds: Array.from({ length: ROUNDS }, (_, k) => L.rounds[k] || null) };
    if (okEntry(e)) { hist.list.unshift(e); hist.list.length = Math.min(hist.list.length, HMAX); }
  }
  saveHist();
}
function showHist() {
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const box = $('histList'), on = hist.list.filter((e) => e.mode === 'online');
  box.textContent = '';
  const tally = [0, 0, 0];
  for (const e of on) { const a = e.pts[e.me], b = e.pts[1 - e.me]; tally[a > b ? 0 : a < b ? 1 : 2]++; }
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  $('histSum').textContent = !hist.list.length ? 'Noch keine Partie zu Ende gespielt. Jede beendete Partie wird hier festgehalten, auf diesem Handy.'
    : on.length ? 'Zwei Handys: ' + plural(tally[0], 'Sieg', 'Siege') + ' · ' + plural(tally[1], 'Niederlage', 'Niederlagen') + ' · ' + tally[2] + ' unentschieden'
    : plural(hist.list.length, 'Partie', 'Partien') + ' an einem Handy';
  for (const e of hist.list) {
    const online = e.mode === 'online', a = online ? e.me : 0, b = 1 - a, pa = e.pts[a], pb = e.pts[b], d = new Date(e.t), two = (n) => String(n).padStart(2, '0');
    const res = online ? (pa > pb ? 'Sieg' : pa < pb ? 'Niederlage' : 'Unentschieden') : pa > pb ? 'Blau gewinnt' : pa < pb ? 'Rot gewinnt' : 'Unentschieden';
    const row = el('div', 'hEntry ' + (online ? (pa > pb ? 'win' : pa < pb ? 'loss' : 'draw') : 'draw'));
    const top = el('div', 'hTop'); top.append(el('b', '', res + ' ' + inRounds(pa) + ' : ' + inRounds(pb)), el('span', '', two(d.getDate()) + '.' + two(d.getMonth() + 1) + '. ' + two(d.getHours()) + ':' + two(d.getMinutes())));
    const rounds = el('div', 'hRounds');
    let twA = 0, twB = 0;
    e.rounds.forEach((r, k) => {
      const c = el('span', r ? (r[a] > r[b] ? 'w' : r[a] < r[b] ? 'l' : '') : '');
      c.append(el('i', '', 'R' + (k + 1)), el('b', '', r ? r[a] + ':' + r[b] : '–'));
      if (r) { twA += r[2 + a]; twB += r[2 + b]; }
      rounds.append(c);
    });
    const who = el('div', 'hWho', 'Runden ' + (online ? 'Du : Gegner · zwei Handys' : 'Blau : Rot · ein Handy') + ' · '); who.append(el('i', 'ic-hole'), ' ' + twA + ' : ' + twB);
    row.append(top, who, rounds);
    box.append(row);
  }
  box.scrollTop = 0;
  $('histClear').hidden = !hist.list.length; $('histClear').textContent = 'Verlauf löschen'; delete $('histClear').dataset.sure;
  openOv('hist');
}

/* ---------- tutorial: four small tasks on the practice board ---------- */
let T = null;
const TUT = [
  { title: 'Schnipsen', text: 'Setz den Finger knapp neben den Stein, auf deiner Seite, und wisch schnell durch ihn hindurch, zur Brettmitte hin.', shot: () => true },
  { title: 'Dosieren', text: 'Je schneller der Finger, desto weiter läuft der Stein. Versuch, ihn im innersten Feld (15) liegen zu lassen oder ins Loch zu treffen.', shot: (r) => r.in20 || r.zone === 15, max: 4, miss: 'Fast. Etwas schneller oder langsamer wischen und nochmal.', setup: () => tutClear() },
  { title: 'Ausrichten', text: 'Tippe unten auf „Ausrichten“. Fass dann den Stein an und schieb ihn auf der Linie zur Seite. Daneben ziehen dreht den Blick, zwei Finger lehnen dich vor oder verschieben den Blick.', poll: () => T.sawAim && T.moved && G.mode === 'flick', hint: () => (T.sawAim && T.moved ? 'Gut. Jetzt unten auf „Schnipsen“ tippen, dann kannst du wieder schnipsen.' : null) },
  { title: 'Gegner treffen', text: 'Liegt ein gegnerischer Stein auf dem Brett, musst du ihn treffen, sonst kommt dein Stein vom Brett. Schnips den roten Stein an.', shot: (r) => r.hitOpp, max: 4, miss: 'Nicht getroffen. Richte den Stein aus oder ziele etwas anders, und nochmal.',
    setup: () => { tutClear(); const d = K.addDisc(world, 1, 2, 12); addMesh(d, 2); G.phi = 0; if (G.aimDisc) setPhi(G.aimDisc, 0); } }
];
function tutClear() { for (const d of world.discs) if (d.st === BOARD && d !== G.aimDisc) { d.st = GONE; removeMesh(d); } }      // earlier tries out of the way
function tutShow(text) {
  const st = TUT[T.step];
  $('tutStep').textContent = 'Tutorial ' + (T.step + 1) + ' von ' + TUT.length + ' · ' + st.title;
  $('tutText').textContent = text || st.text;
}
function startTutorial() {
  startSolo();
  T = { step: 0, tries: 0, setup: null, sawAim: false, moved: false, phi0: 0 };
  G.cued = true;
  $('tut').hidden = false; $('app').classList.add('tutor');
  tutShow();
}
function tutEnd(done) {
  if (!T) return;
  T = null;
  $('tut').hidden = true; $('app').classList.remove('tutor');
  if (done) { banner('Geschafft!'); snd.twenty(2); toast('Die Regeln und alles Weitere stehen im Menü unter „Hilfe“.', 4.5); }
}
function tutNext() {
  T.step++; T.tries = 0; T.sawAim = false; T.moved = false;
  if (T.step >= TUT.length) return tutEnd(true);
  T.setup = TUT[T.step].setup || null;
  if (T.setup && G.phase === 'aim' && G.aimDisc) { const f = T.setup; T.setup = null; f(); }      // the disc is already lying there: set the task up now
  if (G.aimDisc) T.phi0 = G.aimDisc.phi;
  snd.pop(); tutShow();
}
function tutShot(r) {                          // a practice shot has come to rest
  const st = TUT[T.step];
  if (!st.shot) return;
  T.tries++;
  if (st.shot(r) || (st.max && T.tries >= st.max)) tutNext(); else { tutShow(st.miss); if (st.setup) T.setup = st.setup; }
}
function tutPoll() {                           // tasks that are not a shot
  const st = TUT[T.step];
  if (!st.poll) return;
  if (G.mode === 'aim') T.sawAim = true;
  if (G.aimDisc && Math.abs(G.aimDisc.phi - T.phi0) > 0.03) T.moved = true;
  if (st.poll()) return tutNext();
  const h = st.hint && st.hint();
  if (h && $('tutText').textContent !== h) tutShow(h);
}
function startSolo() { net.fresh = false; leaveMatch(); wipeBoard(); closeOv(); resetView(); hud(); G.cued = false; after(0.25, nextDisc); }
function startLocal() {
  net.fresh = false; leaveMatch(); wipeBoard(); resetView();
  newMatch('local'); seat = 0; enterMatch();
  toast('Blau beginnt. Acht Steine je Runde, vier Runden.', 3);
  after(0.3, beginTurn);
}

/* ---------- two phones ----------
   Each phone keeps one small object up to date that the platform shows to everyone who has the page open ("presence"):
   that it wants to play, where its disc sits on the line, its latest shot, and the state of the match as it knows it.
   A shot travels as the disc's position and speed; the other phone plays it with the same physics, at once. When the
   discs lie still, the shooter's phone sends where everything ended, and the other board adopts that. Presence is
   handed to anyone who (re)joins, so a reloaded page picks the match up again. */
const SAVE = 'crokinole.match.v1';
function packState() {
  return { id: M.id, v: M.v, t: Date.now(), seats: M.seats, round: M.round, first: M.first, starter: M.starter, turn: M.turn, left: M.left, tw: M.tw, pts: M.pts, phase: M.phase,
    phys: M.phys, sum: M.sum, res: M.res, won: M.won, discs: world.discs.filter((d) => d.st === BOARD && d !== G.aimDisc && d.uid).map((d) => [d.uid, d.owner, d.x, d.z]) };
}
const uids = (a) => Array.isArray(a) && a.length <= 2 * DISCS && a.every((u) => int(u, 1, 999));
function validState(s) {                      // what another phone sends is checked before it is believed
  if (!s || typeof s !== 'object' || typeof s.id !== 'string' || s.id.length > 16 || !int(s.v, 0, 1e6) || !Number.isFinite(s.t)) return false;
  if (!Array.isArray(s.seats) || s.seats.length !== 2 || !s.seats.every((c) => typeof c === 'string' && c.length <= 24)) return false;
  if (!int(s.round, 1, ROUNDS) || !int(s.first, 0, 1) || !int(s.starter, 0, 1) || !int(s.turn, 0, 1) || !pair(s.left, 0, DISCS) || !pair(s.tw, 0, 2 * DISCS) || !pair(s.pts, 0, 2 * ROUNDS)) return false;
  if (!['play', 'roundEnd', 'matchEnd'].includes(s.phase) || !pair(s.phys, 5, 95)) return false;
  if (!Array.isArray(s.discs) || s.discs.length > 2 * DISCS) return false;
  for (const d of s.discs) if (!Array.isArray(d) || d.length !== 4 || !int(d[0], 1, 999) || !int(d[1], 0, 1) || !Number.isFinite(d[2]) || !Number.isFinite(d[3]) || Math.hypot(d[2], d[3]) > C.R_SURF) return false;
  if (s.sum !== null && !(typeof s.sum === 'object' && int(s.sum.v, 0, 1e6) && int(s.sum.s, 0, 1) && typeof s.sum.valid === 'boolean' && uids(s.sum.scored) && uids(s.sum.foul) && uids(s.sum.line))) return false;
  if (s.res !== null && !(typeof s.res === 'object' && pair(s.res.board, 0, 400) && pair(s.res.tw, 0, 2 * DISCS) && pair(s.res.tot, 0, 800) && pair(s.res.add, 0, 2))) return false;
  if (s.phase !== 'play' && s.res === null) return false;
  if (s.won !== undefined && !(Array.isArray(s.won) && s.won.length <= ROUNDS && s.won.every((v) => int(v, 0, 2)))) return false;
  return true;
}
function loadState(st) {
  wipeBoard();
  M = { mode: 'online', id: st.id, v: st.v, round: st.round, first: st.first, starter: st.starter, turn: st.turn, left: st.left.slice(), tw: st.tw.slice(), pts: st.pts.slice(),
    phase: st.phase, sum: st.sum, res: st.res, seats: st.seats.slice(), phys: st.phys.slice(), waitT: 0, won: Array.isArray(st.won) ? st.won.slice() : [] };
  seat = Math.max(0, M.seats.indexOf(net.cid));
  for (const [u, o, x, z] of st.discs) { const d = K.addDisc(world, o, x, z); d.uid = u; addMesh(d); }
  net.pending = null;
  enterMatch();
  net.publish();
  if (M.phase === 'play') after(0.3, beginTurn); else showRound();
}
const net = {
  room: null, status: 'off', on: false, cid: '', peers: [], others: [], opp: null, oppAim: 0, pending: null, pendT: 0, since: 0, acc: 0, dev: 0, fresh: true, waiting: false, link: false, code: '', invited: false,
  async connect() {
    if (this.status !== 'off') return;
    this.status = 'connecting';
    try { this.cid = sessionStorage.getItem('crokinole.cid') || ''; } catch (e) { /* no storage */ }
    if (!this.cid) { this.cid = Math.random().toString(36).slice(2, 12); try { sessionStorage.setItem('crokinole.cid', this.cid); } catch (e) { /* no storage */ } }
    let room = null;
    if (window.claude && window.claude.use) { try { room = await window.claude.use('room'); } catch (e) { room = null; } }
    else if (window.CrokLink) {                // outside Claude: the two phones meet under the room code in the link
      this.link = true;
      const m = /^#spiel-([a-z0-9]{6,12})$/.exec(location.hash);
      if (m) { this.code = m[1]; this.invited = true; }
      if (!this.code) { this.status = 'off'; lobbyUi(); return; }       // no room yet: it is made when "two phones" is chosen
      room = window.CrokLink.join(this.code, this.cid);
    }
    if (!room) { this.status = 'none'; lobbyUi(); return; }
    this.room = room; this.status = 'ready';
    const dead = () => { this.status = 'none'; this.room = null; this.peers = []; this.opp = null; lobbyUi(); scoreHud(); };
    room.onPeers((ch) => { this.peers = ch.peers; this.process(); }, dead);
    room.onConnection(() => lobbyUi(), () => {});
    if (this.on) this.announce();
    if (this.invited && this.fresh && $('menu').classList.contains('open')) this.enter();      // opened from an invitation link: straight to the board
    lobbyUi();
  },
  set(patch) { if (this.room) this.room.presence(patch).catch(() => {}); },
  announce() { this.set({ on: true, cid: this.cid, st: M && M.mode === 'online' ? packState() : null, shot: null, aim: 0 }); },
  enter() {                                   // "two phones" chosen in the menu, or someone is waiting and this phone joins
    this.fresh = false; $('joinChip').hidden = true;
    if (window.CrokLink && !(window.claude && window.claude.use) && !this.code) {      // outside Claude: open a room and put its code into the address
      this.code = Array.from({ length: 6 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');
      try { history.replaceState(null, '', '#spiel-' + this.code); } catch (e) { location.hash = 'spiel-' + this.code; }
      this.connect();
    }
    leaveMatch(); wipeBoard(); resetView();
    this.on = true; this.since = performance.now(); this.opp = null; this.pending = null;
    openOv('lobby'); this.announce(); this.process(); lobbyUi();
  },
  leave() { this.on = false; this.opp = null; this.pending = null; this.set({ on: false, st: null, shot: null }); },
  saved() {
    try { const s = JSON.parse(sessionStorage.getItem(SAVE) || 'null'); return validState(s) && Date.now() - s.t < 30 * 60000 && s.seats.includes(this.cid) ? s : null; } catch (e) { return null; }
  },
  publish() {
    if (!M || M.mode !== 'online') return;
    const st = packState();
    this.set({ st });
    try { sessionStorage.setItem(SAVE, JSON.stringify(st)); } catch (e) { /* no storage */ }
  },
  sendShot(d) { this.set({ shot: { id: M.id, v: M.v, x: d.x, z: d.z, vx: d.vx, vz: d.vz, w: d.w } }); },
  /* Called whenever anything in the room changes, and a few times a second besides. */
  /* While this phone is in the menu or practising: is someone waiting for a second player (in the lobby, in a match
     that names this phone, or in a match with an empty chair)? A phone that has just opened the page joins at once,
     so the invited person only has to open the link. Later it is offered, not done. */
  invite() {
    const on = this.peers.filter((p) => !p.sameTab && p.kind === 'viewer' && p.presence && p.presence.on === true && typeof p.presence.cid === 'string' && p.presence.cid !== this.cid);
    const here = new Set(on.map((p) => p.presence.cid));
    this.waiting = on.some((p) => { const s = validState(p.presence.st) ? p.presence.st : null; return !s || s.seats.includes(this.cid) || s.seats.some((c) => !here.has(c)); });
    const menu = $('menu').classList.contains('open');
    if (this.waiting && this.fresh && menu) { this.enter(); toast('Mitspieler gefunden.', 2.4); return; }
    $('joinChip').hidden = !(this.waiting && !menu && !$('lobby').classList.contains('open') && !$('round').classList.contains('open') && !$('pass').classList.contains('open'));
    lobbyUi();
  },
  process() {
    if (!this.room) return;
    if (!this.on) { this.invite(); return; }
    const others = this.others = this.peers.filter((p) => !p.sameTab && p.kind === 'viewer' && p.presence && p.presence.on === true && typeof p.presence.cid === 'string' && p.presence.cid !== this.cid);
    const stOf = (p) => (validState(p.presence.st) ? p.presence.st : null);
    if (!M) {                                 // in the lobby
      let best = null;
      for (const p of others) { const s = stOf(p); if (s && s.seats.includes(this.cid) && (!best || s.v > best.v)) best = s; }
      const mine = this.saved();
      if (mine && ((best && best.id === mine.id && mine.v > best.v) || (!best && others.some((p) => p.presence.cid === mine.seats[1 - mine.seats.indexOf(this.cid)])))) best = mine;
      if (best) { loadState(best); toast('Verbunden. Du spielst ' + (seat === 0 ? 'Blau' : 'Rot') + '.', 3.2); return; }
      const here = new Set(others.map((p) => p.presence.cid));
      if (performance.now() - this.since > 2500) {          // a match with an empty chair: sit down in it
        for (const p of others) {
          const s = stOf(p);
          if (!s) continue;
          const empty = s.seats.findIndex((c) => !here.has(c));
          if (empty >= 0 && here.has(s.seats[1 - empty])) { const t = JSON.parse(JSON.stringify(s)); t.seats[empty] = this.cid; t.v++; loadState(t); toast('Verbunden. Du spielst ' + (seat === 0 ? 'Blau' : 'Rot') + '.', 3.2); return; }
        }
      }
      const free = others.filter((p) => !stOf(p)).map((p) => p.presence.cid).sort();
      if (free.length && this.cid < free[0]) {              // two people waiting: the one with the smaller name sets up the board
        newMatch('online', { seats: [this.cid, free[0]] });
        seat = 0; enterMatch(); this.publish();
        toast('Verbunden. Du spielst Blau und beginnst.', 3.2);
        after(0.4, beginTurn);
        return;
      }
      lobbyUi();
      return;
    }
    if (M.mode !== 'online') return;
    const was = this.opp;
    this.opp = others.find((p) => p.presence.cid === M.seats[1 - seat]) || others.find((p) => { const s = stOf(p); return s && s.id === M.id && s.seats[seat] === this.cid && s.seats[1 - seat] === p.presence.cid; }) || null;
    if (!!was !== !!this.opp) scoreHud();
    const o = this.opp;
    if (!o) return;
    const pr = o.presence;
    if (typeof pr.aim === 'number' && Number.isFinite(pr.aim)) {
      this.oppAim = clamp(pr.aim, -C.PHI_MAX, C.PHI_MAX);
      if (G.phase === 'aim' && G.aimDisc && G.aimDisc.owner !== seat && Math.abs(G.aimDisc.phi - this.oppAim) > 1e-4) setPhi(G.aimDisc, this.oppAim);
    }
    heardReplay(pr.rp);
    this.checkShot();
    const st = stOf(o);
    if (!st || st.id !== M.id || st.v <= M.v) return;
    if (st.seats[seat] !== this.cid) return;
    if (st.v === M.v + 1 && st.sum && st.sum.v === M.v && world.shot && world.shot.shooter !== seat) {       // the result of the shot this board is watching
      if (!this.pending) this.pendT = 0;
      this.pending = st;
      this.tryAdopt();
    } else if (!world.shot || world.shot.shooter !== seat) loadState(st);
  },
  checkShot() {
    const o = this.opp, sh = o && o.presence.shot;
    if (!M || M.phase !== 'play' || !sh || typeof sh !== 'object' || sh.id !== M.id || sh.v !== M.v || M.turn === seat || G.phase !== 'aim' || !G.aimDisc || G.aimDisc.owner === seat) return;
    if (![sh.x, sh.z, sh.vx, sh.vz, sh.w].every(Number.isFinite)) return;
    if (Math.hypot(sh.vx, sh.vz) > DISC_MAX * 1.05 || Math.abs(sh.w) > 400 || Math.abs(Math.hypot(sh.x, sh.z) - C.R_LINE) > 0.01) return;     // not a shot a finger could make from the line
    const d = G.aimDisc;
    d.x = sh.x; d.z = sh.z;
    launch(d, sh.vx, sh.vz, sh.w, true);
  },
  tryAdopt() {
    const st = this.pending;
    if (!st || G.phase === 'moving' || !M || st.v !== M.v + 1) return;
    this.pending = null;
    conclude(st.sum, st);
  },
  tick(dt) {
    this.acc += dt;
    if (!this.on) { if (this.acc > 0.5) { this.acc = 0; this.process(); } return; }
    if (this.acc > 0.25) { this.acc = 0; this.process(); if (!M) lobbyUi(); }
    if (!M || M.mode !== 'online' || !world.shot || world.shot.shooter === seat) return;
    if (this.pending && G.phase === 'moving') {             // the result is here, but this board is still rolling: let it finish, within reason
      this.pendT += dt;
      if (this.pendT > 2.5) { for (const d of world.discs) { d.vx = d.vz = 0; d.w = 0; } }
    } else if (G.phase === 'wait') {                        // this board is still, the shooter's result has not come
      M.waitT += dt;
      if (M.waitT > 6 || (!this.opp && M.waitT > 2.5)) resolveHere();
    }
  }
};
/* Outside Claude the lobby shows the link to pass on: as a QR code for the phone next to you, and as a share button. */
let qrFor = '';
function linkLobby() {
  const t = $('lobbyText'), url = location.href.split('#')[0] + '#spiel-' + net.code, up = !!net.room && net.room.connected();
  $('linkBox').hidden = false; $('webHint').hidden = true;       // this is the web page: the code is right here
  $('lobbyHelp').textContent = 'Die andere Person scannt den Code mit der Handykamera oder öffnet den Link. Dann beginnt die Partie von selbst. Ein Konto braucht niemand.';
  if (qrFor !== url && window.qrcode) {
    qrFor = url;
    try { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); $('linkQr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 3, scalable: true }); } catch (e) { $('linkQr').textContent = ''; }
  }
  $('linkUrl').textContent = url.replace(/^https?:\/\//, '');
  const waited = performance.now() - net.since;
  t.textContent = up ? (net.others.length ? 'Mitspieler gefunden, das Brett wird aufgebaut' : 'Warte auf die zweite Person') : waited > 12000 ? 'Keine Verbindung. Es wird weiter versucht' : 'Verbinde';
  /* Two phones meet through public relay services. How many of them this phone reaches says at a glance whether a
     match can come about at all: with none, the other phone can scan the code but will never arrive here. */
  const rs = net.room && net.room.relays ? net.room.relays() : [], n = rs.filter(Boolean).length;
  $('linkStat').textContent = rs.length ? 'Vermittler erreichbar: ' + n + ' von ' + rs.length + (n || waited < 12000 ? '' : '. Ohne Vermittler finden sich die Handys nicht; anderes Netz versuchen (WLAN statt Mobilfunk oder umgekehrt).') : '';
  t.classList.add('wait');
}
function lobbyUi() {
  const sub = $('mOnlineSub'), n = net.peers.filter((p) => !p.sameTab && p.kind === 'viewer').length;
  $('mOnline').classList.toggle('pulse', net.waiting);
  sub.textContent = net.waiting ? 'Mitspieler wartet schon: tippen, und es geht los' : net.link ? 'Link oder QR-Code weitergeben, kein Konto nötig' : net.status === 'none' ? 'In dieser Ansicht nicht verfügbar' : net.status === 'connecting' ? 'Verbindung wird aufgebaut …' : n ? (n === 1 ? 'Eine weitere Person hat die Seite gerade offen' : n + ' weitere Personen haben die Seite offen') : 'Live gegeneinander, jeder an seinem Gerät';
  if (!$('lobby').classList.contains('open')) return;
  if (net.link) return linkLobby();
  const t = $('lobbyText'), help = $('lobbyHelp');
  let msg, wait = true;
  if (net.status === 'none') {
    msg = 'Die Live-Verbindung steht in dieser Ansicht nicht zur Verfügung.'; wait = false;
    help.textContent = 'Sie braucht zwei angemeldete Claude-Konten und eine Freigabe per Einladung über „Teilen“; ein öffentlicher Link reicht nicht. „Zu zweit · ein Handy“ geht immer.';
  } else if (net.status !== 'ready' || !net.room.connected()) msg = performance.now() - net.since > 9000 ? 'Verbinde noch. Das kann bis zu einer Minute dauern' : 'Verbinde';
  else if (net.others.length) msg = 'Mitspieler gefunden, das Brett wird aufgebaut';
  else msg = n ? 'Die andere Person ist da, aber noch im Menü. Warte' : 'Warte auf die zweite Person';
  t.textContent = msg; t.classList.toggle('wait', wait);
}
/* ---------- touch ----------
   Two modes, switched with the buttons at the bottom:
   - "Schnipsen": every touch is a flick attempt. The finger has to come from outside the disc and strike it in one
     quick stroke; a finger laid on the disc, or a slow push, does nothing. The view does not move in this mode.
   - "Ausrichten": dragging moves the head, a finger on the disc slides it along the line, two fingers lean forward.
     Nothing shoots in this mode. */
const REST = 55;            // px/s: below this the finger counts as standing still
const MIN_FINGER = 10;      // cm/s on the glass: slower than this is a push, not a flick
const PEAK_WAIT = 70;       // ms: how long after passing the disc a finger that is still speeding up is given to reach its top speed
const ptr = { id: null, mode: null, s: [], off: 0, sx: 0, sy: 0, lx: 0, ly: 0, x0: 0, y0: 0, t0: 0, moved: 0, pass: null };
const touches = new Map();
let pinch = null, lastTap = 0;

/* The disc on the screen. core: the disc itself, a finger put down there is lying on it. hit: how close a stroke has to
   pass to strike it; wider than the disc, because a fingertip is. */
function discPx() {
  const d = G.aimDisc, e = projR(d.x, d.z, C.R_DISC), hit = Math.max(26, e.rx * 2);
  return { x: e.x, y: e.y, core: Math.max(13, e.rx * 1.15), hit, contact: hit, grab: Math.max(36, e.rx * 2.8) };
}
function velocity(s, win) {
  const n = s.length;
  if (n < 2) return { x: 0, y: 0 };
  const last = s[n - 1];
  let i = n - 2;
  while (i > 0 && last.t - s[i].t < win) i--;
  if (last.t - s[i].t > win * 2 && i < n - 2) i++;      // never measure across a pause: only the fresh movement counts
  const dt = Math.max(last.t - s[i].t, 8) / 1000;
  return { x: (last.x - s[i].x) / dt, y: (last.y - s[i].y) / dt };
}
/* Finger stroke on the glass -> blow on the disc.
   Strength: how fast the finger really moves on the glass, whatever the view; a finger cannot get faster than a finger.
   Direction: the disc leaves mainly along the line from the point of contact through its centre, as any struck disc
   does. A stroke that passes beside the centre therefore sends it off to the side, slower and spinning. */
function flickVector(vDir, sp, x, y, p) {
  const dl = Math.hypot(vDir.x, vDir.y), d = G.aimDisc;
  if (sp < 20 || dl < 1 || !d) return null;
  const ux = vDir.x / dl, uy = vDir.y / dl;
  const ds = toScreen(d.x, C.H_DISC / 2, d.z), e = 7;
  const a = toBoard(ds.x - ux * e, ds.y - uy * e, C.H_DISC / 2), b = toBoard(ds.x + ux * e, ds.y + uy * e, C.H_DISC / 2);
  if (!a || !b) return null;
  let dx = b.x - a.x, dz = b.z - a.z;
  const L = Math.hypot(dx, dz);
  if (L < 1e-6) return null;
  dx /= L; dz /= L;
  const vf = strikeSpeed(sp);
  // How far beside the centre the stroke passes (0 = through the middle, 1 = just grazing), and on which side. No finger
  // can tell the middle of a 4 mm disc to the pixel, so the middle third counts as the middle.
  const miss = clamp(Math.abs(ux * (p.y - y) - uy * (p.x - x)) / p.hit, 0, 1), off = Math.max(0, miss - 0.3) / 0.7;
  const eb = toBoard(x, y, C.H_DISC / 2), side = eb ? Math.sign(dx * (d.z - eb.z) - dz * (d.x - eb.x)) : 0;
  const phi = Math.asin(off) * settings.off / 100 * side, co = Math.cos(phi), si = Math.sin(phi);
  const nx = dx * co - dz * si, nz = dx * si + dz * co, tx = -nz, tz = nx;      // line through contact point and centre; across it
  const jn = K_N * vf * co, jt = clamp(-K_T * vf * si, -FINGER_MU * jn, FINGER_MU * jn);
  const vx = jn * nx + jt * tx, vz = jn * nz + jt * tz, speed = Math.hypot(vx, vz), r = Math.hypot(d.x, d.z);
  return { vx, vz, w: -2 * jt / C.R_DISC, speed, finger: sp * GLASS, off: off * side, inward: -(vx * d.x + vz * d.z) / (speed * r || 1) };
}
function segDist(ax, ay, bx, by, px, py) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const t = l2 ? clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
  return Math.hypot(ax + dx * t - px, ay + dy * t - py);
}
function voidStroke(why) {                    // the attempt does not count; lift the finger and try again
  const d = G.aimDisc;
  if (d && why) pop(why, 'sad', d.x, d.z, 1);
  snd.fail(); buzz([5, 45, 5]);
  ptr.mode = 'dead'; ptr.pass = null;
}
/* Flick mode: follow the finger. What counts is the whole stroke, not the instant it reaches the disc:
   - It strikes when it has gone past the disc, close enough to it, wherever it began. Only a finger that was put down
     on the disc itself, or came to rest on it, is lying on the disc and cannot flick it.
   - Its strength is the finger's top speed. A finger that starts right behind the disc is still speeding up as it
     passes; it gets a few hundredths of a second to reach that top speed before the disc leaves.
   - Its direction is where the finger was heading as it passed. */
function stroke(t, x, y) {
  const prev = ptr.s[ptr.s.length - 1];
  if (!(t > prev.t)) t = prev.t + 1;
  ptr.s.push({ t, x, y, v: 0 });
  if (ptr.s.length > 80) ptr.s.shift();
  const v = velocity(ptr.s, 32), sp = Math.hypot(v.x, v.y);
  ptr.s[ptr.s.length - 1].v = sp;
  if (sp < REST && !ptr.pass) { ptr.sx = prev.x; ptr.sy = prev.y; }       // standing still: where the finger lay is where the stroke starts from
  if (!mineDisc()) { ptr.pass = null; return; }                           // no disc to flick yet: keep following the finger
  const p = discPx();
  if (!ptr.pass) {
    if (segDist(prev.x, prev.y, x, y, p.x, p.y) > p.hit) return;
    const dir = velocity(ptr.s, 70), dl = Math.hypot(dir.x, dir.y);
    if (dl < 1 || (p.x - x) * dir.x + (p.y - y) * dir.y > 0) return;       // close, but the disc is still ahead of the finger
    ptr.pass = { t, wall: performance.now(), dir, x, y };
  }
  // still clearly speeding up (compared with three hundredths of a second ago)? Then wait for the top speed, but not for long
  let ago = 0;
  for (let i = ptr.s.length - 1; i >= 0; i--) if (t - ptr.s[i].t >= 28) { ago = ptr.s[i].v; break; }
  const speedingUp = sp > 1.08 * ago, tooSlowYet = peakSpeed(t) * GLASS < MIN_FINGER * 1.2;
  if (t - ptr.pass.t >= PEAK_WAIT || !(speedingUp || tooSlowYet)) strike();
}
function peakSpeed(now) { let m = 0; for (const q of ptr.s) if (now - q.t < 170 && q.v > m) m = q.v; return m; }
/* Where the finger was heading across the disc: from where it was a twentieth of a second before it passed to where it
   is now. The longer that stretch, the less a shaky sample matters. */
function strokeDir(ps) {
  const s = ptr.s, last = s[s.length - 1];
  let a = s[0];
  for (let i = s.length - 1; i >= 0; i--) if (ps.t - s[i].t >= 50) { a = s[i]; break; }
  const dx = last.x - a.x, dy = last.y - a.y;
  return Math.hypot(dx, dy) >= 12 ? { x: dx, y: dy } : ps.dir;
}
function strike() {
  const ps = ptr.pass, d = G.aimDisc;
  ptr.pass = null;
  if (!ps || !mineDisc()) { ptr.mode = 'dead'; return; }
  const p = discPx(), last = ptr.s[ptr.s.length - 1];
  if (Math.hypot(ptr.sx - p.x, ptr.sy - p.y) < p.core) return voidStroke('Neben dem Stein ansetzen');
  /* How hard? Normally the top speed of the stroke, wherever along it the disc lay: the same wipe gives the same shot.
     With "Anlauf zählt" it is the speed the finger had when it reached the disc, as at a real board: set the finger
     down close to the disc and it has hardly gathered speed; give it room and it arrives fast. */
  let sp = peakSpeed(last.t);
  if (settings.run) { let at = ptr.s[0]; for (const q of ptr.s) if (q.t <= ps.t + 16) at = q; sp = Math.max(at.v, 0.5 * sp); }      // (the speed is measured over the last 32 ms, so the sample a moment after the pass is the one centred on it)
  const f = flickVector(strokeDir(ps), sp, ps.x, ps.y, p);
  if (!f || f.inward <= 0.1) { ptr.mode = 'dead'; return; }
  if (f.finger < MIN_FINGER) return voidStroke('Zu zaghaft');
  ptr.mode = 'done';
  launch(d, f.vx, f.vz, f.w + (rand() - 0.5) * 1.5);
}
function twoFingers() { const a = [...touches.values()]; return { d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 }; }
/* Shift the view so that the board follows the fingers by (dx, dy) pixels. Measured at the spot being looked at:
   how far that spot moves on the screen per centimetre along either axis of the board, then solved for the centimetres. */
const PV = new THREE.Vector3();
function panBy(dx, dy) {
  if (!dx && !dy) return;
  const [, , , tx, tz] = headPose(cs.sx, cs.el, cs.fw, cs.fx, cs.fz, cs.px, cs.pz);
  const at = (x, z) => { PV.set(x, 0, z).project(cam); return [(PV.x + 1) / 2 * view.W, (1 - PV.y) / 2 * view.H]; };
  const o = at(tx, tz), a = at(tx + 1, tz), b = at(tx, tz + 1);
  const ax = a[0] - o[0], ay = a[1] - o[1], bx = b[0] - o[0], by = b[1] - o[1], det = ax * by - bx * ay;
  if (Math.abs(det) < 1e-3) return;
  let mx = (dx * by - bx * dy) / det, mz = (ax * dy - dx * ay) / det;
  const m = Math.hypot(mx, mz), cap = 9;                           // one finger report never throws the view far
  if (m > cap) { mx *= cap / m; mz *= cap / m; }
  let nx = cs.pxT - mx, nz = cs.pzT - mz;
  /* The limit of the seat: the spot looked at stays on the board. */
  const f = cs.fwT * cs.fwT * (3 - 2 * cs.fwT), bx0 = cs.sxT * 3 * (1 - f) + cs.fx * f, bz0 = cs.fz * f, r = Math.hypot(bx0 + nx, bz0 + nz);
  const lim = panMax(f);
  if (r > lim) { nx = (bx0 + nx) * lim / r - bx0; nz = (bz0 + nz) * lim / r - bz0; }
  cs.pxT = nx; cs.pzT = nz;
}
function focusAt(x, y) {
  if (cs.fwT > 0.1) return;
  const b = toBoard(x, y, 0);
  if (b) { const r = Math.hypot(b.x, b.z), k = (r > 26 ? 26 / r : 1) * sg(); cs.fx = b.x * k; cs.fz = b.z * k; }
}
gl.addEventListener('pointerdown', (e) => {
  snd.resume();
  if (!$('sensPanel').hidden) { $('sensPanel').hidden = true; return; }       // a tap on the board closes the settings and does nothing else
  if (replay) return;                                                       // watching: no flick, no look-around
  if (e.isPrimary) { touches.clear(); pinch = null; }        // a first finger means no other is down, whatever was left over
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try { gl.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  if (G.mode === 'aim' && touches.size === 2) {       // second finger: lean forward or back
    ptr.id = null; ptr.mode = null;
    const t = twoFingers();
    pinch = { d0: Math.max(20, t.d), f0: cs.fwT, x: t.x, y: t.y };
    focusAt(t.x, t.y);
    return;
  }
  if (touches.size > 1) return;
  Object.assign(ptr, { id: e.pointerId, mode: 'dead', lx: e.clientX, ly: e.clientY, x0: e.clientX, y0: e.clientY, t0: e.timeStamp, moved: 0,
    s: [{ t: e.timeStamp, x: e.clientX, y: e.clientY, v: 0 }], sx: e.clientX, sy: e.clientY, pass: null });
  const onDisc = mineDisc() ? Math.hypot(e.clientX - discPx().x, e.clientY - discPx().y) : 1e9;
  if (G.mode === 'aim') {
    ptr.mode = 'look';
    if (onDisc < discPx0().grab) {                    // finger on the disc: slide it along the line
      ptr.mode = 'grab';
      const b = toBoard(e.clientX, e.clientY, 0);
      ptr.off = b ? phiAt(b, G.aimDisc.owner) - G.aimDisc.phi : 0;
    }
  } else if (!M || (M.phase === 'play' && (M.mode === 'local' || M.turn === seat))) ptr.mode = 'stroke';      // also before the disc is there
});
function discPx0() { return mineDisc() ? discPx() : { grab: 0, contact: 0 }; }
gl.addEventListener('pointermove', (e) => {
  const tp = touches.get(e.pointerId);
  if (!tp) return;
  tp.x = e.clientX; tp.y = e.clientY;
  if (pinch) {
    if (touches.size >= 2) {
      const t = twoFingers(), r = Math.log2(t.d / pinch.d0), slack = 0.14;      // two fingers held together never keep their distance exactly: small changes are not a lean
      cs.fwT = clamp(pinch.f0 + Math.sign(r) * Math.max(0, Math.abs(r) - slack) * 0.85, 0, 1);       // fingers apart or together: lean in or sit back
      panBy(t.x - pinch.x, t.y - pinch.y); pinch.x = t.x; pinch.y = t.y;       // both fingers moved together: shift the view
    }
    return;
  }
  if (e.pointerId !== ptr.id) return;
  ptr.moved = Math.max(ptr.moved, Math.hypot(e.clientX - ptr.x0, e.clientY - ptr.y0));
  if (ptr.mode === 'stroke') {
    const co = e.getCoalescedEvents ? e.getCoalescedEvents() : null, list = co && co.length ? co : [e];
    for (const c of list) { if (ptr.mode !== 'stroke') break; stroke(c.timeStamp || e.timeStamp, c.clientX, c.clientY); }
  } else if (ptr.mode === 'grab') {
    const b = toBoard(e.clientX, e.clientY, 0);
    if (b && mineDisc()) { setPhi(G.aimDisc, phiAt(b, G.aimDisc.owner) - ptr.off); if (M && M.mode === 'online') net.set({ aim: G.aimDisc.phi }); }
  } else if (ptr.mode === 'look') {                   // the world follows the finger, so the head goes the other way
    const dx = e.clientX - ptr.lx, dy = e.clientY - ptr.ly;
    ptr.lx = e.clientX; ptr.ly = e.clientY;
    cs.sxT = clamp(cs.sxT - dx * 0.0058, -1, 1);
    cs.elT = clamp(cs.elT + dy * 0.0055, EL_MIN, EL_MAX);
  }
});
function endPointer(e) {
  touches.delete(e.pointerId);
  if (pinch) { if (touches.size < 2) pinch = null; return; }
  if (e.pointerId !== ptr.id) return;
  if (ptr.mode === 'stroke' && ptr.pass) strike();                        // lifted right after the disc: that was the flick
  if (ptr.mode === 'look' && ptr.moved < 10 && e.timeStamp - ptr.t0 < 260) {      // double tap while aligning: sit up straight again
    if (e.timeStamp - lastTap < 380) { resetView(); lastTap = 0; } else lastTap = e.timeStamp;
  }
  ptr.id = null; ptr.mode = null;
}
gl.addEventListener('pointerup', endPointer);
gl.addEventListener('pointercancel', endPointer);
for (const ev of ['touchstart', 'touchmove']) gl.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
gl.addEventListener('contextmenu', (e) => e.preventDefault());
gl.addEventListener('wheel', (e) => {                 // mouse wheel stands in for the pinch
  e.preventDefault();
  focusAt(e.clientX, e.clientY);
  cs.fwT = clamp(cs.fwT - e.deltaY * 0.0012, 0, 1);
}, { passive: false });
const HINTS = { flick: '<b>Schnipsen:</b> Finger neben den Stein setzen und schnell durch ihn hindurchwischen', aim: 'Stein anfassen = verschieben · ziehen = umsehen · zwei Finger = vorlehnen, Blick verschieben' };
function setMode(m) {
  G.mode = m;
  $('modeFlick').setAttribute('aria-pressed', String(m === 'aim'));
  $('modeFlick').textContent = m === 'aim' ? 'Schnipsen' : 'Ausrichten';        // the button names where it leads
  $('hint').innerHTML = m === 'aim' ? HINTS.aim : '';
  $('btnView').hidden = m !== 'aim';
  ptr.id = null; ptr.mode = null; pinch = null;
}

/* ---------- buttons ---------- */
/* A match is mostly waiting for the other player: keep the screen from dimming and locking meanwhile. The browser only
   grants this after a tap and takes it back whenever the page is hidden, so it is asked for again on every tap and on return. */
let awake = null;
function keepAwake() {
  try {
    if (!navigator.wakeLock || document.hidden || (awake && !awake.released)) return;
    navigator.wakeLock.request('screen').then((w) => { awake = w; }, () => {});
  } catch (e) { /* not available here */ }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) keepAwake(); });
function click(id, fn) { $(id).addEventListener('click', () => { snd.resume(); snd.ui(); keepAwake(); fn(); }); }
function setSoundIcon() {
  $('icoSound').setAttribute('d', settings.sound
    ? 'M4 10v4h3l5 4V6L7 10H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11'
    : 'M4 10v4h3l5 4V6L7 10H4zM16 9.5l5 5M21 9.5l-5 5');
  $('btnSound').setAttribute('aria-pressed', String(settings.sound));
}
function isFull() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
function setFullIcon() { $('icoFull').setAttribute('d', isFull() ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'); }
function toggleFull() {
  const el = document.documentElement, no = () => toast('Vollbild ist in dieser Ansicht gesperrt. Öffne die Seite direkt im Browser.', 3.5);
  try {
    if (isFull()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req) return no();
    const p = req.call(el, { navigationUI: 'hide' });
    if (p && p.catch) p.catch(no);
  } catch (e) { no(); }
}
click('btnFull', toggleFull);
click('btnSound', () => { settings.sound = !settings.sound; saveSettings(); snd.setOn(settings.sound); setSoundIcon(); if (settings.sound) snd.ui(); });
click('btnClear', () => { G.tw = 0; G.shots = 0; G.streak = 0; hud(); clearBoard(); });
click('btnMenu', () => { net.fresh = false; $('joinChip').hidden = true; $('mResume').hidden = !M; $('sensPanel').hidden = true; openOv('menu'); lobbyUi(); });
click('mResume', () => { if (M && M.phase !== 'play') showRound(); else closeOv(); });
click('mSolo', startSolo);
click('mTut', startTutorial);
click('tutSkip', () => tutEnd(false));
click('mHelp', () => { $('helpProbe').hidden = !net.link; $('helpText').scrollTop = 0; openOv('help'); });
click('helpBack', () => { openOv('menu'); lobbyUi(); });
click('mHist', showHist);
for (const [id, fn] of [['menu', () => { net.fresh = false; if (M && M.phase !== 'play') showRound(); else closeOv(); }], ['help', () => { openOv('menu'); lobbyUi(); }], ['hist', () => { openOv('menu'); lobbyUi(); }], ['pass', () => $('passGo').click()]])
  $(id).addEventListener('click', (e) => { if (e.target === $(id)) { snd.resume(); fn(); } });
click('histBack', () => { openOv('menu'); lobbyUi(); });
click('histClear', () => {                     // asks once more before it throws the list away
  const b = $('histClear');
  if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Wirklich alles löschen?'; return; }
  hist = { live: hist.live, list: [] }; saveHist(); showHist();
});
click('mLocal', startLocal);
click('mOnline', () => net.enter());
click('joinChip', () => net.enter());
click('linkShare', () => {
  const url = location.href.split('#')[0] + '#spiel-' + net.code, data = { title: 'Crokinole', text: 'Spiel eine Runde Crokinole mit mir:', url };
  const copy = () => { const p = navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(url) : Promise.reject(); p.then(() => toast('Link kopiert. Jetzt in eine Nachricht einfügen.', 3), () => toast('Link bitte von Hand kopieren (steht unter dem Code).', 4)); };
  if (navigator.share) navigator.share(data).catch((e) => { if (!e || e.name !== 'AbortError') copy(); }); else copy();
});
click('lobbyBack', () => { net.leave(); $('mResume').hidden = true; openOv('menu'); lobbyUi(); });
click('passGo', () => { if (!M) return; seat = M.turn; resetView(); cs.sx = cs.sxT; cs.el = cs.elT; cs.fw = cs.fwT; closeOv(); beginTurn(); });
click('roundGo', nextRound);
click('roundMenu', () => { leaveMatch(); wipeBoard(); $('mResume').hidden = true; openOv('menu'); lobbyUi(); });
click('btnView', resetView);
click('modeFlick', () => setMode(G.mode === 'flick' ? 'aim' : 'flick'));      // flicking is the normal state; looking around and sliding the disc is switched on here
const SLIDERS = [['sens', 'sens', (v) => v + ' %'], ['mu', 'mu', (v) => (v / 100).toFixed(2).replace('.', ',')], ['rest', 'e', (v) => v + ' %'], ['off', 'off', (v) => v + ' %']];
function showSliders() { for (const [id, key, fmt] of SLIDERS) { $(id).value = settings[key]; $(id + 'Out').textContent = fmt(settings[key]); } }
for (const [id, key] of SLIDERS) $(id).addEventListener('input', () => { settings[key] = +$(id).value; showSliders(); applyPhysics(); saveSettings(); });
click('btnDefaults', () => { Object.assign(settings, { sens: 100, mu: 10, e: 80, off: 0, run: false }); applyRun(); showSliders(); applyPhysics(); saveSettings(); });
showSliders();
function setBare(on) { $('app').classList.toggle('bare', on); $('bareBack').hidden = !on; if (on) { $('sensPanel').hidden = true; if (G.mode !== 'flick') setMode('flick'); } }      // with the mode button gone, flicking is what a finger does
click('btnReplay', askReplay);
click('rpChip', agreeReplay);
click('btnBare', () => setBare(true));
click('bareBack', () => setBare(false));
click('xmasBtn', () => { settings.xmas = !settings.xmas; applyXmas(); saveSettings(); });
function applyRun() { const b = $('runBtn'); b.textContent = 'Anlauf zählt: ' + (settings.run ? 'an' : 'aus'); b.setAttribute('aria-pressed', String(!!settings.run)); }
click('runBtn', () => { settings.run = !settings.run; applyRun(); saveSettings(); });
applyRun();
applyXmas();

/* ---------- frame loop ---------- */
const panOf = (x, z) => clamp((toScreen(x, 0, z).x / view.W - 0.5) * 1.3, -0.65, 0.65);
function drainEvents(dtSim, w = world, again = false) {
  if (!w.ev.length) return;
  const t0 = w.time - dtSim, knocks = [];
  for (const e of w.ev) {
    const at = clamp(e.t - t0, 0, 0.05);
    if (e.k === 'dd') {
      if (e.v < 3) continue;
      knocks.push({ name: e.ditch ? 'wall' : 'clack', v: e.v, at, pan: panOf(e.x, e.z), key: Math.min(e.a, e.b) + ':' + Math.max(e.a, e.b), tune: (tuneOf(e.a) + tuneOf(e.b)) / 2 });
      if (e.v > 150 && !again) buzz(8);
    } else if (e.k === 'peg') { if (e.v >= 3) knocks.push({ name: 'peg', v: e.v, at, pan: panOf(e.x, e.z), key: 'p' + e.a + ':' + Math.round(e.x) + ':' + Math.round(e.z), tune: 1 }); }
    else if (e.k === 'wall') { if (e.v >= 8) knocks.push({ name: 'wall', v: e.v * 0.8, at, pan: panOf(e.x, e.z), key: 'w' + e.a, tune: tuneOf(e.a) }); }
    else if (e.k === 'ditch') { snd.ditch(e.v, at, panOf(e.x, e.z)); if (!again) { dustAt(e.x, e.z); pop('Raus!', 'sad', e.x * 0.94, e.z * 0.94); } }
    else if (e.k === 'hole') { snd.hole(at); if (!again) buzz(22); }
    else if (e.k === 'rim') snd.rim(at);          // skipped across the hole: the knock on the far rim says it
  }
  w.ev.length = 0;
  snd.knocks(knocks);
}
function tick(dt) {
  const k = 1 - Math.exp(-dt * 12);
  cs.sx += (cs.sxT - cs.sx) * k; cs.el += (cs.elT - cs.el) * k; cs.fw += (cs.fwT - cs.fw) * k;
  { const kp = 1 - Math.exp(-dt * 26), m = Math.hypot(cs.pxT, cs.pzT), lim = panMax(cs.fwT * cs.fwT * (3 - 2 * cs.fwT)) + 4;
    if (m > lim) { cs.pxT *= lim / m; cs.pzT *= lim / m; }       // sitting back up brings a far look back with it
    cs.px += (cs.pxT - cs.px) * kp; cs.pz += (cs.pzT - cs.pz) * kp; }      // the shift follows the fingers closely
  const now = performance.now();
  for (let i = timers.length - 1; i >= 0; i--) {
    const t = timers[i];
    t.t -= dt;
    if (t.t <= 0) { timers.splice(timers.indexOf(t), 1); t.fn(); }
  }
  if (replay) stepReplay(dt);
  replayUi(now);
  if (G.phase === 'moving') {                 // the physics runs in real time: no slow motion, no freeze, no camera effects
    K.advance(world, dt);
    drainEvents(dt);
    G.movingT += dt;
    let sum = 0, spin = false;
    for (const d of world.discs) {
      if (d.st !== BOARD) continue;
      const sp = Math.hypot(d.vx, d.vz);
      sum += sp;
      if (Math.abs(d.w) > 1.5) spin = true;
    }
    snd.slide(clamp(sum / 400, 0, 1) * 0.05, sum);
    if (G.movingT > 18) for (const d of world.discs) { d.vx = d.vz = 0; d.w = 0; }
    if (K.atRest(world) && !spin && G.movingT > 0.35) settle();
  }
  if (ptr.mode === 'stroke' && ptr.pass && performance.now() - ptr.pass.wall > PEAK_WAIT + 30) strike();      // the finger stopped dead after the disc
  if (T) tutPoll();
  net.tick(dt);
  snd.ambient(dt);
  const fl = 0.86 + 0.1 * Math.sin(now / 90) + 0.07 * Math.sin(now / 37) + 0.05 * Math.sin(now / 13);
  candleLight.intensity = 900 * fl;
  flameSprite.scale.set(5 * (0.9 + 0.15 * fl), 8.5 * fl, 1); haloSprite.material.opacity = 0.34 * fl;
  for (const f of flames) f.scale.copy(flameSprite.scale);
  if (xmas.visible) for (const g of twinkle) g.material.opacity = 0.62 + 0.3 * Math.sin(now / 1000 * g.userData.f + g.userData.ph);
  placeCamera();
  syncMeshes(dt);
  for (const l of labels) placeLabel(l);
}
let frameDt = 0.016, lastT = 0;
function render() { renderer.render(scene, cam); drawFx(frameDt); }
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000 || 0.016);
  lastT = now; frameDt = dt;
  tick(dt); render();
  requestAnimationFrame(frame);
}
function start() {
  layout(); setSoundIcon(); setFullIcon(); hud(); setMode('flick');
  net.connect();
  if (TEST && !window.__CROK_MENU) startSolo();           // tests of the flick itself skip the menu
  setTimeout(() => snd.prepare(), 400);            // compute the sounds before the first touch needs them
  if (!TEST) requestAnimationFrame((t) => { lastT = t; frame(t); });
}
const hot = window.claude && window.claude.hot;
if (hot && hot.ready) hot.ready(start); else start();

if (TEST) window.__crok = { G, K, C, cs, view, settings, tick, render, toScreen, toBoard, discPx, ptr, setMode, world: () => world, launch, placeCamera, flickVector, snd, DISC_MAX, net, M: () => M, seat: () => seat, packState, validState, startLocal, startSolo, nextRound, startTutorial, T: () => T, addMesh, scoreHud, panBy, replay: () => replay, lastShot: () => lastShot, askReplay, strikeSpeed, hist: () => hist, showHist, finishRound, showRound };
click('btnSens', () => { $('sensPanel').hidden = !$('sensPanel').hidden; });
