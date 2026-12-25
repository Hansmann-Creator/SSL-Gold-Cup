/* The Christmas room: an oak table with an embroidered cloth, what lies on it, and the living room round it.
   Everything here stands still. The things on the table are real, lit objects; the room is lit once while it is being
   built (its light is stored in the vertices), so it costs next to nothing to draw. Units are centimetres, the middle of
   the board is 0/0/0, the player sits at +z. The person opposite sits close to the board: their arms need the place behind it (x -30 to 30, z beyond -40). */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
import { baueSued } from './suedseite.js';

export const TISCH = { x0: -98, x1: 98, z0: -64, z1: 80 };           // the edges of the table top
const FLOOR = -78, CLOTH_R = 60, V2 = (a) => a.map((p) => new THREE.Vector2(p[0], p[1]));

export function baueStube({ K, C, TABLE_Y, R_OUT, canvasOf, texOf, noise2, woodField, paintWood, grain }) {
  const Y = TABLE_Y, immer = new THREE.Group(), fest = new THREE.Group(), raum = new THREE.Group(), raumFest = new THREE.Group(), amTisch = new THREE.Group();        // amTisch: chair, rug and legs stay with the board when the room turns
  const zeit = { value: 0 }, flamme = { value: 1 }, kerzen = [], feuer = [];
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), N3 = new THREE.Matrix3(), v = new THREE.Vector3(), nn = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz));

  /* ---------- collecting many small shapes into one mesh per material ---------- */
  function sammler(farbe) {                      // farbe(position, normal, colour) may shade each corner
    const pos = [], nor = [], uv = [], col = [], idx = [], c = new THREE.Color();
    return {
      add(geo, m, color = 0xffffff, uvm) {
        const g = geo.attributes, base = pos.length / 3; N3.getNormalMatrix(m);
        const cc = new THREE.Color(color);
        for (let i = 0; i < g.position.count; i++) {
          v.fromBufferAttribute(g.position, i).applyMatrix4(m); nn.fromBufferAttribute(g.normal, i).applyMatrix3(N3).normalize();
          pos.push(v.x, v.y, v.z); nor.push(nn.x, nn.y, nn.z);
          let a = g.uv ? g.uv.getX(i) : 0, b = g.uv ? g.uv.getY(i) : 0; if (uvm) { a = uvm[0] + a * uvm[2]; b = uvm[1] + b * uvm[3]; } uv.push(a, b);
          c.copy(cc); if (g.color) { c.r *= g.color.getX(i); c.g *= g.color.getY(i); c.b *= g.color.getZ(i); }
          if (farbe) farbe(v, nn, c); col.push(c.r, c.g, c.b);
        }
        if (geo.index) for (let i = 0; i < geo.index.count; i++) idx.push(base + geo.index.getX(i)); else for (let i = 0; i < g.position.count; i++) idx.push(base + i);
      },
      mesh(mat) {
        const g = new THREE.BufferGeometry(); mat.vertexColors = true;
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
        return new THREE.Mesh(g, mat);
      }
    };
  }
  const lathe = (p, seg = 28) => new THREE.LatheGeometry(V2(p), seg), box = (w, h, d, a = 1, b = 1, c = 1) => new THREE.BoxGeometry(w, h, d, a, b, c), cyl = (a, b, h, s = 16, o = false) => new THREE.CylinderGeometry(a, b, h, s, 1, o), ball = (r, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b);
  const tube = (pts, r, n = 24, s = 7) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))), n, r, s);
  const bild = (w, h, f, o) => { const c = canvasOf(w, h); f(c.getContext('2d'), w, h); return texOf(c, o); };

  /* A box with softened edges: a wrapped present has no knife edges, and the bevel is where the light catches. */
  function kiste(w, h, d, r = 0.35) {
    const s = new THREE.Shape(), a = w / 2 - r, b = d / 2 - r; s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 1 }).rotateX(-Math.PI / 2).translate(0, -h / 2 + r, 0);
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const x = Math.abs(n.getX(i)), y = Math.abs(n.getY(i)), z = Math.abs(n.getZ(i)); if (y > x && y > z) u.setXY(i, p.getX(i) / 14, p.getZ(i) / 14); else if (x > z) u.setXY(i, p.getZ(i) / 14, p.getY(i) / 14); else u.setXY(i, p.getX(i) / 14, p.getY(i) / 14); }
    return g;
  }
  /* A ribbon bow: two loops, two tails, a knot. */
  const schleife = (() => {
    const s = sammler(), band = (pts, w) => {
      const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n = 18, g = new THREE.PlaneGeometry(1, 1, n, 1), p = g.attributes.position;
      for (let i = 0; i <= n; i++) { const q = c.getPoint(i / n), t = c.getTangent(i / n), sx = -t.z, sz = t.x, l = Math.hypot(sx, sz) || 1, ww = w * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, 0.12 + i / n * 0.95))); for (const k of [0, 1]) p.setXYZ(k * (n + 1) + i, q.x + (k ? -1 : 1) * sx / l * ww / 2, q.y, q.z + (k ? -1 : 1) * sz / l * ww / 2); }
      g.computeVertexNormals(); s.add(g, new THREE.Matrix4());
    };
    for (const k of [-1, 1]) { band([[0, 0.1, 0], [k * 1.6, 1.9, 0.25 * k], [k * 3.3, 1.75, 0.5 * k], [k * 3.1, 0.5, 0.2 * k], [0, 0.1, 0]], 1.5); band([[0, 0.15, 0], [k * 1.3, 0.35, 1.2], [k * 2.4, 0.1, 2.6], [k * 3.0, 0.25, 3.7]], 1.3); }
    s.add(ball(0.62, 12, 8), at(0, 0.45, 0, 0, 0, 0, 1.15, 0.8, 1)); return s.mesh(new THREE.MeshBasicMaterial()).geometry;
  })();

  /* ---------- papers, cloth, wood ---------- */
  const PAPIER = bild(1024, 512, (g, W, H) => {   // eight wrapping papers side by side (4 x 2), each a tile of its own
    const T = 256, r = K.mulberry(9), kachel = (i, bg, f) => { g.save(); g.translate((i % 4) * T, (i >> 2) * T); g.beginPath(); g.rect(0, 0, T, T); g.clip(); g.fillStyle = bg; g.fillRect(0, 0, T, T); f(); g.restore(); };
    const stern = (x, y, q, n = 5, k = 0.42) => { g.beginPath(); for (let i = 0; i < 2 * n; i++) { const a = i * Math.PI / n - Math.PI / 2, l = i % 2 ? q * k : q; g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); } g.fill(); };
    const flocke = (x, y, q) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, c = Math.cos(a), s = Math.sin(a); g.moveTo(x, y); g.lineTo(x + c * q, y + s * q); for (const k of [-1, 1]) { g.moveTo(x + c * q * 0.6, y + s * q * 0.6); g.lineTo(x + Math.cos(a + k * 0.5) * q * 0.92, y + Math.sin(a + k * 0.5) * q * 0.92); } } g.stroke(); };
    const streu = (n, f) => { for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) f((i + 0.5 + (k % 2) * 0.5) * T / n % T, (k + 0.5) * T / n, i, k); };
    kachel(0, '#9c1620', () => { g.fillStyle = '#e9c36a'; streu(6, (x, y, i, k) => stern(x, y, (i + k) % 2 ? 11 : 7)); });
    kachel(1, '#1d4a35', () => { g.strokeStyle = '#e8e2d0'; g.lineWidth = 2.2; streu(4, (x, y, i, k) => flocke(x, y, (i + k) % 2 ? 22 : 14)); });
    kachel(2, '#f1e7d4', () => { g.fillStyle = '#a81e25'; for (let i = 0; i < 8; i++) { g.fillRect(i * 32, 0, 12, T); g.globalAlpha = 0.5; g.fillRect(i * 32 + 18, 0, 3, T); g.globalAlpha = 1; } });
    kachel(3, '#c29a55', () => { for (let i = 0; i < 700; i++) { g.fillStyle = r() < 0.5 ? 'rgba(90,58,24,.12)' : 'rgba(255,240,205,.12)'; g.fillRect(r() * T, r() * T, 14, 1); } g.fillStyle = '#f6eedd'; streu(4, (x, y) => { for (let t = 0; t < 3; t++) { g.beginPath(); g.moveTo(x, y - 18 + t * 9); g.lineTo(x + 7 + t * 3, y - 3 + t * 9); g.lineTo(x - 7 - t * 3, y - 3 + t * 9); g.fill(); } }); });
    kachel(4, '#7c1119', () => { for (const [w, a, c] of [[26, 0.45, '#1b3f2c'], [5, 0.8, '#e5c274']]) { g.fillStyle = c; g.globalAlpha = a; for (let i = 0; i < 4; i++) { g.fillRect(i * 64 + 32 - w / 2, 0, w, T); g.fillRect(0, i * 64 + 32 - w / 2, T, w); } } g.globalAlpha = 1; });
    kachel(5, '#24406b', () => { g.fillStyle = '#e6d9b5'; streu(5, (x, y, i, k) => stern(x, y, (i + k) % 3 ? 5 : 12, 4, 0.3)); });
    kachel(6, '#d9b155', () => { g.fillStyle = 'rgba(255,247,220,.75)'; streu(8, (x, y) => { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }); });
    kachel(7, '#efe6d6', () => { g.fillStyle = '#28583c'; streu(5, (x, y) => { for (const k of [-1, 1]) { g.beginPath(); g.ellipse(x + k * 8, y, 9, 4.5, k * 0.5, 0, 7); g.fill(); } g.fillStyle = '#b01f26'; for (const k of [-1, 1]) { g.beginPath(); g.arc(x + k * 3, y - 5, 3.2, 0, 7); g.fill(); } g.fillStyle = '#28583c'; }); });
  });
  /* The papers share one picture, so a present's texture coordinates are folded into its own tile here. */
  function packen(s, sb, x, y, z, w, h, d, rot, tile, band, schl = 1) {
    const g = kiste(w, h, d), u = g.attributes.uv, m = at(x, y + h / 2, z, 0, rot, 0), k = 1 / Math.max(w, h, d);
    for (let i = 0; i < u.count; i++) u.setXY(i, ((tile % 4) + 0.5 + clampU(u.getX(i) * 14 * k)) / 4, 1 - ((tile >> 2) + 0.5 - clampU(u.getY(i) * 14 * k)) / 2);
    s.add(g, m); const bw = Math.min(w, d) * 0.13, e = 0.14;
    sb.add(kiste(w + e, h + e, bw, 0.06), m, band); sb.add(kiste(bw, h + e, d + e, 0.06), m, band);
    if (schl) sb.add(schleife, at(x, y + h + 0.05, z, 0, rot + 0.5, 0, schl * Math.min(w, d) / 11), band);
  }
  const clampU = (q) => Math.max(-0.485, Math.min(0.485, q));

  const eiche = (() => {                         // the table top: seven oak boards, each cut from another part of the tree
    const W = 2048, H = 2048, c = canvasOf(W, H), g = c.getContext('2d'), r = K.mulberry(314), n = 7, h = H / n;
    const f = paintWood(woodField(1024, 1024, 88, { along: 2.2, across: 58, rings: 17, warp: 1.9, warpF: 1.6, wobble: 0.9, ringMix: 0.42, pore: 0.4 }), 1024, 1024, '#4f331f', '#a67c50');
    for (let i = 0; i < n; i++) {
      const sy = (i * 367) % 850, fl = i % 2 ? -1 : 1; g.save(); g.translate(fl < 0 ? W : 0, i * h); g.scale(fl, 1); g.drawImage(f, 0, sy, 1024, 174, 0, 0, W, h); g.restore();
      g.fillStyle = ['#3a1d08', '#ffdf9f'][i % 2]; g.globalAlpha = 0.04 + r() * 0.1; g.fillRect(0, i * h, W, h); g.globalAlpha = 1;
      const q = g.createLinearGradient(0, i * h - 5, 0, i * h + 7); q.addColorStop(0, 'rgba(24,10,2,0)'); q.addColorStop(0.45, 'rgba(24,10,2,.85)'); q.addColorStop(0.62, 'rgba(255,220,160,.28)'); q.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = q; g.fillRect(0, i * h - 5, W, 12);
    }
    grain(g, W, r, 700, ['#3a2312', '#4c301a', '#cfa878'], 0.05, 0.2, 1.4, 7);
    for (let i = 0; i < 15000; i++) { const x = r() * W, y = r() * H, l = 6 + r() * r() * 46; g.globalAlpha = 0.1 + r() * 0.26; g.fillStyle = r() < 0.93 ? '#2b180b' : '#c9a273'; g.fillRect(x, y, l, r() < 0.8 ? 1 : 1.7); } g.globalAlpha = 1;      // the open pores of oak
    for (let i = 0; i < 9; i++) { const x = r() * W, y = r() * H, q = 7 + r() * 12; for (let k = 5; k > 0; k--) { g.globalAlpha = 0.16; g.strokeStyle = '#3a1c0a'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, q * (0.6 + k * 0.42), q * (0.35 + k * 0.2), 0, 0, 7); g.stroke(); } g.globalAlpha = 0.8; g.fillStyle = '#2f1608'; g.beginPath(); g.ellipse(x, y, q * 0.8, q * 0.5, 0, 0, 7); g.fill(); g.globalAlpha = 1; }
    return c;
  })();
  const relief = (c, s = 1024) => { const o = canvasOf(s, s), g = o.getContext('2d'); g.filter = 'grayscale(1)'; g.drawImage(c, 0, 0, s, s); return texOf(o, { data: true }); };

  const decke = (() => {                         // the round cloth: linen, a scalloped edge, a wreath stitched in red, green and gold
    const W = 2048, c = canvasOf(W, W), g = c.getContext('2d'), n = noise2(31), m = W / 2, pp = m / (CLOTH_R + 0.6), k = canvasOf(512, 512), kg = k.getContext('2d'), im = kg.createImageData(512, 512), p = im.data;
    for (let y = 0, j = 0; y < 512; y++) for (let x = 0; x < 512; x++, j += 4) { const w = (x % 4 < 2 ? 5 : -5) * (y % 4 < 2 ? 1 : -1) + (n(x / 2.2, y / 60) - 0.5) * 20 + (n(x / 60, y / 2.2) - 0.5) * 20; p[j] = 226 + w; p[j + 1] = 215 + w; p[j + 2] = 194 + w; p[j + 3] = 255; }
    kg.putImageData(im, 0, 0);
    const NB = 60, rand = () => { g.beginPath(); for (let i = 0; i <= NB * 12; i++) { const a = i / (NB * 12) * 6.28319, R = (CLOTH_R - 1.9 + 1.9 * Math.abs(Math.sin(a * NB / 2))) * pp; g.lineTo(m + Math.sin(a) * R, m + Math.cos(a) * R); } g.closePath(); };
    g.save(); rand(); g.clip(); g.fillStyle = g.createPattern(k, 'repeat'); g.fillRect(0, 0, W, W); g.restore();
    rand(); g.strokeStyle = '#a5232a'; g.lineWidth = 0.42 * pp; g.stroke();
    const ring = (R, col, w, dash) => { g.beginPath(); g.setLineDash(dash || []); g.arc(m, m, R * pp, 0, 7); g.strokeStyle = col; g.lineWidth = w * pp; g.stroke(); g.setLineDash([]); };
    ring(56.3, '#a5232a', 0.2, [0.7 * pp, 0.4 * pp]); ring(44.6, '#a5232a', 0.2, [0.7 * pp, 0.4 * pp]); ring(43.8, '#c4973f', 0.12);
    for (let i = 0; i < NB; i++) { const a = (i + 0.5) / NB * 6.28319; g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(m + Math.sin(a) * 58 * pp, m + Math.cos(a) * 58 * pp, 0.45 * pp, 0, 7); g.fill(); g.restore(); g.beginPath(); g.arc(m + Math.sin(a) * 58 * pp, m + Math.cos(a) * 58 * pp, 0.55 * pp, 0, 7); g.strokeStyle = '#e9dcc0'; g.lineWidth = 0.18 * pp; g.stroke(); }
    const stich = (x0, y0, x1, y1, col, w) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.strokeStyle = 'rgba(60,34,14,.28)'; g.lineWidth = w * pp * 1.5; g.stroke(); g.strokeStyle = col; g.lineWidth = w * pp; g.stroke(); };
    g.lineCap = 'round';
    for (let i = 0; i < 24; i++) {              // motifs round the border: a star, a fir twig with berries, and so on
      const a = i / 24 * 6.28319; g.save(); g.translate(m + Math.sin(a) * 50.4 * pp, m + Math.cos(a) * 50.4 * pp); g.rotate(-a);
      if (i % 2) { for (const s of [-1, 1]) { const ex = s * 5.6 * pp; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(ex / 2, -1.6 * pp, ex, 0.4 * pp); g.strokeStyle = '#6a4a26'; g.lineWidth = 0.18 * pp; g.stroke(); for (let q = 1; q < 13; q++) { const t = q / 13, x = ex * t, y = -3.2 * pp * t * (1 - t) + 0.4 * pp * t * t, l = (1.7 - t) * pp; for (const u of [-1, 1]) stich(x, y, x + s * l * 0.75, y + u * l * 0.85, q % 3 ? '#2f6a43' : '#4b8a58', 0.15); } } for (const [x, y] of [[-0.75, 0.25], [0.75, 0.25], [0, -0.85]]) { g.fillStyle = '#7f141b'; g.beginPath(); g.arc(x * pp, y * pp + 1, 0.74 * pp, 0, 7); g.fill(); g.fillStyle = '#c02a30'; g.beginPath(); g.arc(x * pp, y * pp, 0.66 * pp, 0, 7); g.fill(); g.fillStyle = 'rgba(255,220,200,.6)'; g.beginPath(); g.arc(x * pp - 2, y * pp - 3, 0.18 * pp, 0, 7); g.fill(); } }
      else for (let q = 0; q < 8; q++) { const b = q * Math.PI / 4, l = (q % 2 ? 1.5 : 2.6) * pp; for (const u of [-0.16, 0, 0.16]) stich(Math.cos(b + u) * 0.4 * pp, Math.sin(b + u) * 0.4 * pp, Math.cos(b + u * 0.35) * l, Math.sin(b + u * 0.35) * l, q % 2 ? '#a5232a' : '#c4973f', 0.17); }
      g.restore();
    }
    return c;
  })();

  /* ---------- the table ---------- */
  const tischMat = new THREE.MeshPhysicalMaterial({ map: texOf(eiche), bumpMap: relief(eiche), bumpScale: 0.5, roughness: 0.55, clearcoat: 0.22, clearcoatRoughness: 0.38 });
  const deckeMat = new THREE.MeshStandardMaterial({ color: 0xd9d0c2, map: texOf(decke), bumpMap: relief(decke), bumpScale: 1.1, roughness: 0.95, transparent: true });
  {
    const T = TISCH, w = T.x1 - T.x0, d = T.z1 - T.z0, r = 7, s = new THREE.Shape(), a = w / 2 - 0.5, b = d / 2 - 0.5, q = Math.PI / 2;
    s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -q, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, q); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, q, 2 * q); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, 2 * q, 3 * q);
    const g = new THREE.ExtrudeGeometry(s, { depth: 2.8, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.5, bevelSegments: 4, curveSegments: 10 }).rotateX(-Math.PI / 2).translate(0, Y - 3.3, (T.z0 + T.z1) / 2), p = g.attributes.position, u = g.attributes.uv, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { const side = Math.abs(n.getY(i)) < 0.5 ? (p.getY(i) - Y) / d : 0; u.setXY(i, (p.getX(i) - T.x0) / w, 1 - (p.getZ(i) - T.z0) / d + side); }
    const m = new THREE.Mesh(g, tischMat); m.name = 'tisch'; immer.add(m);
    const tuch = new THREE.Mesh(new THREE.CircleGeometry(CLOTH_R + 0.6, 96).rotateX(-Math.PI / 2), deckeMat); tuch.position.y = Y + 0.07; tuch.name = 'decke'; immer.add(tuch);
  }

  /* ---------- things on the table ---------- */
  const rnd = K.mulberry(2412), schatten = (p, n, c) => { const h = (p.y - Y) / 3.2, k = Math.min(1, 0.5 + 0.5 * h + 0.18 * Math.max(0, n.y)); c.multiplyScalar(k); };       // darker where a thing meets the table
  const matt = sammler(schatten), glanz = sammler(schatten), metall = sammler(), gruen = sammler(), wachs = sammler(), papier = sammler(schatten), band = sammler(schatten), lack = sammler(schatten), glanzI = sammler(schatten);
  // fir: needles of all twigs in one mesh
  const nadeln = [];
  const zweig = (x, y, z, dir, len, lift, dicht = 1) => {
    const dx = Math.cos(dir), dz = Math.sin(dir), n = Math.round(len * 7.5 * dicht), bend = (rnd() - 0.5) * 0.5;
    const pt = (u) => { const a = dir + bend * u; return [x + Math.cos(a) * len * u, y + lift * Math.sin(u * 1.9) + 0.25, z + Math.sin(a) * len * u]; };
    gruen.add(tube([pt(0), pt(0.35), pt(0.7), pt(1)], 0.17, 6, 4), new THREE.Matrix4(), 0x4a3018);
    for (let k = 0; k < n; k++) {
      const u = (k + rnd()) / n, p = pt(u), a = dir + bend * u, s = k % 5, lat = s < 2 ? 1 : s < 4 ? -1 : (rnd() - 0.5) * 0.9, up = s === 4 ? 0.8 + rnd() * 0.4 : 0.02 + rnd() * 0.5, f = 0.75 + rnd() * 0.45;
      nadeln.push([p[0], p[1], p[2], Math.cos(a) * f - Math.sin(a) * lat, up, Math.sin(a) * f + Math.cos(a) * lat, (1.9 + rnd() * 0.9) * (1 - 0.4 * u * u), 0.55 + 0.45 * Math.min(1, (p[1] - y) / 2 + up * 0.7), rnd()]);
    }
  };
  /* The garland lies in two sweeping arms round the back of the board, full at the shoulders and thinning towards the
     player; between them, straight behind the board, only a low row of twigs, so the place opposite stays in view. */
  const arcP = (a, R) => [R * Math.sin(a), -R * Math.cos(a)];
  for (const s of [-1, 1]) for (let i = 0; i < 38; i++) {
    const t = i / 37, a = s * (0.66 + t * 1.46), voll = Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI) , R = 52.5 + (i % 3 - 1) * 2.4 + rnd() * 1.4, [x, z] = arcP(a, R), tang = a + (s > 0 ? 0 : Math.PI), [wx, wz] = [Math.cos(tang), Math.sin(tang)];
    zweig(x, Y + (i % 3) * 0.5, z, Math.atan2(wz, wx) + ((i % 3) - 1) * 0.55 + (rnd() - 0.5) * 0.3, 9 + 5 * voll + rnd() * 3, 0.9 + voll * 1.6 + rnd() * 0.8);
  }
  for (const [x, z, d, l] of [[-90, -36, 0.9, 12], [-60, -50, 0.5, 12], [90, -34, 2.2, 12], [64, -40, 2.6, 12], [-84, 44, -0.5, 12], [-86, 47, 0.2, 11], [86, 42, 3.5, 12], [87, 46, 2.8, 11]]) zweig(x, Y, z, d, l, 1.3);

  const kugel = (a, R, r, c, mat = glanz) => { const [x, z] = arcP(a, R); kugelXZ(x, z, r, c, mat); };
  const kugelXZ = (x, z, r, c, mat = glanz, y = 0) => { const m = at(x, Y + y + r, z, (rnd() - 0.5) * 1.1, rnd() * 6, (rnd() - 0.5) * 1.1); mat.add(ball(r, 28, 18), m, c); metall.add(cyl(r * 0.2, r * 0.24, r * 0.26, 12), m.clone().multiply(at(0, r * 1.04, 0)), 0xe2bd62); metall.add(new THREE.TorusGeometry(r * 0.13, r * 0.035, 6, 14), m.clone().multiply(at(0, r * 1.26, 0)), 0xe2bd62); };
  const ROT = 0x9c0f18, GOLD = 0xd9a63a, CREME = 0xe9dcc4, TANNE = 0x17553a;
  for (const s of [-1, 1]) for (const [a, R, r, c, m] of [[0.72, 48.4, 2.6, ROT], [0.86, 48.2, 1.9, CREME], [1.0, 48.8, 2.5, GOLD, metall], [1.22, 49.2, 3.1, ROT], [1.42, 48.2, 1.9, TANNE], [1.66, 49.4, 2.6, GOLD, metall], [1.92, 49.6, 2.4, ROT]]) kugel(s * a, R + rnd() * 0.6, r, c, m || glanz);

  // candles
  const teller = [[0, 0], [4.6, 0], [5.4, 0.5], [5.7, 1.1], [5.3, 1.1], [4.4, 0.5], [0, 0.45]];
  const kerze = (x, z, h, r = 2.3, c = 0x9c141a, mit = true, y = 0) => {
    if (mit) metall.add(lathe(teller), at(x, Y + y, z, 0, 0, 0, r / 2.3), 0xe2bd62);
    wachs.add(lathe([[0, 0], [r, 0], [r, h * 0.5], [r, h * 0.8], [r, h - 0.3], [r * 0.93, h], [r * 0.7, h - 0.15], [r * 0.35, h - 0.5], [0, h - 0.55]], 26), at(x, Y + y + 0.45, z), c); matt.add(cyl(0.09, 0.09, 1.1, 5), at(x, Y + y + h + 0.35, z), 0x2a1a10);
    kerzen.push([x, Y + y + h + 1, z]);
  };
  // left behind the board: three candles of different height, close together, with cones at their feet
  kerze(-54, -44, 12.5); kerze(-42.5, -56.5, 7.5); kerze(-54, -56, 16.5, 2.5, 0xeadfc8);
  // right behind the board, answering them
  kerze(44, -56.5, 9); kerze(55, -53, 14, 2.5, 0xeadfc8);
  // one at either side, where the garland ends
  kerze(-61.5, 21, 7); kerze(61.5, 21, 7);

  // pine cones: scales set in spirals
  const zapfen = (x, z, rot, k = 1) => { const m = at(x, Y + 2.05 * k, z, 0, rot, 1.45, k); matt.add(ball(1, 10, 8), m.clone().multiply(at(0, 2.7, 0, 0, 0, 0, 1.3, 3.0, 1.3)), 0x3a2212); const sch = new THREE.ConeGeometry(0.85, 1.5, 5).rotateX(1.95).translate(0, 0, 0.55); for (let i = 0; i < 52; i++) { const u = i / 52, a = i * 2.39996, R = 1.55 * Math.sin(Math.PI * Math.pow(0.12 + u * 0.83, 0.8)); matt.add(sch, m.clone().multiply(at(Math.sin(a) * R, 0.2 + u * 5.2, Math.cos(a) * R, 0, a, 0, 0.9 - u * 0.35)), i % 3 ? 0x7a5030 : 0x94683f); } };
  zapfen(-64, -57, 0.7, 0.9); zapfen(63.5, -58, 2.2, 0.85); zapfen(68, 13, 1.1); zapfen(-69, 14, 2.4, 0.9);

  // plate of biscuits, right hand side
  const china = 0xf4eee2, PX = 74, PZ = -16, stern = new THREE.Shape();
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, r = i % 2 ? 1.35 : 2.8; if (i) stern.lineTo(Math.cos(a) * r, Math.sin(a) * r); else stern.moveTo(r, 0); } stern.closePath();
  const sternGeo = (r, d) => new THREE.ExtrudeGeometry(stern, { depth: d, bevelEnabled: true, bevelThickness: 0.12, bevelSize: r, bevelSegments: 2, curveSegments: 1 }).rotateX(-Math.PI / 2), sterU = sternGeo(0.14, 0.5), sterO = sternGeo(-0.05, 0.1);
  const zimt = (x, y, z, r, k = 1, t = 0) => { matt.add(sterU, at(x, y + 0.12, z, t, r, 0, k), 0x7a4a24); matt.add(sterO, at(x, y + 0.72 * k, z, t, r, 0, k), 0xf6efe2); };
  const tellerG = lathe([[0, 0], [6.5, 0], [7.2, 0.25], [11.4, 1.0], [12, 1.35], [11.3, 1.25], [7, 0.55], [0, 0.5]], 48), rund = cyl(2.3, 2.35, 0.55, 20), jam = cyl(0.95, 0.95, 0.12, 14), kipferl = new THREE.TorusGeometry(1.7, 0.6, 8, 14, Math.PI * 1.05).rotateX(Math.PI / 2);
  const keksteller = (px, pz, k = 1) => {
    lack.add(tellerG, at(px, Y, pz, 0, 0, 0, k), china); metall.add(new THREE.TorusGeometry(11.7 * k, 0.14, 6, 56).rotateX(Math.PI / 2), at(px, Y + 1.32 * k, pz), 0xe2bd62);
    for (const [x, z, y] of [[-4.4, 3.4, 0], [0.4, 5.6, 0], [5.2, 3.0, 0], [-1.6, 4.4, 0.62], [3.0, 4.5, 0.62]]) { matt.add(rund, at(px + x * k, Y + 0.95 + y, pz + z * k, 0.03, rnd() * 6, 0.03, k), 0xd9a05c); lack.add(jam, at(px + x * k, Y + 1.24 + y, pz + z * k, 0, 0, 0, k), 0xa01020); }
    for (const [x, z, r, y] of [[-6, -2.4, 0.4, 0], [-2.6, -5.6, 2.2, 0], [2.6, -6.2, 4, 0], [-4, -4, 1.2, 0.8]]) matt.add(kipferl, at(px + x * k, Y + 1.25 + y, pz + z * k, 0, r, 0, k), 0xf4ead8);
    zimt(px + 1.4 * k, Y + 0.6, pz - 0.8 * k, 0.5, 0.9 * k); zimt(px + 6.4 * k, Y + 0.7, pz - 2 * k, 1.7, 0.85 * k); zimt(px + 3.8 * k, Y + 1.3, pz - 1.6 * k, 0.9, 0.85 * k, 0.12);
  };
  keksteller(PX, PZ); keksteller(66, 57, 0.82);
  for (const [x, z, r] of [[49, -44.5, 0.3], [53.4, -42, 1.1], [-59.5, -35, 0.7], [-63.5, -32, 1.5], [62, 29, 0.4], [-63, 30, 1.0]]) zimt(x, Y + 0.02, z, r, 0.92);

  // a bowl of clementines, left
  const schale = (x, z, k = 1) => { lack.add(lathe([[0, 0], [4.4, 0], [4.6, 0.5], [8, 2.6], [10.6, 6.2], [10.9, 6.9], [10.4, 6.8], [7.6, 3.2], [4.2, 1.2], [0, 1.1]], 40), at(x, Y, z, 0, 0, 0, k), 0x2c5a4a); };
  const frucht = (x, y, z, blatt) => { matt.add(ball(3.1, 24, 18), at(x, y, z, 0, rnd() * 6, 0, 1, 0.9, 1), rnd() < 0.5 ? 0xe8650c : 0xee7415); matt.add(cyl(0.22, 0.3, 0.6, 6), at(x, y + 2.85, z), 0x4a3a1c); if (blatt) gruen.add(ball(1, 12, 7), at(x + 1.5, y + 2.9, z + 0.4, 0.2, rnd() * 1.5, 0.25, 2.3, 0.14, 1.05), 0x2f6b2c); };
  schale(-75, -20); for (const [x, y, z, b] of [[-3.6, 6.2, 2.6, 1], [3.4, 6.2, 2.9, 0], [0.2, 6.2, -3.8, 1], [-0.1, 10.6, 0.6, 1], [5.2, 6.8, -2.2, 0], [-5.0, 6.9, -2.0, 0]]) frucht(-75 + x, Y + y, -20 + z, b);
  frucht(-63.5, Y + 2.8, -24, 1); frucht(-62, Y + 2.8, -17, 0);

  // nuts, cinnamon, orange slices, candy canes
  const nuss = ball(1.5, 14, 10), nus = (x, z, h) => matt.add(nuss, at(x, Y + (h ? 1 : 1.35), z, rnd() * 3, rnd() * 6, 0, h ? 0.7 : 1.12, h ? 0.68 : 0.95, h ? 0.7 : 0.98), h ? 0x8a5426 : 0xb98a52);
  for (const [x, z, h] of [[-60, -8, 0], [-63.5, -5.5, 0], [-61.4, -2.8, 1], [-58.6, -12.2, 1], [-65.8, -9.8, 1], [60, 1.5, 0], [63.2, 3.4, 0], [60.6, 5.6, 1]]) nus(x, z, h);
  const stange = cyl(0.55, 0.55, 10, 10, true).rotateZ(Math.PI / 2), buendel = (x, z, r) => { const m = at(x, Y, z, 0, r, 0); for (const [dy, dz] of [[0.55, 0], [0.55, 1.12], [1.5, 0.56]]) matt.add(stange, m.clone().multiply(at(0, dy, dz)), 0x8a4a22); band.add(new THREE.TorusGeometry(1.25, 0.16, 6, 16).rotateY(Math.PI / 2), m.clone().multiply(at(0, 0.95, 0.5)), 0xa3161c); };
  buendel(-64, 3, 0.6); buendel(62, -34, -0.7);
  const scheibe = cyl(2.6, 2.6, 0.35, 28); for (const [x, z] of [[-59.5, 37.5], [-64, 39.5], [60, 37], [65, 38.6]]) { matt.add(scheibe, at(x, Y + 0.25, z, rnd() * 0.12, 0, 0.05), 0xc4580f); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; matt.add(cyl(0.72, 0.72, 0.06, 3), at(x + Math.cos(a) * 1.4, Y + 0.46, z + Math.sin(a) * 1.4, 0, -a + 0.5, 0), 0xf2a23c); } }
  const streifen = bild(64, 64, (g) => { g.fillStyle = '#f8f4ee'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#c8141e'; g.lineWidth = 12; for (let i = -64; i < 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 64, 64); g.stroke(); } }, { repeat: [9, 1] });
  const stock = sammler(schatten), stockG = (() => { const p = [[-7, 0, 0], [2.5, 0, 0]]; for (let i = 1; i <= 8; i++) { const a = -Math.PI / 2 + i * Math.PI / 8 * 1.05; p.push([2.5 + Math.cos(a) * 2.2, 0, 2.2 + Math.sin(a) * 2.2]); } return tube(p, 0.6, 40, 10); })();
  stock.add(stockG, at(58, Y + 0.6, -42, 0, 0.5, 0)); stock.add(stockG, at(60, Y + 1.3, -43.5, 0, -0.75, 0.1));

  // presents on the table, at its corners
  packen(papier, band, -81, Y, -51, 21, 12, 17, 0.32, 0, 0xe6c983); packen(papier, band, -82, Y + 12, -51, 12, 7, 11, -0.25, 3, 0xa3161c); 
  packen(papier, band, 81, Y, -51, 20, 10, 18, -0.3, 2, 0xa3161c); packen(papier, band, 80, Y + 10, -51, 12, 9, 12, 0.4, 5, 0xe6c983); 
  packen(papier, band, -84, Y, 62, 16, 7, 12, 0.4, 7, 0xa3161c); packen(papier, band, 85, Y, 62, 14, 9, 13, -0.35, 1, 0xf0e2c4);

  // the mug belongs to the table all year round; at Christmas it holds cocoa with a candy cane
  const MX = 60, MZ = -55;
  glanzI.add(lathe([[0, 0], [3.7, 0], [4.05, 0.4], [4.3, 8.6], [4.15, 9], [3.9, 8.6], [3.65, 0.8], [0, 0.8]], 40), at(MX, Y, MZ), 0x1d5647); glanzI.add(new THREE.TorusGeometry(2.5, 0.62, 10, 22, Math.PI * 1.15), at(MX + 4.1, Y + 4.7, MZ, 0, 0, -Math.PI * 0.575), 0x1d5647); glanzI.add(new THREE.CircleGeometry(3.85, 32).rotateX(-Math.PI / 2), at(MX, Y + 7.4, MZ), 0x3a1806);
  for (const [x, z, r] of [[-1.3, 0.8, 0.3], [1.1, 1.3, 1.1], [0.2, -1.4, 2]]) matt.add(kiste(1.7, 1.4, 1.7, 0.3), at(MX + x, Y + 7.9, MZ + z, 0.2, r, 0.1), 0xfbf3e8);
  stock.add(stockG, at(MX + 1.2, Y + 9, MZ - 1.6, 0, 0.8, 1.25, 0.8));

  // needles: one three-sided spike each, all of them drawn at once
  {
    const g = new THREE.ConeGeometry(0.13, 1, 3, 1, true).translate(0, 0.5, 0), m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.55, envMapIntensity: 0.7 }), nadeln.length), c = new THREE.Color(), D = new THREE.Vector3(), q = new THREE.Quaternion();
    nadeln.forEach((n, i) => { q.setFromUnitVectors(UP, D.set(n[3], n[4], n[5]).normalize()); m.setMatrixAt(i, M4.compose(P.set(n[0], n[1], n[2]), q, S.set(1, n[6], 1))); m.setColorAt(i, c.setHSL(0.345 + n[8] * 0.055, 0.42 + n[8] * 0.16, (0.1 + n[8] * 0.09) * n[7])); });
    m.receiveShadow = true; m.frustumCulled = false; fest.add(m);
  }
  const std = (o) => new THREE.MeshStandardMaterial(o), phys = (o) => new THREE.MeshPhysicalMaterial(o);
  const hin = (gr, s, mat, wirft = true) => { const m = s.mesh(mat); m.castShadow = wirft; m.receiveShadow = true; gr.add(m); return m; };
  hin(fest, matt, std({ roughness: 0.78 })); hin(fest, glanz, phys({ roughness: 0.16, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.5 })); hin(fest, metall, std({ roughness: 0.24, metalness: 0.95, envMapIntensity: 1.9 }));
  hin(fest, gruen, std({ roughness: 0.6 })); hin(fest, lack, phys({ roughness: 0.24, clearcoat: 0.8, clearcoatRoughness: 0.12, side: THREE.DoubleSide })); hin(fest, stock, phys({ map: streifen, roughness: 0.25, clearcoat: 0.8 }));
  hin(fest, papier, phys({ map: PAPIER, roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.3 })); hin(fest, band, phys({ roughness: 0.34, sheen: 0.6, sheenRoughness: 0.4, sheenColor: new THREE.Color(0xffd9a0), side: THREE.DoubleSide }));
  const wachsMat = std({ roughness: 0.5, side: THREE.DoubleSide });
  wachsMat.onBeforeCompile = (s) => {            // wax lets the flame shine through from the top downwards
    s.uniforms.uFl = flamme; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWy;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWy = uv.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWy; uniform float uFl;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += (diffuseColor.rgb * vec3(1.6, .95, .5) + vec3(.09, .02, .0)) * smoothstep(.12, .62, vWy) * uFl * .85;');
  };
  hin(fest, wachs, wachsMat);
  hin(immer, glanzI, phys({ roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.1, side: THREE.DoubleSide }));

  /* ---------- small lights: one cloud of points, each a bright core in a soft glow ---------- */
  function lichter(liste, mat) {                 // [x, y, z, size in cm, r, g, b, twinkle]
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(liste.flatMap((l) => l.slice(0, 3)), 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(liste.map((l) => l[3]), 1)); g.setAttribute('aC', new THREE.Float32BufferAttribute(liste.flatMap((l) => l.slice(4, 7)), 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(liste.map((l) => l[7] || 0), 1)); g.setAttribute('aP', new THREE.Float32BufferAttribute(liste.map(() => rnd() * 6.283), 1));
    const p = new THREE.Points(g, mat); p.frustumCulled = false; p.renderOrder = 5; return p;
  }
  const pxH = { value: 1000 };                   // half the height of the picture in pixels, over the tangent of half the angle of view
  const lichtMat = new THREE.ShaderMaterial({ uniforms: { uT: zeit, uH: pxH }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float aS, aT, aP; attribute vec3 aC; uniform float uT, uH; varying vec3 vC;\nvoid main(){ float w = .5 + .5 * sin(uT * (.6 + fract(aP * 7.3) * 1.3) + aP); vC = aC * (1. - aT * w); vec4 p = modelViewMatrix * vec4(position, 1.); p.z += 1.2; gl_Position = projectionMatrix * p; gl_PointSize = clamp(aS * uH / -p.z, 2., 220.); }',
    fragmentShader: 'varying vec3 vC;\nvoid main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = length(q); if (r > 1.) discard; float g = exp(-r * r * 7.) * .3 * (1. - r) + smoothstep(.19, .1, r) * 2.6; gl_FragColor = vec4(vC * g, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  {
    const pts = [], l = [];
    for (const s of [-1, 1]) { const q = []; for (let i = 0; i < 26; i++) { const t = i / 25, [x, z] = arcP(s * (0.06 + t * 2.06), 53 + (i % 2 ? 2.6 : -2.4)); q.push([x, Y + 2.7 + (i % 2 ? 1.5 : 0.2) + 1.4 * Math.sin(t * 3.1) + rnd() * 0.5, z]); } pts.push(q); }
    const draht = sammler(); for (const q of pts) { draht.add(tube(q, 0.07, 160, 4), new THREE.Matrix4(), 0x16301c); const c = new THREE.CatmullRomCurve3(q.map((p) => new THREE.Vector3(...p))); for (let i = 0; i < 32; i++) { const p = c.getPoint((i + 0.5) / 32); l.push([p.x, p.y + 0.35, p.z, 4.6, 1, 0.66, 0.28, 0.4]); } }
    fest.add(draht.mesh(std({ roughness: 0.7 })), lichter(l, lichtMat));
  }

  /* ====================================================================================================
     The room. Lit once, here: every corner of every shape gets the light of the lamps, the fire, the tree. */
  const LAMPEN = [[-60, 150, 20, 1.0, 0.76, 0.5, 0.95, 260], [-168, -30, -380, 1.0, 0.42, 0.13, 1.5, 85], [130, 40, -270, 1.0, 0.72, 0.38, 0.75, 110], [285, 85, -300, 1.0, 0.72, 0.42, 1.5, 120], [-300, 70, -140, 1.0, 0.7, 0.4, 0.9, 130], [20, 70, -400, 0.45, 0.6, 1.0, 0.25, 60], [20, 8, -385, 1.0, 0.75, 0.42, 0.75, 45],
    [286, 82, 330, 1.0, 0.72, 0.42, 1.5, 125], [-170, 75, 330, 1.0, 0.74, 0.42, 0.95, 95], [-10, 60, 365, 0.45, 0.6, 1.0, 0.3, 75], [-60, 30, 285, 1.0, 0.75, 0.45, 0.45, 90]];
  const beleuchte = (p, n, c) => {
    let r = 0.2 + 0.05 * n.y, g = 0.145 + 0.04 * n.y, b = 0.105 + 0.03 * n.y;
    for (const L of LAMPEN) { const dx = L[0] - p.x, dy = L[1] - p.y, dz = L[2] - p.z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2), k = Math.max(0, (dx * n.x + dy * n.y + dz * n.z) / d * 0.8 + 0.2) * L[6] / (1 + d2 / (L[7] * L[7])); r += L[3] * k; g += L[4] * k; b += L[5] * k; }
    const e = Math.min(1, 0.45 + (p.y - FLOOR) / 60) * Math.min(1, 0.55 + Math.min(Math.abs(p.z + 432), Math.abs(p.z - 402)) / 60); c.r *= r * e; c.g *= g * e; c.b *= b * e;       // darker into the corners
  };
  const T = sammler(beleuchte), R = sammler(beleuchte), RF = sammler(beleuchte), RP = sammler(beleuchte), RB = sammler(beleuchte), basis = (o) => new THREE.MeshBasicMaterial(Object.assign({ fog: false }, o));
  const wand = (w, h, m, col, map, uvr = [1, 1]) => { const s = sammler(beleuchte); s.add(new THREE.PlaneGeometry(w, h, 40, 24), m, col, [0, 0, uvr[0], uvr[1]]); raum.add(s.mesh(basis({ map: map || null }))); };
  const dielen = bild(1024, 1024, (g, W) => { g.drawImage(paintWood(woodField(512, 512, 66, { along: 3, across: 22, rings: 7, warp: 1.2, warpF: 2, wobble: 0.8, ringMix: 0.5, pore: 0.2 }), 512, 512, '#6b4122', '#ad7a48'), 0, 0, W, W); const r = K.mulberry(4); for (let i = 0; i < 8; i++) { g.fillStyle = r() < 0.5 ? 'rgba(40,18,6,.22)' : 'rgba(255,215,150,.1)'; g.fillRect(0, i * 128, W, 128); g.fillStyle = 'rgba(20,8,2,.75)'; g.fillRect(0, i * 128, W, 4); g.fillRect(r() * W, i * 128, 4, 128); } }, { repeat: [1, 1] });
  const tapete = bild(256, 256, (g) => { g.fillStyle = '#d6bf98'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(150,112,66,.4)'; g.fillStyle = 'rgba(150,112,66,.3)'; g.lineWidth = 3; for (const [x, y] of [[64, 64], [192, 192]]) { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, y + 58); g.quadraticCurveTo(x + s * 50, y + 18, x, y - 52); g.stroke(); g.beginPath(); g.ellipse(x + s * 24, y + 8, 7, 17, s * 0.7, 0, 7); g.fill(); } g.beginPath(); g.arc(x, y - 4, 7, 0, 7); g.fill(); } }, { repeat: [1, 1] });
  const HW = -432, q = Math.PI / 2;
  wand(700, 860, at(0, FLOOR, -15, -q, 0, 0), 0xffffff, dielen, [5, 6]);
  wand(700, 270, at(0, FLOOR + 135, HW), 0xf0dcc0, tapete, [18, 7]); wand(860, 270, at(-345, FLOOR + 135, -15, 0, q), 0xf0dcc0, tapete, [20, 7]); wand(860, 270, at(345, FLOOR + 135, -15, 0, -q), 0xf0dcc0, tapete, [20, 7]); wand(700, 860, at(0, FLOOR + 270, -15, q), 0xe9d9bd);
  // panelling along the walls, a rug under the table
  R.add(box(700, 78, 3, 40, 6, 1), at(0, FLOOR + 39, HW + 2), 0xe6dccb); R.add(box(700, 4, 6, 40, 1, 1), at(0, FLOOR + 80, HW + 3), 0xf3eadb); for (let x = -330; x <= 330; x += 44) R.add(box(34, 52, 1.6, 2, 4, 1), at(x + 6, FLOOR + 42, HW + 4), 0xf1e8d9); R.add(box(700, 9, 5, 40, 1, 1), at(0, FLOOR + 265, HW + 3), 0xf3eadb);
  for (const s of [-1, 1]) { R.add(box(3, 78, 834, 1, 5, 48), at(s * 343, FLOOR + 39, -15), 0xe6dccb); R.add(box(6, 4, 834, 1, 1, 48), at(s * 342, FLOOR + 80, -15), 0xf3eadb); R.add(box(5, 9, 834, 1, 1, 48), at(s * 342, FLOOR + 265, -15), 0xf3eadb); }
  T.add(new THREE.CircleGeometry(185, 60).rotateX(-q), at(0, FLOOR + 0.6, -20), 0x7a2a26); T.add(new THREE.RingGeometry(150, 172, 60).rotateX(-q), at(0, FLOOR + 1, -20), 0xc9a566); T.add(new THREE.RingGeometry(60, 66, 48).rotateX(-q), at(0, FLOOR + 1, -20), 0xc9a566);
  for (const x of [-80, 80]) for (const z of [-88, 64]) T.add(box(8, 70, 8, 1, 4, 1), at(x, FLOOR + 35, z), 0x7a4e2a);        // legs of the table

  // the window: a snowy evening outside
  const FX = 22, FY = 84, FW = 124, FH = 138;
  const abend = bild(512, 576, (g, W, H) => {
    let l = g.createLinearGradient(0, 0, 0, H); l.addColorStop(0, '#12254c'); l.addColorStop(0.45, '#3a5b98'); l.addColorStop(0.72, '#8f8fb4'); l.addColorStop(1, '#a9b6d6'); g.fillStyle = l; g.fillRect(0, 0, W, H);
    const r = K.mulberry(12); g.fillStyle = '#fff'; for (let i = 0; i < 40; i++) { g.globalAlpha = 0.3 + r() * 0.6; g.fillRect(r() * W, r() * H * 0.4, 2, 2); } g.globalAlpha = 1;
    g.fillStyle = 'rgba(255,244,214,.95)'; g.beginPath(); g.arc(395, 92, 25, 0, 7); g.fill(); l = g.createRadialGradient(395, 92, 20, 395, 92, 120); l.addColorStop(0, 'rgba(255,240,205,.5)'); l.addColorStop(1, 'rgba(255,240,205,0)'); g.fillStyle = l; g.fillRect(0, 0, W, 300);
    g.fillStyle = '#4b6396'; g.beginPath(); g.moveTo(0, 400); g.quadraticCurveTo(120, 300, 260, 380); g.quadraticCurveTo(400, 310, W, 370); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    const haus = (x, y, w, h) => { g.fillStyle = '#2c2436'; g.fillRect(x, y, w, h); g.fillStyle = '#dfe8f8'; g.beginPath(); g.moveTo(x - 10, y + 5); g.lineTo(x + w / 2, y - h * 0.62); g.lineTo(x + w + 10, y + 5); g.fill(); g.fillStyle = '#ffc765'; for (const a of [0.18, 0.6]) g.fillRect(x + w * a, y + h * 0.3, w * 0.22, h * 0.32); };
    haus(48, 412, 84, 66); haus(330, 396, 96, 76); haus(206, 430, 66, 50); g.fillStyle = '#2c2436'; g.fillRect(272, 340, 30, 130); g.fillStyle = '#dfe8f8'; g.beginPath(); g.moveTo(266, 344); g.lineTo(287, 268); g.lineTo(308, 344); g.fill(); g.fillStyle = '#ffc765'; g.fillRect(281, 372, 12, 20);
    const baum = (x, y, h) => { for (let t = 0; t < 4; t++) { const w = h * (0.13 + t * 0.075), yy = y - h + t * h * 0.22; g.fillStyle = '#1d3442'; g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy + h * 0.36); g.lineTo(x - w, yy + h * 0.36); g.fill(); g.fillStyle = 'rgba(232,240,252,.85)'; g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w * 0.62, yy + h * 0.2); g.lineTo(x - w * 0.3, yy + h * 0.17); g.fill(); } };
    g.fillStyle = '#dbe5f6'; g.beginPath(); g.moveTo(0, 478); g.quadraticCurveTo(200, 446, 330, 478); g.quadraticCurveTo(430, 490, W, 462); g.lineTo(W, H); g.lineTo(0, H); g.fill(); baum(24, 520, 150); baum(168, 505, 96); baum(468, 530, 185);
  });
  raum.add(Object.assign(new THREE.Mesh(new THREE.PlaneGeometry(FW, FH).translate(FX, FY, HW + 1.2), basis({ map: abend, color: new THREE.Color(1.15, 1.15, 1.2) }))));
  const weiss = 0xf6efe2; for (const s of [-1, 1]) R.add(box(8, FH + 16, 7, 1, 8, 1), at(FX + s * (FW / 2 + 3), FY, HW + 4), weiss); for (const s of [-1, 1]) R.add(box(FW + 14, 8, 7, 8, 1, 1), at(FX, FY + s * (FH / 2 + 4), HW + 4), weiss); R.add(box(4, FH, 5, 1, 8, 1), at(FX, FY, HW + 4), weiss); for (const y of [-22, 24]) R.add(box(FW, 2.6, 4, 8, 1, 1), at(FX, FY + y, HW + 4), weiss); for (const s of [-1, 1]) R.add(box(2.6, FH, 4, 1, 8, 1), at(FX + s * FW / 4, FY, HW + 4), weiss);
  R.add(box(FW + 32, 5, 24, 10, 1, 2), at(FX, FY - FH / 2 - 7, HW + 13), weiss);
  const vorhang = (x, s) => { const g = new THREE.PlaneGeometry(44, 178, 44, 20), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), yy = p.getY(i) / 89, t = Math.exp(-Math.pow((yy + 0.28) / 0.22, 2)); p.setX(i, X * (1 - 0.45 * t) + s * 9 * t); p.setZ(i, Math.sin(X * 0.85) * 3.4 * (1 - 0.35 * t)); } g.computeVertexNormals(); R.add(g, at(x, FY - 6, HW + 14), 0x9a2a28); R.add(new THREE.TorusGeometry(12, 1.4, 6, 20).rotateX(q), at(x + s * 9, FY - 31, HW + 14, 0, 0, 0, 1, 1, 0.45), 0xd2aa5c); };
  vorhang(FX - FW / 2 - 16, -1); vorhang(FX + FW / 2 + 16, 1); R.add(cyl(1.6, 1.6, FW + 90, 10).rotateZ(q), at(FX, FY + 84, HW + 16), 0xb98a3c); for (const s of [-1, 1]) R.add(ball(4, 12, 8), at(FX + s * (FW / 2 + 47), FY + 84, HW + 16), 0xd2a24c);

  // fireplace on the left
  const KX = -168, KZ = HW + 24;
  const ziegel = (x, y, w, h, z, tief) => { const r = K.mulberry((x * 7 + y * 3) | 0); for (let j = 0; j * 9 < h; j++) for (let i = -1; i * 21 < w; i++) { const a = Math.max(0, i * 21 + (j % 2) * 10.5), b = Math.min(w, i * 21 + (j % 2) * 10.5 + 19.6); if (b - a < 2) continue; const c = 0.8 + r() * 0.35; R.add(box(b - a, 7.8, tief), at(x + (a + b) / 2, y + j * 9 + 4, z), new THREE.Color(0.42 * c, 0.15 * c, 0.09 * c)); } };
  R.add(box(150, 128, 38, 8, 8, 1), at(KX, FLOOR + 64, KZ - 6), 0xb09a80); ziegel(KX - 75, FLOOR, 34, 116, KZ + 13, 5); ziegel(KX + 41, FLOOR, 34, 116, KZ + 13, 5); ziegel(KX - 41, FLOOR + 84, 82, 32, KZ + 13, 5);
  R.add(box(174, 8, 52, 12, 1, 3), at(KX, FLOOR + 124, KZ), 0x6b4022); R.add(box(164, 6, 46, 12, 1, 3), at(KX, FLOOR + 117, KZ), 0x5c361c); R.add(box(110, 134, 30, 8, 8, 1), at(KX, FLOOR + 195, KZ - 8), 0xe2d0b0); R.add(box(170, 6, 66, 10, 1, 3), at(KX, FLOOR + 3, KZ + 10), 0x7f7468);
  raum.add(new THREE.Mesh(new THREE.PlaneGeometry(82, 84).translate(KX, FLOOR + 42, KZ + 13.4), basis({ map: bild(256, 256, (g) => { g.fillStyle = '#120603'; g.fillRect(0, 0, 256, 256); const l = g.createRadialGradient(128, 250, 10, 128, 235, 190); l.addColorStop(0, '#ff8a26'); l.addColorStop(0.35, '#a23508'); l.addColorStop(1, 'rgba(18,6,3,0)'); g.fillStyle = l; g.fillRect(0, 0, 256, 256); }) })));
  for (const [x, y, r] of [[-16, 9, 0.25], [14, 9, -0.2], [0, 17, 0.06]]) R.add(cyl(5.5, 6, 46, 10).rotateZ(q), at(KX + x * 0.4, FLOOR + y, KZ + 17, 0, r, 0), 0x6a4226);
  const flammeTex = bild(64, 128, (g) => { const l = g.createRadialGradient(32, 98, 3, 32, 84, 72); l.addColorStop(0, 'rgba(255,246,196,1)'); l.addColorStop(0.32, 'rgba(255,186,70,.95)'); l.addColorStop(0.66, 'rgba(255,92,18,.45)'); l.addColorStop(1, 'rgba(255,60,8,0)'); g.fillStyle = l; g.beginPath(); g.moveTo(32, 2); g.bezierCurveTo(42, 40, 62, 62, 60, 96); g.bezierCurveTo(56, 126, 8, 126, 4, 96); g.bezierCurveTo(2, 62, 22, 40, 32, 2); g.fill(); });
  for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.42, 0), basis({ map: flammeTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(2.2, 1.7, 1.3) })); m.position.set(KX - 28 + i * 7, FLOOR + 12 + (i % 2) * 5, KZ + 20 + (i % 3)); m.userData = { h: 26 + 24 * Math.sin((i + 0.6) / 9.2 * 3.14) + (i % 3) * 5, ph: i * 1.9 }; raum.add(m); feuer.push(m); }

  // shelf with books on the right, a floor lamp, an armchair, a chair opposite, pictures
  { const r = K.mulberry(71), bx = 300, bz = -230; R.add(box(44, 230, 4, 1, 10, 1), at(bx + 20, FLOOR + 115, bz - 90), 0x6a4225); R.add(box(44, 230, 4, 1, 10, 1), at(bx + 20, FLOOR + 115, bz + 90), 0x6a4225); R.add(box(3, 230, 180, 1, 10, 8), at(bx + 40, FLOOR + 115, bz), 0x4a2c18);
    for (let e = 0; e < 7; e++) { R.add(box(44, 4, 180, 1, 1, 8), at(bx + 20, FLOOR + 2 + e * 37.5, bz), 0x6a4225); if (e < 6) for (let z = -84; z < 80;) { const w = 3.5 + r() * 5; if (r() < 0.07) { z += 14; continue; } const h = 22 + r() * 10; R.add(box(22 + r() * 6, h, w), at(bx + 22, FLOOR + 4 + e * 37.5 + h / 2, bz + z + w / 2), [0x7a2222, 0x2a4a3a, 0x283a5a, 0xc9a35c, 0xd8cbb2, 0x5a3218, 0x8c4a24][(r() * 7) | 0]); z += w + 0.4; } } }
  R.add(cyl(1.4, 1.4, 150, 8), at(262, FLOOR + 75, -352), 0xb98a3c); R.add(cyl(17, 19, 5, 24), at(262, FLOOR + 2, -352), 0xb98a3c); { const m = new THREE.Mesh(cyl(19, 30, 36, 28, true), basis({ color: new THREE.Color(2.0, 1.3, 0.72), side: THREE.DoubleSide })); m.position.set(262, FLOOR + 160, -352); raum.add(m); }
  { const s = (w, h, d, x, y, z, rx = 0) => { const g = kiste(w, h, d, Math.min(w, h, d) * 0.28); R.add(g, at(-108, FLOOR, -262, 0, 0.45, 0).multiply(at(x, y, z, rx)), 0x39584c); }; s(84, 26, 78, 0, 30, 0); s(82, 74, 22, 0, 72, -32, -0.16); s(18, 48, 78, -42, 42, 2); s(18, 48, 78, 42, 42, 2); }
  { const h = 0x7a4a28, st = (w, hh, d, x, y, z, rx = 0) => T.add(kiste(w, hh, d, 0.8), at(4, FLOOR, -112).multiply(at(x, y, z, rx)), h); for (const s of [-1, 1]) st(4, 100, 4.4, s * 20, 50, -20, -0.05); for (const [y, hh] of [[92, 10], [76, 6], [62, 6]]) st(38, hh, 2.4, 0, y, -21 - (y - 50) * 0.05); st(46, 4.5, 44, 0, 45, 0); for (const s of [-1, 1]) st(4, 44, 4, s * 19, 22, 19); }
  const rahmen = (x, y, w, h, wandZ, c) => { R.add(box(w, h, 3, 2, 2, 1), at(x, y, wandZ), 0xb98a3c); R.add(box(w - 7, h - 7, 3.4, 2, 2, 1), at(x, y, wandZ + 0.3), 0xeee4d0); R.add(box(w - 19, h - 19, 3.8, 2, 2, 1), at(x, y, wandZ + 0.5), c); };
  rahmen(182, 74, 44, 58, HW + 3, 0x47624e); rahmen(232, 92, 34, 34, HW + 3, 0x9a5a38); rahmen(232, 48, 34, 40, HW + 3, 0x2f4a68);
  // side walls: a door with a wreath on one, a tall window on the other
  { const D = at(338, FLOOR, 150, 0, -q, 0), t = (g, x, y, z, c) => R.add(g, D.clone().multiply(at(x, y, z)), c); t(box(104, 214, 6, 4, 8, 1), 0, 107, -1, weiss); t(box(86, 202, 7, 4, 8, 1), 0, 101, 0, 0xe9ddc6); for (const y of [48, 142]) for (const s of [-1, 1]) t(box(32, y > 90 ? 96 : 66, 8, 2, 4, 1), s * 20, y, 0.4, 0xf6efe2); t(ball(3.2, 12, 9), 36, 98, 7, 0xc99a48); }
  { const D = at(-341, FLOOR, 160, 0, q, 0), t = (g, x, y, z, c) => R.add(g, D.clone().multiply(at(x, y, z)), c), m = new THREE.Mesh(new THREE.PlaneGeometry(110, 138), basis({ map: abend, color: new THREE.Color(1.1, 1.1, 1.15) })); m.applyMatrix4(D.clone().multiply(at(0, 162, 1))); raum.add(m); for (const s of [-1, 1]) { t(box(8, 150, 7, 1, 8, 1), s * 57, 162, 3, weiss); t(box(122, 8, 7, 8, 1, 1), 0, 162 + s * 72, 3, weiss); t(box(2.6, 138, 4, 1, 8, 1), s * 28, 162, 3, weiss); } t(box(4, 138, 5, 1, 8, 1), 0, 162, 3, weiss); for (const y of [140, 186]) t(box(110, 2.6, 4, 8, 1, 1), 0, y, 3, weiss); t(box(140, 5, 22, 8, 1, 2), 0, 88, 10, weiss); }
  raum.add(R.mesh(basis({ side: THREE.DoubleSide }))); amTisch.add(T.mesh(basis({ side: THREE.DoubleSide })));

  /* ---------- Christmas in the room ---------- */
  const zweigTex = bild(256, 512, (g, W, H) => { const r = K.mulberry(8); g.lineCap = 'round'; const ast = (x0, y0, a, l, d) => { const x1 = x0 + Math.sin(a) * l, y1 = y0 - Math.cos(a) * l; g.strokeStyle = '#4a3018'; g.lineWidth = d ? 5 : 3; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); for (let i = 0; i < l / 2.1; i++) { const u = i / (l / 2.1), x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u; for (const s of [-1, 1]) { const b = a + s * (0.6 + r() * 0.5), q2 = (24 + r() * 14) * (1 - u * 0.45); g.strokeStyle = 'hsl(' + (138 + r() * 22) + ',' + (34 + r() * 18) + '%,' + (17 + r() * 21) + '%)'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(b) * q2, y - Math.cos(b) * q2); g.stroke(); } } }; ast(W / 2, H, 0, H * 0.93, 1); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) ast(W / 2, H * (0.94 - i * 0.135), s * 0.82, 112 - i * 13, 0); });
  zweigTex.generateMipmaps = true;
  const nadelwerk = sammler((p, n, c) => { const f = [n.x, n.y, n.z]; n.set(0, 0.55, 0.5).normalize(); beleuchte(p, n, c); n.set(...f); });
  const wedel = (() => { const g = new THREE.PlaneGeometry(1, 1, 2, 4).rotateX(-q).translate(0, 0, 0.5), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 0.12 * Math.sin(p.getZ(i) * 3.0) - 0.2 * p.getZ(i) * p.getZ(i) - 0.35 * Math.abs(p.getX(i)) * p.getZ(i)); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) + 0.5, p.getZ(i)); g.computeVertexNormals(); return g; })();
  const BX = 128, BZ = -318, BH = 212, kugelnR = [ROT, 0xe0aa3c, 0xe9dcc4, 0xc22a30], raumLicht = [], r2 = K.mulberry(1224);
  RF.add(cyl(4, 6, 40, 10), at(BX, FLOOR + 18, BZ), 0x4a2e18); RF.add(cyl(19, 15, 22, 20), at(BX, FLOOR + 11, BZ), 0x8f1a20);
  for (let t = 0; t < 22; t++) {
    const u = t / 21, y = FLOOR + 30 + u * (BH - 44), rad = 78 * Math.pow(1 - u, 0.86) + 9, n = Math.round(9 + 15 * (1 - u));
    for (let i = 0; i < n; i++) {
      const a = (i + (t % 2) * 0.5 + r2() * 0.5) / n * 6.2832, l = rad * (0.86 + r2() * 0.26), hell = 0.8 + r2() * 0.5; if (Math.cos(a) < -0.72) continue;
      nadelwerk.add(wedel, at(BX, y + r2() * 6, BZ, 0.12 + u * -0.5, a, (r2() - 0.5) * 0.5, Math.max(15, l * 0.55), l * 0.9, l), new THREE.Color(hell, hell, hell));
      if (r2() < 0.62) raumLicht.push([BX + Math.sin(a) * l * 0.93, y - l * 0.13 + 4, BZ + Math.cos(a) * l * 0.93, 8 + r2() * 5, 1.7, 1.08, 0.44, 0.3]);
      if (r2() < 0.36) { const rr = 3.2 + r2() * 2; RB.add(ball(rr, 14, 10), at(BX + Math.sin(a) * l * 0.88, y - l * 0.2 - 2, BZ + Math.cos(a) * l * 0.88), kugelnR[(r2() * 4) | 0]); }
    }
  }
  raumFest.add(nadelwerk.mesh(basis({ map: zweigTex, alphaTest: 0.35, side: THREE.DoubleSide })));
  const kette = []; for (let i = 0; i <= 170; i++) { const u = i / 170, a = u * 6.2832 * 6.5, l = (76 * Math.pow(1 - u, 0.86) + 10) * 0.98; kette.push([BX + Math.sin(a) * l, FLOOR + 32 + u * (BH - 46) - l * 0.12 + 2.4 * Math.sin(a * 5), BZ + Math.cos(a) * l]); } RF.add(tube(kette, 0.9, 520, 5), new THREE.Matrix4(), 0xe0b050);
  { const s = sternGeo(0.3, 1), m = new THREE.Mesh(s, basis({ color: new THREE.Color(3.2, 2.3, 1.0) })); m.applyMatrix4(at(BX, FLOOR + BH + 8, BZ, q, 0, 0, 4.4)); raumFest.add(m); raumLicht.push([BX, FLOOR + BH + 8, BZ + 4, 74, 0.8, 0.56, 0.24, 0]); }
  // presents: heaped round the tree, on a bench under the window, on the armchair
  const schl = [0xe6c983, 0xa3161c, 0xf0e2c4];
  const haufen = [[88, 0, -250, 42, 30, 36, 0.3, 0, 0], [92, 30, -252, 28, 20, 26, -0.4, 2, 1], [94, 50, -252, 16, 13, 16, 0.5, 1, 2], [136, 0, -232, 46, 24, 38, -0.2, 1, 2], [140, 24, -234, 30, 24, 28, 0.35, 4, 0], [182, 0, -244, 38, 40, 34, 0.25, 5, 0], [184, 40, -246, 24, 17, 24, -0.3, 7, 1], [214, 0, -286, 34, 52, 30, -0.4, 3, 1], [136, 48, -234, 17, 13, 17, -0.2, 6, 1], [56, 0, -262, 30, 46, 28, -0.3, 6, 1], [-104, 45, -252, 34, 20, 28, 0.6, 2, 1], [-106, 65, -254, 22, 15, 20, 0.2, 5, 0], [-222, 0, -330, 36, 46, 32, 0.3, 4, 0], [-190, 0, -318, 28, 30, 28, -0.2, 7, 1], [250, 0, -140, 44, 34, 38, -0.5, 0, 0], [254, 34, -142, 28, 20, 26, 0.2, 1, 2], [-256, 0, -120, 44, 30, 40, 0.4, 5, 0], [-258, 30, -122, 28, 24, 26, -0.2, 2, 1]];
  for (const [x, y, z, w, h, d, r, t, c] of haufen) packen(RP, RF, x, FLOOR + y, z, w, h, d, r, t, schl[c], 1.15);
  raumFest.add(RP.mesh(basis({ map: PAPIER })));
  // mantelpiece: a garland, candles, stockings; over it a wreath
  const gr = (x, y, z, l, r, rx = 0) => nadelwerkM.add(wedel, at(x, y, z, rx, r, 0, l * 0.55, l, l), new THREE.Color(1.1, 1.1, 1.1)), nadelwerkM = sammler((p, n, c) => { const f = [n.x, n.y, n.z]; n.set(0, 0.5, 0.7).normalize(); beleuchte(p, n, c); n.set(...f); });
  for (let i = 0; i < 46; i++) { const u = i / 45, x = KX - 84 + u * 168, sag = -9 * Math.abs(Math.sin(u * Math.PI * 3)); gr(x, FLOOR + 130 + sag * 0.6, KZ + 22, 20 + r2() * 8, (r2() - 0.5) * 2.4, 0.5 + r2() * 0.5); if (i % 2) raumLicht.push([x, FLOOR + 128 + sag, KZ + 36, 13, 1.5, 0.95, 0.4, 0.25]); if (i % 5 === 2) RB.add(ball(4, 14, 10), at(x, FLOOR + 122 + sag, KZ + 36), kugelnR[i % 4]); }
  for (let i = 0; i < 40; i++) { const a = i / 40 * 6.2832; gr(KX + Math.sin(a) * 26, FLOOR + 196 + Math.cos(a) * 26, KZ + 9, 17 + r2() * 5, r2() * 6, q * (0.6 + r2() * 0.8)); if (i % 4 === 0) RB.add(ball(3.2, 12, 9), at(KX + Math.sin(a) * 27, FLOOR + 196 + Math.cos(a) * 27, KZ + 16), kugelnR[(i / 4) % 2]); if (i % 4 === 2) raumLicht.push([KX + Math.sin(a) * 26, FLOOR + 196 + Math.cos(a) * 26, KZ + 19, 12, 1.4, 0.9, 0.4, 0.3]); }
  RF.add(schleife, at(KX, FLOOR + 166, KZ + 18, q, 0, 0, 5), 0xa3161c);
  for (const [i, x] of [-52, -17, 18, 53].entries()) { const c = [0xa81a20, 0x2a5a40, 0xa81a20, 0xe5d6b8][i], m = at(KX + x, FLOOR + 112, KZ + 24, 0, 0, 0.05 * (i % 2 ? 1 : -1)), g = (geo, mm, col) => RF.add(geo, m.clone().multiply(mm), col); g(kiste(15, 30, 5, 2), at(0, -16, 0), c); g(kiste(24, 14, 5.4, 2.4), at(5, -34, 0, 0, 0, -0.12), c); g(kiste(18, 9, 6.6, 2.2), at(0, -1, 0), 0xf4ecdc); g(kiste(8, 9, 5.8, 2), at(14, -36, 0), 0xf4ecdc); }
  for (const [x, h] of [[-62, 24], [-48, 16], [50, 18], [64, 27]]) { RF.add(cyl(3.6, 3.6, h, 14), at(KX + x, FLOOR + 128 + h / 2, KZ - 2), 0xf0e4cc); raumLicht.push([KX + x, FLOOR + 133 + h, KZ, 30, 2.0, 1.2, 0.45, 0.1]); }
  raumFest.add(nadelwerkM.mesh(basis({ map: zweigTex, alphaTest: 0.35, side: THREE.DoubleSide })));
  // candle arch on the window sill, lights round the window
  const SY = FY - FH / 2 - 4.5; RF.add(box(76, 4, 9), at(FX, SY + 2, HW + 16), 0xa4713c); for (const [ra, d] of [[34, 3], [27, 1.6]]) RF.add(new THREE.TorusGeometry(ra, d * 0.6, 6, 40, Math.PI), at(FX, SY + 4, HW + 16), 0xb98148); for (const [x, h] of [[-18, 9], [-9, 14], [0, 17], [9, 14], [18, 9]]) RF.add(new THREE.ConeGeometry(4.4, h, 8), at(FX + x, SY + 4 + h / 2, HW + 16), 0x7e5226);
  for (let i = 0; i < 7; i++) { const a = Math.PI * (0.06 + 0.88 * i / 6), x = FX + Math.cos(a) * 34, y = SY + 4 + Math.sin(a) * 34; RF.add(cyl(1, 1, 7, 8), at(x, y + 4, HW + 16), 0xf6ecd4); raumLicht.push([x, y + 11, HW + 18, 24, 1.9, 1.15, 0.45, 0.06]); }
  for (let i = 0; i < 56; i++) { const u = i / 55, L = 2 * FH + FW, s = u * L, x = s < FH ? -FW / 2 - 4 : s > FH + FW ? FW / 2 + 4 : -FW / 2 + s - FH, y = s < FH ? -FH / 2 + s : s > FH + FW ? FH / 2 - (s - FH - FW) : FH / 2 + 5; raumLicht.push([FX + x, FY + y, HW + 10, 11, 1.4, 0.95, 0.5, 0.45]); }
  for (let i = 0; i < 64; i++) { const u = i / 63, x = -330 + u * 660; raumLicht.push([x, FLOOR + 252 - 13 * Math.abs(Math.sin(u * Math.PI * 7)), HW + 9, 14, 1.4, 0.9, 0.42, 0.3]); }
  raumFest.add(RF.mesh(basis({ side: THREE.DoubleSide })));
  const rk = RB.mesh(new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.55, envMapIntensity: 1.2 })); raumFest.add(rk);
  raumFest.add(lichter(raumLicht, lichtMat));
  function schnee(FX, FY, FW, FH, HW) {           // snow falling outside a window
    const n = 90, g = new THREE.BufferGeometry(), p = [], a = []; for (let i = 0; i < n; i++) { p.push(FX + (r2() - 0.5) * (FW - 4), r2(), HW + 1.8 + r2()); a.push(r2()); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(a, 1));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uT: zeit, uH: pxH }, transparent: true, depthWrite: false, vertexShader: `attribute float aP; uniform float uT, uH; void main(){ float h = fract(position.y - uT * (.035 + aP * .03)); vec4 p = modelViewMatrix * vec4(position.x + sin(uT * .5 + aP * 40.) * 3., ${(FY - FH / 2).toFixed(1)} + h * ${FH.toFixed(1)}, position.z, 1.); gl_Position = projectionMatrix * p; gl_PointSize = (1.2 + aP * 1.6) * uH / -p.z; }`, fragmentShader: 'void main(){ float r = length(gl_PointCoord * 2. - 1.); gl_FragColor = vec4(vec3(.95, .97, 1.), smoothstep(1., .3, r) * .85);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; return m;
  }
  raum.add(schnee(FX, FY, FW, FH, HW));
  const sued = baueSued({ K, FLOOR, HW: -402, at, box, cyl, ball, tube, kiste, lathe, bild, basis, sammler, beleuchte, packen, schleife, wedel, sternGeo, PAPIER, tapete, zweigTex, lichter, lichtMat, schnee, kugeln: kugelnR });
  raum.add(sued.immer); raumFest.add(sued.fest);

  /* What the lacquer mirrors: this very room, with the lamp over the table. */
  const spiegelLampe = new THREE.Group(); { const m = new THREE.Mesh(new THREE.CircleGeometry(30, 32), basis({ color: new THREE.Color(15, 11.5, 7.8), side: THREE.DoubleSide })); m.position.set(-62, 124, 30); m.lookAt(0, 0, 0); spiegelLampe.add(m); }

  return { immer, fest, raum, raumFest, amTisch, spiegelLampe, kerzen, tischMat, deckeMat, pxH, takt(t, fl) { zeit.value = t; flamme.value = fl; sued.takt(t); for (const m of feuer) { const a = m.userData, k = 0.8 + 0.2 * Math.sin(t * 7.1 + a.ph) + 0.13 * Math.sin(t * 12.7 + a.ph * 2.3); m.scale.set(19 * (1.1 - 0.18 * k), a.h * k, 1); m.rotation.z = 0.09 * Math.sin(t * 4.3 + a.ph); } } };
}
