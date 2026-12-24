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
   glass. The blow is that true speed times GAIN, in a straight line: twice the finger's speed gives twice the blow, at
   every strength, so a shot can be dosed by feel. GAIN makes up for the few centimetres of run-up a phone allows; its
   value is a matter of feel and can be set on the practice screen. The ceiling is what a finger can do at a real board. */
const GAIN = 2;
const PX_PER_CM = 64, GLASS = 1 / PX_PER_CM;
function strikeSpeed(px) {                    // speed of the blow (cm/s) for a finger moving at px/s on the glass
  const raw = px * GLASS * GAIN * settings.sens / 100, knee = FINGER_MAX - 80;
  return raw <= knee ? raw : knee + 80 * Math.tanh((raw - knee) / 80);
}
const COL = ['76,155,255', '255,100,85'], GOLD = '255,201,74';
const vMid = () => { const lo = Math.sqrt(2 * C.DECEL * (C.R_LINE - C.R_CAP)); return [lo, Math.sqrt(lo * lo + C.V_CAP * C.V_CAP)]; };   // speeds that reach the hole and still drop in
const SET_HEX = '255,201,74';

/* ---------- settings and statistics (this device only) ---------- */
const SKEY = 'crokinole.settings.v5';
const settings = { sound: true, sens: 100, mu: 10, e: 80, off: 25 };   // mu and e in hundredths, off in per cent
try { Object.assign(settings, JSON.parse(localStorage.getItem(SKEY) || '{}')); } catch (e) { /* storage unavailable */ }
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
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x120904);
scene.fog = new THREE.Fog(0x120904, 190, 520);
const cam = new THREE.PerspectiveCamera(50, 1, 4, 1200);

scene.add(new THREE.HemisphereLight(0xffe6c4, 0x3a2414, 0.9));
const lamp = new THREE.SpotLight(0xffdfae, 4.4, 0, 0.7, 0.62, 0);
lamp.position.set(-30, 132, 84);          // behind the player's shoulder, so lacquer highlights fall away from the eye
lamp.castShadow = true;
lamp.shadow.mapSize.set(2048, 2048);
lamp.shadow.camera.near = 60; lamp.shadow.camera.far = 320;
lamp.shadow.bias = -0.0005; lamp.shadow.normalBias = 0.05; lamp.shadow.radius = 2.5;
scene.add(lamp, lamp.target);
const candleLight = new THREE.PointLight(0xff9034, 900, 300, 2);
candleLight.position.set(-31, 9, -57);
scene.add(candleLight);

/* ---------- procedural textures ---------- */
function canvasTex(size, draw, opts = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(opts.repeat[0], opts.repeat[1]); }
  return t;
}
function grain(ctx, S, rnd, n, cols, aMin, aMax, wMax, ampMax, horizontal) {
  for (let i = 0; i < n; i++) {
    const x0 = rnd() * S, amp = 1 + rnd() * ampMax, wl = S * (0.6 + rnd() * 1.4), ph = rnd() * 6.283;
    ctx.beginPath();
    for (let y = -8; y <= S + 8; y += S / 28) {
      const x = x0 + Math.sin(y / wl * 6.283 + ph) * amp;
      if (horizontal) { if (y <= -8) ctx.moveTo(y, x); else ctx.lineTo(y, x); }
      else if (y <= -8) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = cols[(rnd() * cols.length) | 0];
    ctx.globalAlpha = aMin + rnd() * (aMax - aMin);
    ctx.lineWidth = 0.5 + rnd() * wMax;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

const boardTex = canvasTex(2048, (ctx, S) => {
  const rnd = K.mulberry(1876), pp = S / (2 * C.R_SURF), c = S / 2;
  const disc = (r, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(c, c, r * pp, 0, 6.2832); ctx.fill(); };
  ctx.fillStyle = '#e0b168'; ctx.fillRect(0, 0, S, S);        // maple: the 5 ring
  let x = 0;
  while (x < S) {
    const w = S * (0.1 + rnd() * 0.1);
    ctx.fillStyle = rnd() < 0.5 ? '#cc9a52' : '#edc888';
    ctx.globalAlpha = 0.1 + rnd() * 0.14; ctx.fillRect(x, 0, w, S);
    x += w;
  }
  ctx.globalAlpha = 1;
  disc(C.R_10, '#c8853d');                                     // cherry: the 10 ring
  disc(C.R_15, '#6b3a1f');                                     // walnut: the 15 circle
  grain(ctx, S, rnd, 600, ['#a67435', '#8a5a2a', '#f3d6a0', '#5a3413'], 0.05, 0.2, 2.6, 9);
  ctx.strokeStyle = '#2b1709'; ctx.lineWidth = Math.max(4, C.LINE_W * pp);
  for (const r of [C.R_10, C.R_LINE]) { ctx.beginPath(); ctx.arc(c, c, r * pp, 0, 6.2832); ctx.stroke(); }
  for (let k = 0; k < 4; k++) {
    const a = (45 + 90 * k) * Math.PI / 180, sx = Math.sin(a), cz = Math.cos(a);
    ctx.beginPath(); ctx.moveTo(c + C.R_10 * pp * sx, c + C.R_10 * pp * cz); ctx.lineTo(c + C.R_LINE * pp * sx, c + C.R_LINE * pp * cz); ctx.stroke();
  }
  ctx.strokeStyle = '#f0c75e'; ctx.lineWidth = Math.max(5, C.LINE_W * pp * 1.2);
  ctx.beginPath(); ctx.arc(c, c, C.R_15 * pp, 0, 6.2832); ctx.stroke();
  const g = ctx.createRadialGradient(c, c, C.R_HOLE * pp, c, c, (C.R_HOLE + 0.7) * pp);       // brass ring around the 20
  g.addColorStop(0, '#8a5a12'); g.addColorStop(0.35, '#ffe08a'); g.addColorStop(0.75, '#e0a93a'); g.addColorStop(1, '#8a5a12');
  disc(C.R_HOLE + 0.7, g);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const num = (t, r, col) => { ctx.font = '700 ' + (1.9 * pp).toFixed(0) + 'px Georgia, serif'; ctx.fillStyle = col; for (const s of [-1, 1]) ctx.fillText(t, c + s * r * pp, c); };
  num('5', (C.R_10 + C.R_LINE) / 2, 'rgba(70,40,12,.5)'); num('10', (C.R_15 + C.R_10) / 2, 'rgba(60,28,8,.5)'); num('15', 5.9, 'rgba(240,199,94,.6)');
  ctx.fillStyle = 'rgba(20,10,4,.55)';
  for (const p of K.PEGS) { ctx.beginPath(); ctx.arc(c + p.x * pp, c + p.z * pp, (C.R_PEG + 0.14) * pp, 0, 6.2832); ctx.fill(); }
});

const DISC_HEX = ['#2f78e6', '#dc3b30'], DISC_LIGHT = ['#8fc0ff', '#ff9a8f'], DISC_DARK = ['#15408a', '#8a1a12'];
const discTex = [0, 1].map((o) => canvasTex(256, (ctx, S) => {
  const c = S / 2;
  ctx.fillStyle = DISC_HEX[o]; ctx.fillRect(0, 0, S, S);
  const g = ctx.createRadialGradient(c, c, S * 0.36, c, c, S * 0.5);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, DISC_DARK[o]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = DISC_LIGHT[o]; ctx.lineWidth = 9; ctx.globalAlpha = 0.85;
  ctx.beginPath(); ctx.arc(c, c, S * 0.31, 0, 6.2832); ctx.stroke();
  ctx.globalAlpha = 1; ctx.fillStyle = DISC_LIGHT[o];
  for (let k = 0; k < 3; k++) { const a = k * 2.0944; ctx.beginPath(); ctx.arc(c + Math.cos(a) * S * 0.15, c + Math.sin(a) * S * 0.15, S * 0.045, 0, 6.2832); ctx.fill(); }
}));

const wood = (base, seed, rep, cols) => canvasTex(512, (ctx, S) => {
  const rnd = K.mulberry(seed);
  ctx.fillStyle = base; ctx.fillRect(0, 0, S, S);
  grain(ctx, S, rnd, 150, cols || ['#1c0f07', '#8a5a30', '#2b170b'], 0.08, 0.3, 3, 14);
}, { repeat: rep });

const tableTex = canvasTex(1024, (ctx, S) => {
  const rnd = K.mulberry(9), n = 8, ph = S / n;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = ['#5b331c', '#4f2b17', '#663a20', '#56301a'][(rnd() * 4) | 0];
    ctx.fillRect(0, i * ph, S, ph);
    ctx.fillStyle = 'rgba(15,7,2,.7)'; ctx.fillRect(0, i * ph, S, 3);
  }
  grain(ctx, S, rnd, 420, ['#2a150a', '#7d4c2a', '#1c0d05'], 0.06, 0.28, 2.6, 7, true);
}, { repeat: [9, 9] });

function spriteTex(draw) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const glowTex = spriteTex((ctx) => {
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
});
const flameTex = spriteTex((ctx) => {
  const g = ctx.createRadialGradient(64, 84, 2, 64, 70, 58);
  g.addColorStop(0, 'rgba(255,255,235,1)'); g.addColorStop(0.3, 'rgba(255,205,90,.95)'); g.addColorStop(0.7, 'rgba(255,120,30,.35)'); g.addColorStop(1, 'rgba(255,90,20,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(64, 66, 30, 60, 0, 0, 6.2832); ctx.fill();
});

{ // reflection environment: lamp overhead, a warm glow on one side, dark room
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const ctx = c.getContext('2d'), g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#fff4dc'); g.addColorStop(0.14, '#e0a55f'); g.addColorStop(0.4, '#2a1a10'); g.addColorStop(1, '#070403');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 128);
  const b = ctx.createRadialGradient(60, 50, 0, 60, 50, 34); b.addColorStop(0, 'rgba(255,170,80,.9)'); b.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = b; ctx.fillRect(0, 0, 256, 128);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  scene.environment = t; scene.environmentIntensity = 0.55;
}

/* ---------- board, table and the things on it ---------- */
const flameSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
const bokeh = [];
(function buildScene() {
  const flat = (geo) => geo.rotateX(-Math.PI / 2);
  const add = (geo, mat, y = 0, cast = false, recv = true) => {
    const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = cast; m.receiveShadow = recv; scene.add(m); return m;
  };
  const std = (o) => new THREE.MeshStandardMaterial(o);
  add(flat(new THREE.RingGeometry(C.R_HOLE, C.R_SURF, 144, 1)), std({ map: boardTex, roughness: 0.6, envMapIntensity: 0.6 }));
  add(new THREE.CylinderGeometry(C.R_HOLE, C.R_HOLE, C.HOLE_DEPTH, 48, 1, true), std({ color: 0x2a1408, roughness: 0.8, side: THREE.BackSide }), -C.HOLE_DEPTH / 2);
  add(flat(new THREE.CircleGeometry(C.R_HOLE, 48)), std({ color: 0x1c0d05, roughness: 0.9 }), -C.HOLE_DEPTH);
  add(new THREE.CylinderGeometry(C.R_SURF, C.R_SURF, C.DITCH_DROP, 144, 1, true), std({ color: 0xb07a3c, roughness: 0.55 }), -C.DITCH_DROP / 2, true);
  add(flat(new THREE.RingGeometry(C.R_SURF - 0.4, C.R_DITCH + 0.4, 144, 1)), std({ map: wood('#24120a', 11, [6, 6]), roughness: 0.8 }), -C.DITCH_DROP);
  const prof = [[R_OUT, TABLE_Y], [R_OUT, RAIL_TOP - 0.5], [R_OUT - 0.2, RAIL_TOP - 0.15], [R_OUT - 0.55, RAIL_TOP], [C.R_DITCH + 0.55, RAIL_TOP], [C.R_DITCH + 0.2, RAIL_TOP - 0.15], [C.R_DITCH, RAIL_TOP - 0.5], [C.R_DITCH, -C.DITCH_DROP]]
    .map((p) => new THREE.Vector2(p[0], p[1]));
  add(new THREE.LatheGeometry(prof, 144), std({ map: wood('#8a3f1d', 23, [10, 1], ['#3a1508', '#b8683a', '#4a1c0b']), roughness: 0.34, side: THREE.DoubleSide }), 0, true);
  const brass = std({ color: 0xe6c060, metalness: 0.9, roughness: 0.25 });
  const pegGeo = new THREE.CylinderGeometry(C.R_PEG, C.R_PEG, C.H_PEG, 18);
  const capGeo = new THREE.SphereGeometry(C.R_PEG, 14, 8, 0, 6.2832, 0, Math.PI / 2);
  for (const p of K.PEGS) {
    const a = add(pegGeo, brass, C.H_PEG / 2, true); a.position.x = p.x; a.position.z = p.z;
    const b = add(capGeo, brass, C.H_PEG, false); b.position.x = p.x; b.position.z = p.z;
  }
  add(flat(new THREE.CircleGeometry(900, 48)), std({ map: tableTex, roughness: 0.62 }), TABLE_Y);
  // candle
  const cx = -31, cz = -57;
  const dish = add(new THREE.CylinderGeometry(5, 4.2, 0.8, 28), brass, TABLE_Y + 0.4, true); dish.position.x = cx; dish.position.z = cz;
  const wax = add(new THREE.CylinderGeometry(2.3, 2.3, 7.5, 24), std({ color: 0xf5e6c4, roughness: 0.6, emissive: 0x6a3a10, emissiveIntensity: 0.55 }), TABLE_Y + 4.5, true); wax.position.x = cx; wax.position.z = cz;
  flameSprite.position.set(cx, TABLE_Y + 11, cz); flameSprite.scale.set(5, 8.5, 1); scene.add(flameSprite);
  // mug
  const mx = 33, mz = -58, enamel = std({ color: 0x1f5a4a, roughness: 0.3, side: THREE.DoubleSide });
  const mug = add(new THREE.CylinderGeometry(4.3, 4, 9, 32, 1, true), enamel, TABLE_Y + 4.5, true); mug.position.x = mx; mug.position.z = mz;
  const tea = add(flat(new THREE.CircleGeometry(4.1, 32)), std({ color: 0x4a1f08, roughness: 0.2 }), TABLE_Y + 7.6, false); tea.position.x = mx; tea.position.z = mz;
  const handle = add(new THREE.TorusGeometry(2.6, 0.7, 10, 24), enamel, TABLE_Y + 4.6, true); handle.position.x = mx + 5; handle.position.z = mz;
  // out-of-focus lights in the dark room
  const cols = [0xffb347, 0xffd27a, 0xff7a4a, 0xfff0c8, 0xffa0a0];
  const rnd = K.mulberry(31);
  for (let i = 0; i < 56; i++) {
    const a = rnd() * 6.2832, r = 330 + rnd() * 160;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: cols[i % cols.length], blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true, opacity: 0.18 + rnd() * 0.3 }));
    sp.position.set(Math.sin(a) * r, 25 + rnd() * 190, Math.cos(a) * r);
    sp.scale.setScalar(22 + rnd() * 40);
    sp.userData = { o: sp.material.opacity, ph: rnd() * 6.28, f: 0.4 + rnd() * 1.2 };
    scene.add(sp); bokeh.push(sp);
  }
})();

/* ---------- discs ---------- */
const discGeo = new THREE.CylinderGeometry(C.R_DISC, C.R_DISC, C.H_DISC, 48, 1);
const discMats = [0, 1].map((o) => {
  const lac = { roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.3 };
  const top = new THREE.MeshPhysicalMaterial(Object.assign({ map: discTex[o] }, lac));
  const side = new THREE.MeshPhysicalMaterial(Object.assign({ color: new THREE.Color(DISC_HEX[o]).multiplyScalar(0.72) }, lac));
  return [side, top, top];
});
const meshes = new Map();
function addMesh(d, lift = 0) {
  const m = new THREE.Mesh(discGeo, discMats[d.owner]);
  m.castShadow = m.receiveShadow = true;
  m.position.set(d.x * sg(), restY(d) + lift, d.z * sg());
  scene.add(m); meshes.set(d.id, m);
  return m;
}
function removeMesh(d) { const m = meshes.get(d.id); if (m) { scene.remove(m); meshes.delete(d.id); } }
function restY(d) {
  if (d.st === HOLE) return -C.HOLE_DEPTH + C.H_DISC / 2;
  if (d.st === DITCH) return -C.DITCH_DROP + C.H_DISC / 2;
  return C.H_DISC / 2;
}
const qYaw = new THREE.Quaternion(), qTilt = new THREE.Quaternion(), AX = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function syncMeshes(dt) {
  const sgn = sg();
  for (const d of world.discs) {
    const m = meshes.get(d.id);
    if (!m) continue;
    const a = d.anim;
    if (a) {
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
const cs = { zoom: 1, zoomT: 1, hold: 0, shake: 0, sx: SX0, sxT: SX0, el: EL_HOME, elT: EL_HOME, fw: FW0, fwT: FW0, fx: 0, fz: 0, sq: 0.7, rx: 1, rz: 0 };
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
function headPose(sx, el, fw, fx, fz) {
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
  setPose(...headPose(cs.sx, cs.el, cs.fw, cs.fx, cs.fz));
  const m = cam.matrixWorld.elements;
  cs.rx = m[0]; cs.rz = m[2]; cs.sq = clamp(m[9], 0.12, 1);
  cam.setViewOffset(W, H, 0, -view.shift, W, H);
  const z = cs.zoom;
  if (z > 1.002 || cs.shake > 0.01) {
    const F = toScreen(0, 0, 0), sh = cs.shake * 9;
    cam.setViewOffset(W, H, F.x - F.x / z + (rand() - 0.5) * sh, -view.shift + F.y - F.y / z + (rand() - 0.5) * sh, W / z, H / z);
  }
}
function resetView() { cs.sxT = SX0; cs.elT = EL_HOME; cs.fwT = FW0; cs.fx = 0; cs.fz = 0; }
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
  K.beginShot(world, d);
  G.shots++; G.phi = d.phi; G.phis[d.owner] = d.phi;
  G.aimDisc = null; G.phase = 'moving'; G.movingT = 0;
  snd.flick(sp); buzz(Math.round(6 + 22 * clamp(sp / DISC_MAX, 0, 1)));
  hud();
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
const OVS = ['menu', 'lobby', 'pass', 'round', 'help'];
function openOv(id) { for (const o of OVS) $(o).classList.toggle('open', o === id); }
const closeOv = () => openOv(null);
const lockSliders = (on) => { $('mu').disabled = on; $('rest').disabled = on; };

function wipeBoard() {
  for (const d of world.discs) removeMesh(d);
  timers.length = 0;
  world = K.makeWorld(); G.aimDisc = null; G.phase = 'wait';
  ptr.id = null; ptr.mode = null;
  snd.slide(0);
}
function newMatch(mode, extra) {
  M = Object.assign({ mode, id: Math.random().toString(36).slice(2, 10), v: 0, round: 1, first: 0, starter: 0, turn: 0, left: [DISCS, DISCS], tw: [0, 0], pts: [0, 0],
    phase: 'play', sum: null, res: null, seats: null, phys: [settings.mu, settings.e], waitT: 0 }, extra);
  return M;
}
function enterMatch() {
  $('app').classList.add('match'); $('count').hidden = true; $('kraft').hidden = true; $('score').hidden = false; $('btnClear').hidden = true;
  closeOv();
  K.setParams({ mu: M.phys[0] / 100, e: M.phys[1] / 100 }); lockSliders(M.mode === 'online');
  scoreHud();
}
function leaveMatch() {
  tutEnd(false);
  if (M && M.mode === 'online') net.leave();
  M = null; seat = 0;
  $('app').classList.remove('match'); $('count').hidden = false; $('kraft').hidden = false; $('score').hidden = true; $('turn').hidden = true; $('btnClear').hidden = false;
  applyPhysics(); lockSliders(false);
}
function scoreHud() {
  if (!M) return;
  const board = K.boardScore(world);
  $('scRound').textContent = M.phase === 'matchEnd' ? 'Partie beendet' : 'Runde ' + M.round + ' von ' + ROUNDS;
  for (const s of [0, 1]) {
    const r = $('scRow' + s), td = r.querySelectorAll('td');
    r.querySelector('span').textContent = nameOf(s);
    td[0].textContent = M.pts[s]; td[1].textContent = M.tw[s]; td[2].textContent = board[s]; td[3].textContent = M.left[s];
    r.classList.toggle('on', M.phase === 'play' && M.turn === s);
  }
  const t = $('turn'), mine = M.mode === 'local' || M.turn === seat;
  t.hidden = M.phase !== 'play';
  t.textContent = M.mode === 'local' ? nameOf(M.turn) + ' ist dran' : mine ? 'Du bist dran' : net.opp ? 'Gegner ist dran' : 'Gegner nicht verbunden';
  t.classList.toggle('me', mine);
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
  M.res = { board, tw: M.tw.slice(), tot, add };
  M.phase = M.round >= ROUNDS ? 'matchEnd' : 'roundEnd';
}
function showRound() {
  if (!M || M.phase === 'play' || !M.res) return;
  const r = M.res, end = M.phase === 'matchEnd', w = r.add[0] === r.add[1] ? -1 : r.add[0] > r.add[1] ? 0 : 1;
  const verb = (s) => (M.mode === 'online' && s === seat ? 'gewinnst' : 'gewinnt');
  let title = 'Runde ' + M.round + ': ' + (w < 0 ? 'unentschieden' : nameOf(w) + ' ' + verb(w));
  if (end) { const mw = M.pts[0] === M.pts[1] ? -1 : M.pts[0] > M.pts[1] ? 0 : 1; title = mw < 0 ? 'Partie unentschieden' : nameOf(mw) + ' ' + verb(mw) + ' die Partie'; }
  $('roundTitle').textContent = title;
  for (const s of [0, 1]) {
    const row = $('rdRow' + s), td = row.querySelectorAll('td');
    row.querySelector('span').textContent = nameOf(s);
    td[0].textContent = r.tw[s] + ' × 20'; td[1].textContent = r.board[s]; td[2].textContent = r.tot[s]; td[3].textContent = '+' + r.add[s];
  }
  $('roundNote').textContent = 'Stand: ' + nameOf(0) + ' ' + M.pts[0] + ' · ' + nameOf(1) + ' ' + M.pts[1];
  $('roundGo').querySelector('b').textContent = end ? 'Revanche' : 'Nächste Runde';
  $('roundMenu').hidden = !end;
  openOv('round'); scoreHud();
  if (end) { snd.twenty(3); confettiFrom(0, 0, 60); }
}
function nextRound() {
  if (!M || M.phase === 'play') return;
  wipeBoard();
  if (M.phase === 'matchEnd') { M.first = 1 - M.first; Object.assign(M, { round: 1, starter: M.first, pts: [0, 0] }); }
  else { M.round++; M.starter = 1 - M.starter; }
  Object.assign(M, { turn: M.starter, left: [DISCS, DISCS], tw: [0, 0], phase: 'play', sum: null, res: null, v: M.v + 1 });
  closeOv(); scoreHud();
  if (M.mode === 'online') net.publish();
  after(0.3, beginTurn);
}
/* ---------- tutorial: four small tasks on the practice board ---------- */
let T = null;
const TUT = [
  { title: 'Schnipsen', text: 'Setz den Finger knapp neben den Stein, auf deiner Seite, und wisch schnell durch ihn hindurch, zur Brettmitte hin.', shot: () => true },
  { title: 'Dosieren', text: 'Je schneller der Finger, desto weiter läuft der Stein. Versuch, ihn im innersten Feld (15) liegen zu lassen oder ins Loch zu treffen.', shot: (r) => r.in20 || r.zone === 15, max: 4, miss: 'Fast. Etwas schneller oder langsamer wischen und nochmal.', setup: () => tutClear() },
  { title: 'Ausrichten', text: 'Tippe unten auf „Ausrichten“. Fass dann den Stein an und schieb ihn auf der Linie zur Seite. Daneben ziehen dreht den Blick, zwei Finger lehnen dich vor.', poll: () => T.sawAim && T.moved && G.mode === 'flick', hint: () => (T.sawAim && T.moved ? 'Gut. Jetzt unten auf „Schnipsen“ tippen, dann kannst du wieder schnipsen.' : null) },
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
  $('tut').hidden = false; $('kraft').hidden = true;
  tutShow();
}
function tutEnd(done) {
  if (!T) return;
  T = null;
  $('tut').hidden = true; $('kraft').hidden = !!M;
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
    phys: M.phys, sum: M.sum, res: M.res, discs: world.discs.filter((d) => d.st === BOARD && d !== G.aimDisc && d.uid).map((d) => [d.uid, d.owner, d.x, d.z]) };
}
const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const pair = (a, lo, hi) => Array.isArray(a) && a.length === 2 && int(a[0], lo, hi) && int(a[1], lo, hi);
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
  return true;
}
function loadState(st) {
  wipeBoard();
  M = { mode: 'online', id: st.id, v: st.v, round: st.round, first: st.first, starter: st.starter, turn: st.turn, left: st.left.slice(), tw: st.tw.slice(), pts: st.pts.slice(),
    phase: st.phase, sum: st.sum, res: st.res, seats: st.seats.slice(), phys: st.phys.slice(), waitT: 0 };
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
  $('linkBox').hidden = false;
  $('lobbyHelp').textContent = 'Die andere Person scannt den Code mit der Handykamera oder öffnet den Link. Dann beginnt die Partie von selbst. Ein Konto braucht niemand.';
  if (qrFor !== url && window.qrcode) {
    qrFor = url;
    try { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); $('linkQr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 3, scalable: true }); } catch (e) { $('linkQr').textContent = ''; }
  }
  $('linkUrl').textContent = url.replace(/^https?:\/\//, '');
  const waited = performance.now() - net.since;
  t.textContent = up ? (net.others.length ? 'Mitspieler gefunden, das Brett wird aufgebaut' : 'Warte auf die zweite Person') : waited > 12000 ? 'Keine Verbindung. Internet prüfen; es wird weiter versucht' : 'Verbinde';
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
let pinch = null, lastTap = 0, gaugeTimer = 0;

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
const GAUGE_MAX = 250;      // cm/s at the right end of the strength display; harder shots simply sit at the end
const gPos = (v) => clamp(v / GAUGE_MAX, 0, 1) * 100;
const ms = (v) => (v / 100).toFixed(2).replace('.', ',');
function showGauge(speed, finger) {
  $('gaugeText').textContent = 'Finger ' + ms(finger) + ' · Stein ' + ms(speed) + ' m/s';
  const [lo, hi] = vMid();
  $('gaugeZone').style.left = gPos(lo) + '%'; $('gaugeZone').style.width = (gPos(hi) - gPos(lo)) + '%';
  $('gaugeMark').style.left = gPos(speed) + '%';
  $('gauge').classList.add('show');
  clearTimeout(gaugeTimer);
  gaugeTimer = setTimeout(() => $('gauge').classList.remove('show'), 2600);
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
  const f = flickVector(strokeDir(ps), peakSpeed(last.t), ps.x, ps.y, p);
  if (!f || f.inward <= 0.1) { ptr.mode = 'dead'; return; }
  if (f.finger < MIN_FINGER) return voidStroke('Zu zaghaft');
  ptr.mode = 'done';
  showGauge(f.speed, f.finger);
  launch(d, f.vx, f.vz, f.w + (rand() - 0.5) * 1.5);
}
function twoFingers() { const a = [...touches.values()]; return { d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 }; }
function focusAt(x, y) {
  if (cs.fwT > 0.1) return;
  const b = toBoard(x, y, 0);
  if (b) { const r = Math.hypot(b.x, b.z), k = (r > 26 ? 26 / r : 1) * sg(); cs.fx = b.x * k; cs.fz = b.z * k; }
}
gl.addEventListener('pointerdown', (e) => {
  snd.resume();
  if (e.isPrimary) { touches.clear(); pinch = null; }        // a first finger means no other is down, whatever was left over
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try { gl.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  if (G.mode === 'aim' && touches.size === 2) {       // second finger: lean forward or back
    ptr.id = null; ptr.mode = null;
    const t = twoFingers();
    pinch = { d0: Math.max(20, t.d), f0: cs.fwT };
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
  if (pinch) { if (touches.size >= 2) cs.fwT = clamp(pinch.f0 + Math.log2(twoFingers().d / pinch.d0) * 0.85, 0, 1); return; }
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
const HINTS = { flick: '<b>Schnipsen:</b> Finger neben den Stein setzen und schnell durch ihn hindurchwischen', aim: '<b>Ausrichten:</b> ziehen = umsehen · Stein anfassen = verschieben · zwei Finger = vorlehnen' };
function setMode(m) {
  G.mode = m;
  $('modeFlick').setAttribute('aria-pressed', String(m === 'aim'));
  $('modeFlick').textContent = m === 'aim' ? 'Schnipsen' : 'Ausrichten';        // the button names where it leads
  $('hint').innerHTML = HINTS[m];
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
click('kMinus', () => nudgeSens(-5));
click('kPlus', () => nudgeSens(5));
click('btnMenu', () => { net.fresh = false; $('joinChip').hidden = true; $('mResume').hidden = !M; $('sensPanel').hidden = true; openOv('menu'); lobbyUi(); });
click('mResume', () => { if (M && M.phase !== 'play') showRound(); else closeOv(); });
click('mSolo', startSolo);
click('mTut', startTutorial);
click('tutSkip', () => tutEnd(false));
click('mHelp', () => { $('helpProbe').hidden = !net.link; $('helpText').scrollTop = 0; openOv('help'); });
click('helpBack', () => { openOv('menu'); lobbyUi(); });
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
function showSliders() { for (const [id, key, fmt] of SLIDERS) { $(id).value = settings[key]; $(id + 'Out').textContent = fmt(settings[key]); } $('kVal').textContent = 'Kraft ' + settings.sens + ' %'; }
const nudgeSens = (d) => { settings.sens = clamp(settings.sens + d, 50, 200); showSliders(); saveSettings(); };
for (const [id, key] of SLIDERS) $(id).addEventListener('input', () => { settings[key] = +$(id).value; showSliders(); applyPhysics(); saveSettings(); });
click('btnDefaults', () => { Object.assign(settings, { sens: 100, mu: 10, e: 80, off: 25 }); showSliders(); applyPhysics(); saveSettings(); });
showSliders();

/* ---------- frame loop ---------- */
const panOf = (x, z) => clamp((toScreen(x, 0, z).x / view.W - 0.5) * 1.3, -0.65, 0.65);
function drainEvents(dtSim) {
  if (!world.ev.length) return;
  const t0 = world.time - dtSim, knocks = [];
  for (const e of world.ev) {
    const at = clamp(e.t - t0, 0, 0.05);
    if (e.k === 'dd') {
      if (e.v < 3) continue;
      knocks.push({ name: e.ditch ? 'wall' : 'clack', v: e.v, at, pan: panOf(e.x, e.z), key: Math.min(e.a, e.b) + ':' + Math.max(e.a, e.b), tune: (tuneOf(e.a) + tuneOf(e.b)) / 2 });
      if (e.v > 150) buzz(8);
    } else if (e.k === 'peg') { if (e.v >= 3) knocks.push({ name: 'peg', v: e.v, at, pan: panOf(e.x, e.z), key: 'p' + e.a + ':' + Math.round(e.x) + ':' + Math.round(e.z), tune: 1 }); }
    else if (e.k === 'wall') { if (e.v >= 8) knocks.push({ name: 'wall', v: e.v * 0.8, at, pan: panOf(e.x, e.z), key: 'w' + e.a, tune: tuneOf(e.a) }); }
    else if (e.k === 'ditch') { snd.ditch(e.v, at, panOf(e.x, e.z)); dustAt(e.x, e.z); pop('Raus!', 'sad', e.x * 0.94, e.z * 0.94); }
    else if (e.k === 'hole') { snd.hole(at); buzz(22); }
    else if (e.k === 'rim') { snd.rim(at); pop('Zu schnell!', 'sad', 0, -3); }
  }
  world.ev.length = 0;
  snd.knocks(knocks);
}
function tick(dt) {
  const k = 1 - Math.exp(-dt * 12);
  cs.sx += (cs.sxT - cs.sx) * k; cs.el += (cs.elT - cs.el) * k; cs.fw += (cs.fwT - cs.fw) * k;
  const now = performance.now();
  for (let i = timers.length - 1; i >= 0; i--) {
    const t = timers[i];
    t.t -= dt;
    if (t.t <= 0) { timers.splice(timers.indexOf(t), 1); t.fn(); }
  }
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
  flameSprite.scale.set(5 * (0.9 + 0.15 * fl), 8.5 * fl, 1);
  for (const b of bokeh) b.material.opacity = b.userData.o * (0.75 + 0.25 * Math.sin(now / 1000 * b.userData.f + b.userData.ph));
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

if (TEST) window.__crok = { G, K, C, cs, view, settings, tick, render, toScreen, toBoard, discPx, ptr, setMode, world: () => world, launch, placeCamera, flickVector, snd, DISC_MAX, net, M: () => M, seat: () => seat, packState, validState, startLocal, startSolo, nextRound, startTutorial, T: () => T };
click('btnSens', () => { $('sensPanel').hidden = !$('sensPanel').hidden; });
