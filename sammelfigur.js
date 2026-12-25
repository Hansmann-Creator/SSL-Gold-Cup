/* Die Figuren am Brett. Einheiten: cm, wie im Spiel. Ursprung: Mitte der hinteren Tischkante auf Tischhöhe, die Figur schaut nach +z (zum Spieler).
   sammelfigur(THREE, wer, farbe, modell) -> { group, setMood, setGreif, setUmsehen, setFarbe, update(zeit, blick), mood, kopf, arme }. Setzt die Teile aus modell-*.js zusammen, dazu Augen, Mimik, Strick, Samt und Ärmel. Bewegt wird sie von bewegung.js. */
import { MOODS, belebe, gelenke } from './bewegung.js';
import { netz, fell } from './modell.js';

/* Was die Figuren unterscheidet. kopf: Höhe und Grösse; mund: Höhe, Breite, Beginn der Falte unter der Nase; iris: hell, mittel, Rand; pupille: Breite, Höhe;
   braue: Farbe, x, y; lid: Ruhestellung oben, unten; form: Breite von Rumpf und Schulter; ohr: x, y, z, Neigung. */
const BRAUN = ['#c98a4e', '#7a4420', '#2a1206'];
const ART = {
  fuchs: { kopf: [45.5, 1.16], mund: [-7.0, 0.8, -4.4], iris: ['#ffc44d', '#c8691a', '#4a1c08'], pupille: [70, 78], haut: '#b64f16', wimper: '#2c130d', braue: ['#4a2013', 2.6, 7.9], lid: [-0.84, 0.74], form: [1, 12.6], ohr: [7.4, 9.0, -2, 0.3], nase: [-2.75, 19.3, 2.35, 1.9, 1.5, '#24110f'], wolle: '#35805a', bund: '#f3e6cc' },
  baer: { kopf: [45.5, 1.1], mund: [-7.1, 0.86, -4.2], iris: BRAUN, pupille: [74, 78], haut: '#7d4826', wimper: '#25110a', braue: ['#3a1d0e', 2.6, 7.7], lid: [-0.82, 0.72], form: [1.1, 13.8], ohr: [10.6, 9.4, -2, 0.5], nase: [-2.4, 15.7, 3.0, 2.3, 1.7, '#24110f'], wolle: '#2b5a8f', bund: '#f4ead6',
    bild: ['............', '.....#......', '...#.#.#....', '....###.....', '..#######...', '....###.....', '...#.#.#....', '.....#......', '............', '...........#', '............', '............'] },
  hase: { kopf: [43, 1.12], mund: [-7.0, 0.72, -4.0], iris: ['#d79a62', '#8a4f2a', '#331508'], pupille: [74, 82], haut: '#dfc09a', wimper: '#4a2a1c', braue: ['#8a5f42', 2.8, 7.6], lid: [-0.86, 0.76], form: [0.96, 12.4], ohr: [5.2, 11.2, -2, 0.15], nase: [-3.0, 13.75, 1.5, 1.2, 1.0, '#e27f86'], wolle: '#cf5b74', bund: '#fbe9dc', blick: 1,
    bild: ['............', '...##.##....', '..#######...', '..#######...', '...#####....', '....###.....', '.....#......', '............', '............', '...........#', '#.........##', '...........#'] },
  katze: { kopf: [43, 1.16], mund: [-6.8, 0.74, -3.9], iris: ['#d8f07a', '#7fae35', '#24380c'], pupille: [46, 80], haut: '#9089a0', wimper: '#2a2333', braue: ['#4a4256', 2.8, 7.5], lid: [-0.8, 0.72], form: [0.97, 12.4], ohr: [7.8, 8.6, -2, 0.3], nase: [-2.8, 14.1, 1.5, 1.15, 1.0, '#e58a92'], wolle: '#7a4a94', bund: '#f0d9a0', blick: 1,
    bild: ['............', '..#.....#...', '............', '.....#......', '............', '..#.....#...', '............', '...........#', '............', '..#.....#...', '............', '.....#......'] },
  rentier: { kopf: [44, 1.08], mund: [-8.1, 0.86, -5.0], iris: BRAUN, pupille: [74, 82], haut: '#c9a27c', wimper: '#2c150c', braue: ['#4a2814', 2.6, 8.9], lid: [-0.86, 0.74], form: [1, 12.6], ohr: [10.4, 8, -2.5, 1.35], wolle: '#ae2a33', bund: '#fff1dc',
    bild: ['.....#......', '...#.#.#....', '....###.....', '..#######...', '....###.....', '...#.#.#....', '.....#......', '............', '...........#', '#.#.#.#.#.#.', '...........#', '............'] },
  santa: { kopf: [46.5, 1.14], mund: [-7.0, 0.82], iris: ['#a9dcea', '#3f8aa8', '#123446'], pupille: [60, 60], haut: '#e2a386', wimper: '#8a4a36', braue: ['', 1.9, 6.7], lid: [-0.6, 0.4], form: [1, 14.2] },
  oskar: { kopf: [46, 1.12], mund: [-7.0, 0.82], iris: ['#b5d6a2', '#5a8a5c', '#1c3a22'], pupille: [62, 62], haut: '#e6ad8a', wimper: '#7a3a20', braue: ['', 1.9, 6.6], lid: [-0.8, 0.56], form: [1.06, 13.8] },
  frida: { kopf: [46, 1.12], mund: [-6.9, 0.72], iris: BRAUN, pupille: [64, 64], haut: '#a86a46', wimper: '#1c0a06', braue: ['#2a120c', 2.2, 6.9], lid: [-0.76, 0.64], form: [0.94, 12.0], wolle: '#d2952c', bund: '#d2952c', blick: 1 }
};

export function sammelfigur(THREE, wer, farbe, M) {
  const A = ART[wer], sa = wer === 'santa', fr = wer === 'frida', os = wer === 'oskar', tier = !sa && !fr && !os, V = (x, y, z) => new THREE.Vector3(x, y, z), Farb = (c) => new THREE.Color(c), phys = (o) => new THREE.MeshPhysicalMaterial(o);
  const group = new THREE.Group(), rumpf = new THREE.Group(), kopf = new THREE.Group(); group.add(rumpf); rumpf.add(kopf);
  kopf.position.set(0, A.kopf[0], -8.5); kopf.scale.setScalar(A.kopf[1]);
  const add = (p, geo, mat, x = 0, y = 0, z = 0, schatten = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = schatten; m.receiveShadow = true; p.add(m); return m; };
  const teamM = [], hellM = [], UP = V(0, 1, 0), Q0 = V(0, 0, 0);

  /* ---------- Stoffe ---------- */
  const leinwand = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
  const alsTextur = (c, srgb, rep) => { const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const WEISS = { r: 1, g: 1, b: 1 };
  // Aus einem Höhenbild (0..1, kachelbar) werden Relief und Schatten in den Tiefen
  function relief(w, h, hoehe, kraft, tief, ton = null) {
    const H = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) H[y * w + x] = hoehe((x + 0.5) / w, (y + 0.5) / h);
    const at = (x, y) => H[((y + h) % h) * w + (x + w) % w], bild = (f) => leinwand(w, h, (c) => { const d = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) f(d.data, (y * w + x) * 4, x, y); c.putImageData(d, 0, 0); });
    const nm = bild((d, i, x, y) => { const a = (at(x - 1, y) - at(x + 1, y)) * kraft, b = (at(x, y + 1) - at(x, y - 1)) * kraft, l = 127 / Math.hypot(a, b, 1); d[i] = 128 + a * l; d[i + 1] = 128 + b * l; d[i + 2] = 128 + l; d[i + 3] = 255; });
    const fm = bild((d, i, x, y) => { const v = 255 * (tief + (1 - tief) * Math.min(1, at(x, y) * 1.15)); const c = ton ? ton(x / w, y / h) : WEISS; d[i] = Math.min(255, v * 1.02 * c.r); d[i + 1] = v * c.g; d[i + 2] = v * 0.98 * c.b; d[i + 3] = 255; });
    return { normalMap: alsTextur(nm, false, true), map: alsTextur(fm, true, true) };
  }
  // Eine rechte Masche: zwei Schlingen, die sich unten treffen; u, v in Maschen
  const masche = (u, v) => { let b = 0; const x = Math.abs((((u % 1) + 1) % 1) - 0.5), vv = ((v % 1) + 1) % 1; for (const k of [0, 1]) { const y = vv + k * 1; if (y > 1.45) continue; const c = 0.1 + 0.2 * y, d = (x - c) / 0.17; if (Math.abs(d) < 1) b = Math.max(b, Math.sqrt(1 - d * d) * (0.55 + 0.45 * Math.sin(Math.min(1, y / 1.45) * 3.14)) * (0.9 + 0.1 * Math.sin((y * 3 + d) * 9))); } return b; };
  const glattStrick = () => relief(256, 256, (u, v) => masche(u * 4, v * 5), 5, 0.42);
  const rippen = () => relief(256, 256, (u, v) => { const x = (u * 4) % 1, k = Math.pow(Math.max(0, Math.sin(x * 3.1416)), 0.7); return k * (0.45 + 0.55 * masche(u * 4, v * 5)); }, 6, 0.32);
  /* Zopfmuster: in der Mitte ein dicker Zopf aus drei Strängen, daneben zwei gedrehte Kordeln, dazwischen Perlmuster */
  const zopf = () => relief(512, 512, (u, v) => {
    let h = 0.2 + 0.12 * Math.max(0, Math.sin(u * 201) * Math.sin(v * 151 + Math.floor(u * 32) * 3.14));
    const strang = (mitte, s, n, amp, per, dick, y) => { const p = 6.2832 * (y / per + s / n), x = mitte + amp * Math.sin(p), t = Math.cos(p * (n === 3 ? 2 : 1)), dx = (u - x) / dick; if (Math.abs(dx) >= 1) return; const r = Math.sqrt(1 - dx * dx), st = masche(dx * 1.0 + 0.5 + (n === 3 ? 0.5 : 0), y * 26); h = Math.max(h, r * (0.68 + 0.17 * t) * (0.72 + 0.28 * st) + 0.1); };
    for (let s = 0; s < 3; s++) strang(0.5, s, 3, 0.125, 0.5, 0.088, v);
    for (const m of [0.16, 0.84]) for (let s = 0; s < 2; s++) strang(m, s, 2, 0.032, 0.25, 0.045, m > 0.5 ? v : 1 - v);
    for (const m of [0.0, 1.0, 0.285, 0.715]) { const d = (u - m) / 0.022; if (Math.abs(d) < 1) h = Math.max(h, Math.sqrt(1 - d * d) * (0.5 + 0.16 * masche(d * 0.5 + 0.5, v * 26))); }
    return h;
  }, 7, 0.46);
  // Strickbild: 12 mal 12 Maschen in zwei Farben
  const norweger = () => { const a = Farb(A.wolle).convertLinearToSRGB(), b = Farb(A.bund).convertLinearToSRGB(); return relief(512, 512, (u, v) => masche(u * 12, v * 12), 5, 0.42, (u, v) => (A.bild[Math.floor(v * 12)][Math.floor(u * 12)] === '#' ? b : a)); };
  const wolle = (col, r, nx = 1, ny = 1) => { const t = { map: r.map.clone(), normalMap: r.normalMap.clone() }; for (const k in t) { t[k].repeat.set(nx, ny); t[k].needsUpdate = true; } return phys({ color: col, ...t, normalScale: new THREE.Vector2(1, 1), roughness: 0.92, specularIntensity: 0.35, sheen: 0.7, sheenRoughness: 0.5, sheenColor: Farb(col).lerp(Farb('#fff'), 0.35) }); };
  const team = (m) => { teamM.push(m); return m; };
  const samt = phys({ color: '#ffffff', vertexColors: true, roughness: 0.95, specularIntensity: 0.18, sheen: 1, sheenRoughness: 0.32, sheenColor: Farb('#e0483f') });
  const gold = new THREE.MeshStandardMaterial({ color: 0xe6b04a, metalness: 0.95, roughness: 0.26, envMapIntensity: 2.6 });

  /* ---------- Schlauch, der sich jederzeit neu biegen lässt ---------- */
  class Rohr {
    constructor(n, m, mat, p, zu = false) { Object.assign(this, { n, m, zu }); const a = (n + 1) * (m + 1), g = this.g = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a * s), s)); const ix = []; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = i * (m + 1) + j, b = q + m + 1; ix.push(q, q + 1, b, b, q + 1, b + 1); } g.setIndex(ix); this.mesh = add(p, g, mat); this.mesh.frustumCulled = false; }
    // C: n+1 Mittelpunkte; N0: Richtung, in der der Winkel 0 liegt; r(t, a): Halbmesser; flach: Dicke quer dazu; cm: Kachelgrösse [um, entlang]
    setze(C, N0, r, flach = 1, um = 1, laengs = 0) {
      const { n, m, zu } = this, P = this.g.attributes.position, N = this.g.attributes.normal, U = this.g.attributes.uv, T = V(0, 0, 0), A = V(0, 0, 0), B = V(0, 0, 0), q = V(0, 0, 0), e = V(0, 0, 0), f = V(0, 0, 0); let L = 0;
      for (let i = 0; i <= n; i++) {
        const a = C[i > 0 ? i - 1 : zu ? n - 1 : 0], b = C[i < n ? i + 1 : zu ? 1 : n]; T.copy(b).sub(a).normalize(); const nn = typeof N0 === 'function' ? N0(i / n) : N0; A.copy(nn).addScaledVector(T, -nn.dot(T)).normalize(); B.crossVectors(T, A); if (i) L += C[i].distanceTo(C[i - 1]);
        for (let j = 0; j <= m; j++) { const w = j / m * 6.28319, R = r(i / n, w), k = i * (m + 1) + j; P.setXYZ(k, C[i].x + (A.x * Math.cos(w) + B.x * Math.sin(w) * flach) * R, C[i].y + (A.y * Math.cos(w) + B.y * Math.sin(w) * flach) * R, C[i].z + (A.z * Math.cos(w) + B.z * Math.sin(w) * flach) * R); U.setXY(k, j / m * um, laengs ? L / laengs : i / n); }
      }
      for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const k = i * (m + 1) + j, o = i > 0 ? k - m - 1 : zu ? (n - 1) * (m + 1) + j : k, u = i < n ? k + m + 1 : zu ? m + 1 + j : k, l = j > 0 ? k - 1 : k + m - 1, rr = j < m ? k + 1 : k - m + 1; e.fromBufferAttribute(P, u); q.fromBufferAttribute(P, o); e.sub(q); f.fromBufferAttribute(P, rr); q.fromBufferAttribute(P, l); f.sub(q); q.crossVectors(f, e).normalize(); N.setXYZ(k, q.x, q.y, q.z); }
      P.needsUpdate = N.needsUpdate = U.needsUpdate = true; return this;
    }
  }
  const punkte = (pts, n, zu = false) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : V(...p))), zu); return zu ? Array.from({ length: n + 1 }, (_, i) => c.getPoint(i / n)) : c.getSpacedPoints(n); };
  const stufen = (l) => (t) => { const k = t * (l.length - 1), i = Math.min(l.length - 2, Math.floor(k)), f = k - i, w = f * f * (3 - 2 * f); return l[i] + (l[i + 1] - l[i]) * w; };
  const rohr = (p, pts, rad, mat, { n = 24, m = 12, N0 = V(1, 0, 0), flach = 1, um = 1, laengs = 0, zu = false, rund = true } = {}) => { const R = stufen(rad), k = (t) => (rund && !zu ? Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - Math.min(t, 1 - t) * n / 1.5) ** 2)) : 1); return new Rohr(n, m, mat, p, zu).setze(punkte(pts, n, zu), N0, (t) => R(t) * k(t) + 1e-3, flach, um, laengs).mesh; };

  /* ---------- Teile aus dem Modell ---------- */
  const T = M.teile, haar = phys({ vertexColors: true, roughness: 0.85, sheen: 0.5, sheenRoughness: 0.5, sheenColor: Farb('#ffe2c4'), specularIntensity: 0.4 });
  const teil = (p, name, mat = haar, pelz = null, sp = false) => { const g = new THREE.Group(); p.add(g); add(g, netz(THREE, T[name], sp), mat); if (pelz) g.add(fell(THREE, netz(THREE, T[name + 'F'], sp), pelz)); return g; };
  const feld = (H, x0, x1, nx, y0, y1, ny) => (x, y) => { const u = Math.max(0, Math.min(nx - 1.001, (x - x0) / (x1 - x0) * (nx - 1))), v = Math.max(0, Math.min(ny - 1.001, (y - y0) / (y1 - y0) * (ny - 1))), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, h = (q, w) => H[w * nx + q]; return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
  const gesicht = feld(M.hoehe, -14, 14, 57, -14, 14, 57), ohren = []; let schwanz = null, bart = null, schnauz = null;
  const brille = (r, x, y, zb, d) => { for (const s of [-1, 1]) { const o = add(kopf, new THREE.TorusGeometry(r, d, 12, 56), gold, s * x, y, zb); o.rotation.y = s * 0.14; rohr(kopf, [[s * (x + r * 0.97), y + 0.6, zb - 0.6], [s * (x + r + 3.1), y + 0.8, zb - 5], [s * 12.4, y, -1]], [d * 0.85, d * 0.85], gold, { n: 14, m: 8 }); } const i = x - r; rohr(kopf, [[-i - 0.1, y + 0.6, zb], [0, y + 1.2, zb + 0.35], [i + 0.1, y + 0.6, zb]], [d * 0.9, d * 0.9], gold, { n: 10, m: 8 }); };
  const sommersprossen = (col, l) => { const m = phys({ color: col, roughness: 0.7 }); for (const [x, y, g] of l) for (const s of [-1, 1]) { const p = [s * x + 0.35 * Math.sin(x * 9 * s), y + 0.3 * Math.sin(y * 7 + s)], o = add(kopf, new THREE.SphereGeometry(g, 10, 8), m, ...p, gesicht(...p) + 0.01, false); o.scale.z = 0.3; } };
  if (tier) {
    teil(kopf, 'kopf', haar, { lagen: 11 });
    for (const s of [-1, 1]) { const o = teil(kopf, s < 0 && T.ohr2 ? 'ohr2' : 'ohr', haar, { lagen: 7 }, s < 0), [x, y, z, w] = A.ohr; o.position.set(s * x, y, z); ohren.push({ o, s, grund: [0.08, -s * 0.16, -s * w] }); }
    if (T.schwanz) { schwanz = teil(group, 'schwanz', haar, { lagen: wer === 'fuchs' ? 9 : 7, laenge: wer === 'fuchs' ? 3.2 : 1.8 }); schwanz.position.set(15, -8, -24); }
    if (wer === 'rentier') {
      add(kopf, new THREE.SphereGeometry(2.75, 32, 24), phys({ color: '#e3141a', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, emissive: '#c00a0c', emissiveIntensity: 0.45 }), 0, -2.7, 17.4).scale.set(1.06, 0.96, 0.95);
      teil(kopf, 'geweih', phys({ vertexColors: true, roughness: 0.6, sheen: 0.5, sheenColor: Farb('#ffd8a8') }));
      // eine kleine Lichterkette, um beide Stangen gewickelt
      const kabel = phys({ color: '#1f4a2c', roughness: 0.6 }), bunt = ['#ff3b30', '#ffc53a', '#3fd06a', '#4aa3ff'].map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.5, roughness: 0.3 })), birne = new THREE.SphereGeometry(0.62, 14, 10).scale(1, 1.35, 1);
      for (const s of [-1, 1]) { const c = punkte(M.ranken[0].map(([x, y, z]) => [s * x, y, z]), 60), q = c.slice(8, 57).map((p, i) => { const a = i * 0.62; return [p.x + Math.cos(a) * 1.55, p.y + Math.sin(a) * 0.5, p.z + Math.sin(a) * 1.55]; }); rohr(kopf, q, [0.17, 0.17], kabel, { n: 90, m: 5 }); q.forEach((p, i) => { if (i % 10 === 2) { const b = add(kopf, birne, bunt[(i / 10 | 0) % 4 + (s > 0 ? 0 : -(i / 10 | 0) % 4 + (3 - (i / 10 | 0) % 4))], p[0], p[1] - 0.75, p[2] + 0.35, false); add(b, new THREE.CylinderGeometry(0.34, 0.4, 0.45, 10), kabel, 0, 0.85, 0, false); } }); }
    } else {
    const [ny, nz, nx, nh, nt, nc] = A.nase, nm = phys({ color: nc, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12 }), g = new THREE.SphereGeometry(1, 28, 20), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), k = y < 0 ? 1 + 0.55 * y : 1 - 0.12 * y; P.setX(i, P.getX(i) * k); if (y > 0) P.setY(i, y * 0.8); } g.computeVertexNormals(); add(kopf, g, nm, 0, ny, nz).scale.set(nx, nh, nt); }
    if (wer === 'hase' || wer === 'katze') { const bm = phys({ color: '#fffaf2', roughness: 0.4 }); for (const s of [-1, 1]) for (const [y, dy] of [[-4.0, 1.3], [-4.9, 0], [-5.8, -1.4]]) { const z = gesicht(3.0, y); rohr(kopf, [[s * 3.0, y, z - 0.2], [s * 8.4, y + dy * 0.9 + 0.3, z + 1.2], [s * 14.5, y + dy * 2 - 0.4, z - 1.6]], [0.11, 0.09, 0.03], bm, { n: 14, m: 5 }).castShadow = false; } }
  } else {
    const haut = phys({ vertexColors: true, roughness: 0.5, sheen: 0.35, sheenRoughness: 0.5, sheenColor: Farb('#ff9a80'), clearcoat: 0.15, clearcoatRoughness: 0.45 }); teil(kopf, 'gesicht', haut);
    if (!fr) { teil(kopf, 'haar'); bart = teil(kopf, 'bart', haar, { lagen: 4, hebe: 0.14, tiefe: 0.86 }); schnauz = teil(kopf, 'schnauzer', haar, { lagen: 4, hebe: 0.12, tiefe: 0.88 }); }
    if (sa) {
      teil(kopf, 'muetze', samt); teil(kopf, 'rand', haar, { lagen: 9, dichte: 3.2 }); teil(kopf, 'bommel', haar, { lagen: 10, dichte: 3.2 }).position.set(17.5, 9.4, 2.2); brille(3.75, 4.7, 2.0, 14.2, 0.24);
    } else if (os) {
      const h = teil(kopf, 'muetze', team(phys({ color: farbe, vertexColors: true, roughness: 0.92, specularIntensity: 0.3, sheen: 0.7, sheenRoughness: 0.5 }))); h.scale.y = 0.88; h.position.y = 1.5;
      const bm = haar.clone(), b = teil(kopf, 'bommel', bm, { lagen: 11, dichte: 2.6, laenge: 2.4 }); b.position.set(0, 24, -0.6); hellM.push(bm, b.children[1].material);
      sommersprossen('#c4774c', [[3.2, -0.6, 0.17], [4.6, -1.3, 0.2], [6.0, -0.5, 0.16], [7.2, -1.4, 0.19], [5.6, -2.3, 0.17]]);
    } else {
      teil(kopf, 'haare', phys({ vertexColors: true, roughness: 0.5, sheen: 0.6, sheenRoughness: 0.4, sheenColor: Farb('#b0644a'), clearcoat: 0.12, clearcoatRoughness: 0.5 })); brille(4.55, 5.05, 1.5, 14.0, 0.3);
      rohr(kopf, Array.from({ length: 17 }, (_, i) => { const a = i / 16 * Math.PI; return [14.4 * Math.cos(a), 0.5 + 14.6 * Math.sin(a), 0.4 + 5.6 * Math.sin(a) ** 0.8]; }), [1.3, 1.9, 2.1, 1.9, 1.3], team(wolle(farbe, rippen())), { n: 60, m: 16, N0: V(0, 0, 1), flach: 0.62, um: 2, laengs: 5 });
      for (const s of [-1, 1]) { const ri = add(kopf, new THREE.TorusGeometry(1.5, 0.34, 12, 32), gold, s * 11.9, -5.2, 1.2); ri.rotation.y = s * 0.5; add(kopf, new THREE.SphereGeometry(0.5, 14, 10), gold, s * 11.9, -3.4, 1.2); }
      sommersprossen('#75391f', [[2.9, -2.2, 0.17], [4.2, -3.0, 0.2], [5.5, -2.6, 0.17], [6.8, -3.2, 0.2], [5.0, -4.0, 0.16], [7.6, -2.3, 0.15]]);
    }
  }

  /* ---------- Augen ---------- */
  const { x: AX, y: AY, r: RA } = M.auge, augen = [], IW = tier ? 0.98 : fr ? 0.8 : 0.72;
  const irisT = alsTextur(leinwand(256, 256, (x) => {
    const [hell, mitte, rand] = A.iris; x.translate(128, 128); let g = x.createRadialGradient(0, 0, 20, 0, 0, 126); g.addColorStop(0, mitte); g.addColorStop(0.45, mitte); g.addColorStop(0.8, mitte); g.addColorStop(0.93, rand); g.addColorStop(1, rand); x.fillStyle = g; x.fillRect(-128, -128, 256, 256);
    let z = 5; const rnd = () => (z = (z * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 260; i++) { const a = rnd() * 6.283, r0 = 48 + rnd() * 14, r1 = 74 + rnd() * 36; x.strokeStyle = rnd() > 0.35 ? hell : rand; x.globalAlpha = 0.1 + rnd() * 0.28; x.lineWidth = 0.8 + rnd() * 1.8; x.beginPath(); x.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); x.lineTo(Math.cos(a + 0.05) * r1, Math.sin(a + 0.05) * r1); x.stroke(); }
    x.globalAlpha = 0.75; g = x.createRadialGradient(0, 62, 6, 0, 50, 74); g.addColorStop(0, hell); g.addColorStop(1, 'rgba(255,200,90,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 108, 0, 7); x.fill(); x.globalAlpha = 0.55; g = x.createLinearGradient(0, -128, 0, 20); g.addColorStop(0, '#0a0403'); g.addColorStop(1, 'rgba(10,4,3,0)'); x.fillStyle = g; x.fillRect(-128, -128, 256, 150);
    x.globalAlpha = 1; x.filter = 'blur(2.5px)'; x.fillStyle = '#070303'; x.beginPath(); x.ellipse(0, 0, ...A.pupille, 0, 0, 7); x.fill();
  }), true);
  const kappe = (r, th) => { const g = new THREE.SphereGeometry(r, 40, 12, 0, 6.28319, 0, th).rotateX(Math.PI / 2), P = g.attributes.position, U = g.attributes.uv, k = 0.5 / Math.sin(th) / r; for (let i = 0; i < P.count; i++) U.setXY(i, 0.5 + P.getX(i) * k, 0.5 + P.getY(i) * k); return g; };
  const lidM = phys({ color: A.haut, roughness: 0.75, sheen: 0.4, sheenColor: Farb('#ffc090'), side: THREE.DoubleSide }), wimper = phys({ color: A.wimper, roughness: 0.6 }), licht = new THREE.MeshBasicMaterial({ color: '#fffaf0' }), licht2 = new THREE.MeshBasicMaterial({ color: '#e8c79a', transparent: true, opacity: 0.32, depthWrite: false });
  for (const s of [-1, 1]) {
    const a = new THREE.Group(), ball = new THREE.Group(); a.position.set(s * AX, AY, gesicht(AX, AY) - RA * (tier ? 0.44 : 0.4)); kopf.add(a); a.add(ball); a.rotation.y = s * (tier ? 0.16 : 0.08);
    add(ball, new THREE.SphereGeometry(RA, 28, 20), phys({ color: '#fdf5ea', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.04 }));
    const ir = add(ball, kappe(RA * 1.014, IW), phys({ map: irisT, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.02 }), 0, 0, 0, false); ir.rotation.y = -s * (tier ? 0.13 : 0.06);
    const gl = new THREE.Group(), punkt = (r, x, y, m) => { const o = add(gl, new THREE.CircleGeometry(r, 20), m, 0, 0, 0, false); o.position.set(x, y, Math.sqrt(1 - x * x - y * y)).multiplyScalar(RA * 1.04); o.quaternion.setFromUnitVectors(V(0, 0, 1), o.position.clone().normalize()); o.receiveShadow = false; }; a.add(gl); punkt(RA * 0.19, -0.27, 0.36, licht); punkt(RA * 0.08, -0.03, 0.47, licht); punkt(RA * 0.13, 0.27, -0.33, licht2);
    const lid = (unten) => { const l = new THREE.Group(), g = new THREE.SphereGeometry(RA * 1.075, 36, 12, 0, 6.28319, 0, Math.PI / 2); if (unten) g.rotateX(Math.PI); const m = add(l, g, lidM); m.castShadow = false;
      const q = [], d = tier || fr ? 0.3 : 0.17; for (let i = 0; i <= 20; i++) { const w = i / 20 * Math.PI; q.push([Math.cos(w) * RA * 1.08, 0, Math.sin(w) * RA * 1.08]); } rohr(l, q, unten ? [d * 0.5, d * 0.5, d * 0.5] : [d * 0.6, d * 1.1, d * 0.6], wimper, { n: 24, m: 8, N0: UP }).castShadow = false; if (A.blick && !unten) for (const k of [0.25, 0.5, 0.75]) { const x = s * Math.cos(k) * RA * 1.07, z = Math.sin(k) * RA * 1.07; rohr(l, [[x, 0, z], [x * 1.13, 0.2, z * 1.1], [x * 1.23, 0.95, z * 1.13]], [0.2, 0.16, 0.05], wimper, { n: 8, m: 6 }).castShadow = false; } a.add(l); return l; };
    augen.push({ s, a, z0: a.position.z, ball, gl, oben: lid(false), unten: lid(true), o: 0, u: 0 });
  }

  /* ---------- Brauen: bewegen sich stufenlos ---------- */
  const brauen = [], [BF, BX, BY] = A.braue, BR = sa || os;
  for (const s of [-1, 1]) { const b = new THREE.Group(), i = new THREE.Group(); kopf.add(b); b.add(i); if (!BR) { rohr(i, [[0, -0.3, 0], [s * 1.9, 0.75, 0.05], [s * 4.0, 0.8, -0.7], [s * 5.7, -0.2, -2.0]], [0.3, 0.56, 0.46, 0.1], phys({ color: BF, roughness: 0.9, sheen: 0.6, sheenColor: Farb('#c07850') }), { n: 20, m: 10, N0: UP, flach: 0.7 }); } else teil(i, 'braue', haar, { lagen: 4 }, s < 0).scale.set(1, 1.35, 1.35); brauen.push({ s, b, h: 0, w: 0 }); }
  /* je Gesicht: Höhe innen, Neigung (positiv: innen hoch), Bart tiefer, Schnurrbart höher */
  const MIMIK = { ruhig: !BR ? [0.3, 0.05, 0, 0] : [0.5, os ? 0 : 0.2, 0, 0], zielt: !BR ? [-1.3, -0.24, 0, 0] : [-0.8, -0.08, 0, 0], jubelt: [1.4, !BR ? 0.08 : 0.24, 1.5, 0.5], autsch: [0.9, 0.38, 0.5, 0.2], staunt: [2.0, 0.08, 1.7, 0.5], weint: [0.9, 0.42, 1.1, 0.1] };
  let kiefer = 0, schn = 0;
  function mimik(k, mood, ges, t, seit) {
    const [h, w, ki, sc] = MIMIK[ges], reden = ges === 'jubelt' ? 0.25 * Math.sin(seit * 13) * Math.exp(-seit * 0.4) : 0;
    for (const b of brauen) { const links = ges === 'zielt' && b.s < 0; b.h += (h + (links ? 1.6 : 0) - b.h) * k; b.w += (w + (links ? 0.12 : 0) - b.w) * k; const y = BY + b.h; b.b.position.set(b.s * BX, y, gesicht(BX + 1, Math.min(y, 9.5)) + (tier ? 0.95 : fr ? 0.35 : 0.9)); b.b.rotation.set(!BR ? -0.12 : 0, b.s * (!BR ? 0.12 : 0.2), -b.s * b.w); }
    for (const a of augen) { const zu = Math.max(0, Math.min(1, 1 - (a.u - a.oben.rotation.x) / 0.9)); a.a.position.z = a.z0 - RA * (tier ? 0.27 : 0.2) * zu; }      // geschlossene Augen liegen flacher
    kiefer += (ki + reden - kiefer) * k; schn += (sc - schn) * k; if (bart) { bart.position.y = -kiefer; bart.position.z = -kiefer * 0.15; schnauz.position.y = schn; schnauz.rotation.z = Math.sin(t * 0.7) * 0.012 + (ges === 'zielt' ? 0.05 : 0); }
  }

  /* ---------- Mund: ans Gesicht geschmiegte Flächen, eine je Stimmung ---------- */
  const [mundY, mw, nasY] = A.mund, stimm = {}; for (const m of MOODS) kopf.add(stimm[m] = new THREE.Group());
  const fleck = (p, w, ob, un, off, mat) => { w *= mw; const n = 32, m = 10, pos = [], ix = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const t = i / n * 2 - 1, x = t * w, y = ob(t) + (un(t) - ob(t)) * j / m; pos.push(x, y - (tier ? off * 0.5 : 0), gesicht(x, y) + off); } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return add(p, g, mat, 0, 0, 0, false); };
  const linie = (p, f, w, r, mat, off = 0.12) => { if (fr) off += 0.1; w *= mw; const q = []; for (let i = 0; i <= 18; i++) { const t = i / 18 * 2 - 1, x = t * w, y = f(t); q.push([x, y, gesicht(x, y) + off]); } const o = rohr(p, q, r, mat, { n: 32, m: 8, N0: UP }); o.castShadow = false; return o; };
  const lippe = phys({ color: tier ? '#3a1712' : fr ? '#8f3c34' : '#b4695a', roughness: 0.4, clearcoat: 0.3 }), rachen = phys({ color: '#3a0d0c', roughness: 0.7, side: THREE.DoubleSide }), zahn = phys({ color: '#fffaf0', roughness: 0.2, clearcoat: 0.8, side: THREE.DoubleSide }), zunge = phys({ color: '#e0635c', roughness: 0.4, clearcoat: 0.5, side: THREE.DoubleSide });
  {
    const kr = (t) => Math.sqrt(Math.max(0, 1 - t * t)), zy = tier ? -1.9 : -2.6; [[rachen, 2], [zunge, 4], [zahn, 5], [lippe, 6]].forEach(([m, k]) => Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -40 * k }));
    if (tier) { linie(stimm.ruhig, (t) => mundY + 0.9 - 1.15 * Math.abs(Math.sin(t * 2.9)) + 1.5 * t * t, 4.6, [0.1, 0.24, 0.26, 0.24, 0.1], lippe); for (const m of ['ruhig', 'zielt']) rohr(stimm[m], [0, 1, 2, 3, 4].map((i) => { const y = nasY + (mundY + 0.9 - nasY) * i / 4; return [0, y, gesicht(0, y) + 0.05]; }), [0.18, 0.18], lippe, { n: 10, m: 6 }).castShadow = false; }
    if (wer === 'hase') for (const m of ['ruhig', 'jubelt', 'staunt']) for (const s of [-1, 1]) { const x = s * 0.62, y = mundY + (m === 'ruhig' ? -0.75 : 0.3), o = add(stimm[m], new THREE.SphereGeometry(1, 14, 10), zahn, x, y, gesicht(x, y) + 0.25, false); o.scale.set(0.62, 0.95, 0.3); }
    if (!tier) { const f = (t) => mundY + 0.6 + 1.3 * t * t; linie(stimm.ruhig, f, 5, [0.08, 0.2, 0.24, 0.2, 0.08], lippe); linie(stimm.ruhig, (t) => f(t) - 0.5 * kr(t), 3.4, [0.1, 0.36, 0.42, 0.36, 0.1], lippe, -0.12); }
    linie(stimm.zielt, (t) => mundY + 0.4 * t, 2.9, [0.12, 0.32, 0.32, 0.12], lippe); { const z = add(stimm.zielt, new THREE.SphereGeometry(1, 16, 12), zunge, 1.3, mundY - 0.5, gesicht(1.3, mundY - 0.5) + 0.25, false); z.scale.set(0.85, 1.05, 0.5); z.rotation.z = 0.2; }
    const o = (t) => mundY + 1.1 + 1.3 * t * t, u = (t) => mundY + 2.4 - (tier ? 4.5 : 5.0) * kr(t);
    fleck(stimm.jubelt, 4.9, o, u, 0.1, rachen); fleck(stimm.jubelt, 4.4, (t) => o(t) - 0.05, (t) => Math.max(u(t) + 0.1, o(t) - 0.95 + 0.4 * t * t), 0.36, zahn); { const zw = tier ? 2.5 : 3.1, zu = (t) => Math.max(mundY + zy - 0.1 * kr(t), u(t * zw / 4.9) + 0.3); fleck(stimm.jubelt, zw, (t) => Math.max(zu(t), mundY + zy + 1.3 * kr(t) - 0.25 * Math.exp(-t * t * 30)), zu, 0.3, zunge); }; linie(stimm.jubelt, o, 4.95, [0.12, 0.26, 0.28, 0.26, 0.12], lippe, 0.14); linie(stimm.jubelt, u, 4.95, [0.12, 0.28, 0.36, 0.28, 0.12], lippe, 0.14);
    const O = (t) => mundY + 0.1 + 1.9 * kr(t), P = (t) => mundY + 0.1 - 2.5 * kr(t); fleck(stimm.staunt, 2.2, O, P, 0.1, rachen); fleck(stimm.staunt, 1.5, (t) => mundY - 1.5 + 0.7 * kr(t), (t) => mundY - 1.5 - 0.6 * kr(t), 0.2, zunge); linie(stimm.staunt, O, 2.2, [0.3, 0.32, 0.3], lippe, 0.14); linie(stimm.staunt, P, 2.2, [0.3, 0.36, 0.3], lippe, 0.14);
    const wo = (t) => mundY + 1.4 - 1.8 * t * t, wu = (t) => mundY - 1.4 - 0.3 * t * t + 0.3 * Math.cos(t * 9); fleck(stimm.weint, 3.8, wo, wu, 0.1, rachen); fleck(stimm.weint, 3.0, (t) => wo(t) - 0.05, (t) => wo(t) - 0.75, 0.2, zahn); linie(stimm.weint, wo, 3.9, [0.2, 0.3, 0.2], lippe, 0.14); linie(stimm.weint, wu, 3.9, [0.2, 0.32, 0.2], lippe, 0.14);
    const a = (t) => mundY + 1.1 - 0.5 * t * t - 0.9 * t ** 8, b = (t) => mundY - 1.2 - 0.6 * t * t + 1.5 * t ** 8; fleck(stimm.autsch, 4.2, a, b, 0.1, zahn); linie(stimm.autsch, (t) => (a(t) + b(t)) / 2, 4, [0.08, 0.08], rachen, 0.14); for (const k of [-0.66, -0.33, 0, 0.33, 0.66]) rohr(stimm.autsch, [0, 0.5, 1].map((e) => { const x = k * 4.2 * mw, y = a(k) + (b(k) - a(k)) * e; return [x, y, gesicht(x, y) + 0.12]; }), [0.05, 0.05], rachen, { n: 4, m: 5 }).castShadow = false; linie(stimm.autsch, a, 4.2, [0.2, 0.3, 0.3, 0.2], lippe, 0.12); linie(stimm.autsch, b, 4.2, [0.2, 0.32, 0.32, 0.2], lippe, 0.12);
  }

  /* ---------- Rumpf ---------- */
  let aermelM, bundM = null;
  const UMF = 7; let vz = null;                                      // vz(x, y): vorderste Stelle des Rumpfs
  function wollRumpf(mat, um, laengs) {
    const k = A.form[0], pr = new THREE.CatmullRomCurve3([[-20, 15, 11], [-6, 17, 12.4], [5, 16.8, 12.6], [13, 15.4, 11.8], [19.5, 13.6, 10.4], [24, 10.8, 8.8], [27.5, 7.6, 7]].map(([y, a, b]) => V(y, a * k, b * (0.5 + 0.5 * k)))), n = 44, m = 80, pos = [], uv = [], ix = []; let L = 0, last = null;
    const ringP = (p, w, d = 0) => { const C = Math.cos(w), S = Math.sin(w); return [Math.sign(C) * Math.abs(C) ** 0.9 * (p.y + d), p.x, -12 + Math.sign(S) * Math.abs(S) ** 0.9 * (p.z + d)]; };
    for (let i = 0; i <= n; i++) { const p = pr.getPoint(i / n); if (last) L += last.distanceTo(p); last = p; for (let j = 0; j <= m; j++) { const w = j / m * 6.28319 - Math.PI / 2, f = 0.35 * Math.sin(w * 7 + p.x * 0.5) * Math.sin(p.x * 0.33 + w * 2); pos.push(...ringP(p, w, f)); uv.push(j / m * um, L / laengs); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); add(rumpf, g, mat);
    vz = (x, y) => { let b = pr.getPoint(0); for (let i = 0; i <= 80; i++) { const p = pr.getPoint(i / 80); if (Math.abs(p.x - y) < 0.4) b = p; } return -12 + b.z * Math.sqrt(Math.max(0.05, 1 - (x / b.y) ** 2)); };
  }
  if (!sa) {
    const ri = rippen(), kreis = (r, y, kx, kz, ph) => Array.from({ length: 16 }, (_, i) => { const a = i / 16 * 6.28319; return [Math.cos(a) * r, y + kx * Math.sin(a + ph) + 0.35 * Math.sin(a * 3 + ph), -11 + Math.sin(a) * r * kz]; });
    const lage = (mat, r, y, kx, ph, d, fl = 0.82) => new Rohr(72, 18, mat, rumpf, true).setze(punkte(kreis(r, y, kx, 0.92, ph), 72, true), UP, (t, w) => d * (1 + 0.07 * Math.sin(t * 6.28319 * 5 + ph) * Math.sin(w + ph) + 0.05 * Math.sin(t * 6.28319 * 9)), fl, 2, 5);
    if (os) {
      // Flanellhemd mit Kragen, Holzknöpfen und Lederhosenträgern
      const karo = (rx, ry) => { const t = alsTextur(leinwand(256, 256, (x, w, h) => { x.fillStyle = '#2f7350'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(8,30,20,.55)'; x.fillRect(0, 0, w * 0.42, h); x.fillRect(0, 0, w, h * 0.42); x.fillStyle = 'rgba(190,40,40,.75)'; x.fillRect(w * 0.16, 0, 16, h); x.fillRect(0, h * 0.16, w, 16); x.fillStyle = 'rgba(240,212,140,.8)'; x.fillRect(w * 0.7, 0, 7, h); x.fillRect(0, h * 0.7, w, 7); x.globalAlpha = 0.17; for (let i = -h; i < w; i += 4) { x.strokeStyle = i % 8 ? '#fff' : '#000'; x.beginPath(); x.moveTo(i, 0); x.lineTo(i + h, h); x.stroke(); } }), true, true); t.repeat.set(rx, ry); return phys({ map: t, roughness: 0.92, specularIntensity: 0.3, sheen: 0.6, sheenRoughness: 0.5, sheenColor: Farb('#9fd0b0') }); };
      wollRumpf(karo(1, 1), 9, 11); aermelM = karo(1, 1.15); bundM = karo(0.5, 0.4);
      const leder = phys({ color: '#7a3f1d', roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.35 }), naht = phys({ color: '#e8c78a', roughness: 0.8 }), knopf = phys({ color: '#e9cf9f', roughness: 0.4, clearcoat: 0.5 });
      for (const s of [-1, 1]) {
        const q = []; for (const y of [-6, 0, 6, 12, 17, 21, 24]) { const x = s * (9.4 - 0.05 * Math.max(0, y)); q.push([x, y, vz(x, y) + 0.45]); } q.push([s * 8.2, 27.4, -6], [s * 7.6, 28.2, -12]); rohr(rumpf, q, [1.55, 1.55], leder, { n: 46, m: 14, flach: 0.32 }); for (const d of [-1.1, 1.1]) rohr(rumpf, q.slice(0, 7).map(([x, y, z]) => [x + d, y, vz(x + d, y) + 0.92]), [0.1, 0.1], naht, { n: 30, m: 5 }).castShadow = false;
        const x = s * 9, y = 9, b = new THREE.Group(); b.position.set(x, y, vz(x, y) + 1.05); b.rotation.y = s * 0.5; rumpf.add(b); for (const [w, h, X, Y] of [[4.4, 0.5, 0, 1.3], [4.4, 0.5, 0, -1.3], [0.5, 3.1, 1.95, 0], [0.5, 3.1, -1.95, 0], [3.6, 0.36, 0, 0]]) add(b, new THREE.BoxGeometry(w, h, 0.42), gold, X, Y, 0);
        rohr(rumpf, [[s * 7.2, 29.6, -13], [s * 8.2, 28.8, -8], [s * 5.6, 26.6, -1.6], [s * 1.6, 23.2, vz(1.6, 23) + 0.9]], [1.6, 2.2, 2.5, 0.8], bundM, { n: 24, m: 14, flach: 0.42 });
      }
      for (const y of [2, 8, 14, 20]) { const k = add(rumpf, new THREE.CylinderGeometry(0.95, 1.05, 0.42, 22).rotateX(Math.PI / 2), knopf, 0, y, vz(0, y) + 0.3); for (const [a, b] of [[-0.25, -0.25], [0.25, 0.25], [-0.25, 0.25], [0.25, -0.25]]) add(k, new THREE.SphereGeometry(0.13, 8, 6), leder, a, b, 0.2, false); }
    } else if (A.bild) { const nw = wolle('#ffffff', norweger()); nw.sheenColor.set(A.wolle).lerp(Farb('#fff'), 0.4); wollRumpf(nw, UMF, 11.5); aermelM = nw; bundM = wolle(A.bund, ri); }
    else { const zo = zopf(), w = wolle(A.wolle, zo); wollRumpf(w, UMF, 12.5); aermelM = w; bundM = wolle(A.bund, ri); }

    // Hals, falls zwischen Kinn und Kragen etwas hervorschaut
    rohr(rumpf, [[0, 23, -11.5], [0, 29, -10.8], [0, 37, -9.6]], [7.6, 7.4, 8], tier ? phys({ color: { hase: '#f3e6d4', katze: '#efe9e2', rentier: '#e6d0b2', baer: '#6a3b20', fuchs: '#f6e6cf' }[wer], roughness: 1, sheen: 0.6 }) : phys({ color: fr ? '#a86a46' : '#e6ad8a', roughness: 0.55 }), { n: 8, m: 24, rund: false });
    const sm = os ? null : team(wolle(farbe, ri));
    /* ein Schalende mit Fransen; st: helle Streifen */
    const ende = (x0, x1, y1, z, st) => { const q = [24.5, 21, 16, 11, y1].map((y, i) => { const x = x0 + (x1 - x0) * i / 4; return [x, y, vz(x, y) + (i ? z : z + 1.6)]; }); rohr(rumpf, q, [2.3, 2.7, 2.9, 3.0, 3.1], sm, { n: 26, m: 14, N0: V(1, 0, 0), flach: 0.36, um: 2, laengs: 5 }); const fm = team(phys({ color: farbe, roughness: 0.95, sheen: 0.5 }));
      if (st) for (const y of [y1 + 1.6, y1 + 4.0]) { const k = (24.5 - y) / (24.5 - y1), x = x0 + (x1 - x0) * k; rohr(rumpf, [[x, y - 0.6, vz(x, y - 0.6) + z], [x, y + 0.6, vz(x, y + 0.6) + z]], [3.22, 3.22], streif, { n: 4, m: 14, flach: 0.38, um: 2, laengs: 5, rund: false }); }
      for (let i = 0; i < 7; i++) { const e = q[4], x = e[0] + (i - 3) * 0.82, k = Math.sin(i * 7.1) * 0.35; rohr(rumpf, [[x, e[1] + 0.3, e[2]], [x + k * 0.5, e[1] - 1.6, e[2] + 0.35], [x + k, e[1] - 3.6 + k, e[2] + 0.2]], [0.3, 0.48, 0.34], fm, { n: 8, m: 6 }); } }, streif = wolle('#fff3df', ri);
    const schlaufe = (x) => rohr(rumpf, [[x - 0.1, 28.6, 0.4], [x, 27.2, 3.2], [x + 0.1, 23.6, 3.9], [x + 0.2, 21.4, 1.8]], [2.7, 3.1, 3.1, 2.7], sm, { n: 24, m: 18, flach: 0.42, um: 2, laengs: 5 });      // hält die Enden
    /* Goldglöckchen mit Schlitz */
    const glocke = (x, y, z, r) => { const g = new THREE.Group(); g.position.set(x, y, z); rumpf.add(g); add(g, new THREE.SphereGeometry(r, 24, 18), gold); add(g, new THREE.TorusGeometry(r * 1.01, r * 0.09, 8, 28).rotateX(Math.PI / 2), gold); const d = phys({ color: '#3a2208', roughness: 0.8 }); add(g, new THREE.BoxGeometry(r * 1.1, r * 0.13, 0.1), d, 0, -r * 0.42, r * 0.9, false).rotation.x = 0.45; add(g, new THREE.SphereGeometry(r * 0.17, 10, 8), d, 0, -r * 0.42, r * 0.9, false); add(g, new THREE.TorusGeometry(r * 0.3, r * 0.1, 8, 16), gold, 0, r * 1.2, 0); return g; };
    if (wer === 'fuchs') { lage(sm, 10.6, 25.0, -1.4, 0.3, 3.1); lage(sm, 9.6, 28.8, 0.9, 1.2, 2.8); ende(-5.6, -8.0, 7.5, 1.3); ende(-2.2, -2.8, 12.5, 0.9); schlaufe(-4.4); }
    else if (wer === 'baer') { lage(sm, 11.6, 24.6, -1.5, 0.3, 3.4); lage(sm, 10.6, 28.8, 1.0, 1.2, 3.0); ende(4.6, 7.4, 6.0, 1.5, true); schlaufe(4.4); }
    else if (wer === 'hase') {
      // Schleife: zwei pralle Schlaufen, Knoten, zwei Bänder
      lage(sm, 9.8, 26.6, -1.2, 0.3, 2.3); const sz = vz(0, 21) + 2.6, falte = (n) => (t, w) => 1 + 0.07 * Math.sin(w * 5 + n) * Math.sin(Math.min(1, t * 1.4) * 3.14);
      for (const s of [-1, 1]) { const f = falte(s), R = stufen([1.1, 2.3, 3.6, 4.1, 3.7, 1.6]); new Rohr(26, 24, sm, rumpf).setze(punkte([[s * 0.8, 22.4, sz], [s * 4.2, 23.2, sz + 0.7], [s * 8.2, 23.8, sz - 0.3], [s * 11.2, 23.2, sz - 2.6]], 26), UP, (t, w) => R(t) * f(t, w) * Math.sqrt(Math.max(1e-3, 1 - Math.max(0, 1 - (1 - t) / 0.12) ** 2)), 0.5, 2, 5); rohr(rumpf, [[s * 0.8, 21.6, sz - 0.2], [s * 2.8, 17.6, vz(2.8, 17.6) + 1.2], [s * 4.6, 12.4, vz(4.6, 12.4) + 1.0]], [1.2, 2.3, 2.9], sm, { n: 18, m: 14, flach: 0.34, um: 2, laengs: 5 }); }
      const kn = add(rumpf, new THREE.SphereGeometry(1, 24, 18), sm, 0, 22.4, sz + 0.7); kn.scale.set(1.9, 2.3, 1.7);
    } else if (wer === 'katze') {
      // Halstuch mit Punkten und Glöckchen
      const tupf = alsTextur(leinwand(256, 256, (x) => { x.fillStyle = '#dcdcdc'; x.fillRect(0, 0, 256, 256); x.globalAlpha = 0.12; for (let i = 0; i < 256; i += 4) { x.fillStyle = i % 8 ? '#fff' : '#000'; x.fillRect(i, 0, 2, 256); x.fillRect(0, i, 256, 2); } x.globalAlpha = 1; x.fillStyle = '#ffffff'; for (const [a, b] of [[64, 64], [192, 192]]) { x.beginPath(); x.arc(a, b, 26, 0, 7); x.fill(); } }), true, true), tm = team(phys({ color: farbe, map: tupf, roughness: 0.85, sheen: 0.6, side: THREE.DoubleSide })); tm.userData.hell = 0.0;
      const n = 28, pos = [], uv = [], ix = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const v = i / n, u = j / n * 2 - 1, y = 26 - 15 * v + 1.2 * u * u * (1 - v), x = u * 11.5 * (1 - v) ** 0.85; pos.push(x, y, vz(x, Math.min(y, 24)) + 0.9 + 0.55 * Math.sin(u * 7 * (1 - v) + 1) * (1 - v) + 0.5 * Math.sin(v * 3.14)); uv.push(x / 5.2, y / 5.2); } for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); add(rumpf, g, tm);
      new Rohr(72, 18, tm, rumpf, true).setze(punkte(kreis(10.0, 26.6, -1.3, 0.92, 0.3), 72, true), UP, (t, w) => 2.5 * (1 + 0.09 * Math.sin(w * 3 + t * 6.28319 * 4) + 0.05 * Math.sin(t * 6.28319 * 7)), 0.8, 3, 5.2); glocke(0, 21.6, vz(0, 21.6) + 2.9, 2.0);
    } else if (wer === 'rentier') {
      // Geschirr in der Steinfarbe mit Goldglöckchen
      lage(sm, 10.4, 26.4, -1.6, 0.3, 2.9); for (const a of [-1.05, -0.62, -0.2, 0.2, 0.62, 1.05]) glocke(Math.sin(a) * 12.6, 25.0 - 1.2 * Math.cos(a), -11 + Math.cos(a) * 12.4 + 0.7, 1.55);
      const kr = [[-1, 0], [1, 0]]; for (const [s] of kr) rohr(rumpf, [[s * 9.4, 24.5, vz(9.4, 23) + 0.6], [s * 6.4, 17, vz(6.4, 17) + 0.5], [s * 2.2, 9.6, vz(2.2, 9.6) + 0.5], [0, 6.8, vz(0, 6.8) + 0.5]], [1.7, 1.7], sm, { n: 26, m: 12, flach: 0.34, um: 1, laengs: 5 }); const sch = add(rumpf, new THREE.CylinderGeometry(2.5, 2.7, 0.8, 32).rotateX(Math.PI / 2), gold, 0, 8.2, vz(0, 8.2) + 1.0); add(sch, new THREE.TorusGeometry(1.9, 0.2, 8, 32), gold, 0, 0, 0.42); for (let i = 0; i < 3; i++) { const e = add(sch, new THREE.BoxGeometry(0.26, 2.7, 0.2), gold, 0, 0, 0.44); e.rotation.z = i * Math.PI / 3; }
    } else if (fr) { const w = wolle(A.wolle, ri); lage(w, 9.6, 25.4, -0.8, 0.3, 3.0); lage(w, 8.6, 29.0, 0.4, 1.2, 2.7); }
  } else {
    teil(rumpf, 'mantel', samt); teil(rumpf, 'guertel', phys({ vertexColors: true, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.3 })); teil(rumpf, 'leiste', haar, { lagen: 7, dichte: 3.2 }); 
    aermelM = phys({ color: '#930d16', roughness: 0.95, specularIntensity: 0.18, sheen: 1, sheenRoughness: 0.32, sheenColor: Farb('#e0483f') });
    const vorne = feld(M.rumpfhoehe, -20, 20, 41, -14, 32, 47), YB = M.guertel;
    const eck = (w, h, r) => { const s = new THREE.Shape(); s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h); return s; }, sh = eck(4.3, 3.5, 1.1); sh.holes.push(eck(2.7, 1.9, 0.6));
    const zs = vorne(0, YB) + 2.0, bev = { depth: 0.35, bevelEnabled: true, bevelThickness: 0.35, bevelSize: 0.32, bevelSegments: 4, curveSegments: 8 }; add(rumpf, new THREE.ExtrudeGeometry(sh, bev), gold, 0, YB, zs); rohr(rumpf, [[-3.6, YB, zs + 0.7], [0, YB, zs + 0.95], [3.4, YB, zs + 0.7]], [0.34, 0.4, 0.34], gold, { n: 10, m: 10 });
    for (const y of [12, 18.4]) { const k = add(rumpf, new THREE.CylinderGeometry(1.35, 1.45, 0.7, 28).rotateX(Math.PI / 2), gold, 0, y, vorne(0, y) + 2.35); k.rotation.x = -0.1; add(k, new THREE.TorusGeometry(1.0, 0.16, 8, 28), gold, 0, 0, 0.36); for (let i = 0; i < 6; i++) { const e = add(k, new THREE.BoxGeometry(0.14, 1.5, 0.16), gold, 0, 0, 0.36); e.rotation.z = i * Math.PI / 6; } }
    for (const s of [-1, 1]) for (const [x, d] of [[4.2, 0.34], [5.3, 0.2]]) for (const [a, b] of [[-6, YB - 2.4], [YB + 2.4, 27]]) rohr(rumpf, Array.from({ length: 12 }, (_, i) => { const y = a + (b - a) * i / 11; return [s * x, y, vorne(x, y) + 0.22]; }), [d, d], gold, { n: 30, m: 8 });      // Borten neben der Pelzleiste
    // Goldene Stickerei: je Seite ein grosser und zwei kleine Schneesterne
    const stern = alsTextur(leinwand(256, 256, (x) => { x.translate(128, 128); x.lineCap = 'round'; for (const [c, d, w] of [['rgba(60,10,8,.55)', 4, 10], ['#c98a2a', 0, 9], ['#ffdf8e', -1.5, 3.5]]) { x.strokeStyle = c; x.lineWidth = w; for (let i = 0; i < 6; i++) { x.save(); x.translate(d * 0.5, d); x.rotate(i * Math.PI / 3); x.beginPath(); x.moveTo(0, 14); x.lineTo(0, 112); for (const [y, l] of [[48, 20], [74, 26], [98, 14]]) { x.moveTo(-l, y + l * 0.7); x.lineTo(0, y); x.lineTo(l, y + l * 0.7); } x.moveTo(0, 26); x.lineTo(13, 13 * 1.732 + 14); x.stroke(); x.restore(); } } }), true);
    const sm = new THREE.MeshStandardMaterial({ map: stern, transparent: true, alphaTest: 0.35, roughness: 0.45, metalness: 0.35, envMapIntensity: 1.6 }), aufn = (cx, cy, r) => { const n = 12, pos = [], uv = [], ix = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const x = cx + (i / n * 2 - 1) * r * 0.86, y = cy + (j / n * 2 - 1) * r; pos.push(x, y, vorne(x, y) + 0.32); uv.push(i / n, j / n); } for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); add(rumpf, g, sm, 0, 0, 0, false); };
    for (const s of [-1, 1]) { aufn(s * 10.2, 13.6, 3.6); aufn(s * 7.8, 20.6, 1.7); aufn(s * 13.2, 19.2, 1.3); }
  }

  /* ---------- Hände und Ärmel ---------- */
  const HK = tier ? 1.02 : sa ? 1.08 : fr ? 0.96 : 1.06, L1 = 22, L2 = 19.5, handM = tier ? haar : !sa ? phys({ vertexColors: true, roughness: 0.52, sheen: 0.35, sheenRoughness: 0.5, sheenColor: Farb('#ff9a80'), clearcoat: 0.12, clearcoatRoughness: 0.45 }) : team(phys({ color: farbe, roughness: 0.85, sheen: 0.8, sheenRoughness: 0.4, vertexColors: true }));
  function baueHand(s) {
    const g = netz(THREE, T.hand, s < 0), bones = [new THREE.Bone()], welt = [V(0, 0, 0)], finger = [], F4 = [0, 1, 2, 3].map((i) => M.finger[i] || [[-2.8, 1.1, 0.86], [-1, 1.1, 1], [1, 1.1, 1], [2.8, 1.1, 0.9]][i]);
    const reihe = (x, y, z, L) => { const f = []; let e = bones[0], off = V(x, y, z), w = V(0, 0, 0); for (const l of L) { const b = new THREE.Bone(); b.position.copy(off); e.add(b); w = w.clone().add(off); bones.push(b); welt.push(w); f.push(b); e = b; off = V(0, 0, l); } finger.push(f); };
    F4.forEach(([x, , l]) => reihe(s * x, 0.1, 5.7, M.glied.map((q) => q * l))); { const [x, y, z, , L] = M.daumen; reihe(s * x, y, z, L); }
    const daumenRuhe = []; { const [x, y, z, , L] = M.daumen; let l = 0; for (let i = 0; i < 3; i++) { const w = s * 0.85; daumenRuhe.push(new THREE.Matrix4().makeRotationY(w).setPosition(s * x + Math.sin(w) * l, y, z + Math.cos(w) * l)); l += L[i]; } }
    const m = new THREE.SkinnedMesh(g, handM); m.add(bones[0]); m.bind(new THREE.Skeleton(bones, welt.map((w, i) => (i < 13 ? new THREE.Matrix4().makeTranslation(-w.x, -w.y, -w.z) : daumenRuhe[i - 13].invert()))), new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.scale.setScalar(HK); group.add(m);
    return { m, ...gelenke(THREE, finger, s, F4, M.glied, HK) };
  }
  const dicke = stufen((sa || os ? [5.5, 6.4, 6.0, 5.6, 5.2, 4.9] : fr ? [4.3, 5.0, 4.7, 4.4, 4.1, 3.9] : [4.7, 5.4, 5.0, 4.6, 4.3, 4.1]).map((d) => d * (os ? 0.95 : wer === 'baer' ? 1.08 : 1)));
  const BU = os ? 4.5 : fr ? 3.85 : wer === 'baer' ? 4.3 : 4.0;
  function baueArm(s) {
    const hand = baueHand(-s), n = 34, r = new Rohr(n, 22, aermelM, group), C = Array.from({ length: n + 1 }, () => V(0, 0, 0)), K = [0, 1, 2, 3, 4].map(() => V(0, 0, 0)), bund = !sa ? new Rohr(6, 22, bundM, group) : teil(group, 'stulpe', haar, { lagen: 7, dichte: 3.2 }), Cb = Array.from({ length: 7 }, () => V(0, 0, 0)), D = V(0, 0, 0), Q = new THREE.Quaternion();
    const stoff = (S, E, H, pol) => {                                // ein weicher Bogen von der Schulter zum Handgelenk, Falten in der Armbeuge
      K[0].copy(S); K[1].copy(S).lerp(E, 0.5); K[2].copy(E); K[3].copy(E).lerp(H, 0.5); K[4].copy(H); D.copy(K[1]).add(K[3]).multiplyScalar(0.5); K[2].lerp(D, 0.42); const knick = 1 - Math.max(-1, Math.min(1, D.copy(E).sub(S).normalize().dot(Q0.copy(H).sub(E).normalize())));
      const bez = (a, b, c, t, o) => { const u = 1 - t; o.set(a.x * u * u + 2 * b.x * u * t + c.x * t * t, a.y * u * u + 2 * b.y * u * t + c.y * t * t, a.z * u * u + 2 * b.z * u * t + c.z * t * t); };
      for (let i = 0; i <= n; i++) { const t = i / n; if (t < 0.28) C[i].copy(S).lerp(K[1], t / 0.28); else if (t > 0.72) C[i].copy(K[3]).lerp(H, (t - 0.72) / 0.28); else bez(K[1], E, K[3], (t - 0.28) / 0.44, C[i]); }
      r.setze(C, pol, (t, w) => { const beuge = Math.exp(-(((t - 0.5) / 0.16) ** 2)), innen = 0.5 - 0.5 * Math.cos(w); return dicke(t) * Math.sqrt(Math.max(0.0004, 1 - Math.max(0, 1 - t / 0.11) ** 2)) + Math.min(1, t * 9) * (0.75 * beuge * innen * Math.min(1, knick * 1.3) + 0.12) * Math.sin(t * 62 + Math.sin(w * 2 + s) * 1.3) * (tier ? 0.6 : 1) + 0.3 * Math.sin(w * 3 + t * 9 + s) * (tier ? 0.5 : 1) + (t > 0.86 ? (tier ? 0.7 : 0.5) * Math.sin((t - 0.86) / 0.14 * 3.14) : 0); }, 1, !sa ? 3 : 1, !sa ? (os ? 11 : 12.5) : 0);
      D.copy(H).sub(K[3]).normalize(); if (!sa) { for (let i = 0; i < 7; i++) Cb[i].copy(H).addScaledVector(D, -1.6 + i * 0.75); bund.setze(Cb, pol, (t) => BU + 0.45 * Math.sin(t * 3.14) - 0.4 * t - (t > 0.95 ? 1.2 : 0), 1, 4, 5); } else { bund.position.copy(H).addScaledVector(D, -0.4); bund.quaternion.setFromUnitVectors(UP, D); }
    };
    return { s, hand, stoff, p: V(s * 12.5, 3.6, 13), q: new THREE.Quaternion(), pol: V(s, -0.2, -0.3), E: V(0, 0, 0) };
  }
  const arme = [baueArm(-1), baueArm(1)];

  /* ---------- Tränen und Schweissperle ---------- */
  const nass = phys({ color: '#bfe4ff', roughness: 0.05, transparent: true, opacity: 0.8, clearcoat: 1, envMapIntensity: 2 }), tropfG = new THREE.LatheGeometry([[0, 1.5], [0.18, 1.0], [0.55, 0.2], [0.62, -0.2], [0.42, -0.6], [0, -0.75]].map((p) => new THREE.Vector2(...p)), 14), tropfen = []; for (let i = 0; i < 6; i++) { const m = add(kopf, tropfG, nass, 0, 0, 0, false); m.visible = false; tropfen.push(m); }

  /* Schal oder Handschuhe in der Farbe der eigenen Steine */
  function setFarbe(c) { const f = Farb(c); for (const m of teamM) { m.color.copy(f); m.sheenColor.copy(f).lerp(Farb('#fff'), 0.35); } for (const m of hellM) m.color.copy(f).lerp(Farb('#fff'), 0.22).multiplyScalar(1.25); }
  setFarbe(farbe);
  const leben = belebe(THREE, { group, rumpf, kopf, arme, augen, ohren, schwanz, stimm, tropfen, mimik, HK, L1, L2, lid: A.lid, froh: -0.56, blinzel: 0.9 + wer.length * 0.37, schulter: A.form[1], traene: AX, stirn: [9, 6], gesicht, flaeche: gesicht });
  return Object.assign(leben, { group, setFarbe, kopf, arme });      // kein Kopieren: leben.mood ist ein Getter
}
