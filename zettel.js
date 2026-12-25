/* Der Zählzettel: ein Blatt Papier, auf dem mitgeschrieben wird. Es ist ein echtes Objekt der Szene, bekommt also Licht
   und Perspektive wie alles andere.
   - Es liegt fest auf dem Tisch, vorn rechts neben dem Brett, und rührt sich nicht. Quer lehnt es auf einem kleinen Pult.
   - Ist es beim Vorbeugen oder Umschauen nicht im Blick, steht der Stand so lange als schmaler Streifen am Bildrand.
   - Am Rundenende blickt man von oben aufs Brett, und an jedem Stein klebt sein Wert.
   Braucht window.__szene aus game.js, das seinerseits einmal je Bild takt() ruft. */
const S = window.__szene, { THREE, scene } = S, $ = (i) => document.getElementById(i);
const HAND = '"Patrick Hand","Comic Sans MS",cursive', INK = '#170d08', OCKER = '#c26f00';

/* ---------- Tinte: die Steinfarbe, so weit abgedunkelt, dass sie auf Papier lesbar ist ---------- */
const farbe = new THREE.Color(), hsl = {};
function tinte(hex, l) { farbe.set(hex).getHSL(hsl); return '#' + farbe.setHSL(hsl.h, Math.min(1, hsl.s * (hsl.s < 0.2 ? 1 : 1.15)), l).getHexString(); }
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
let ton = ['#4c9bff', '#ff6455'], ink = ['#0b3590', '#960d04'];
function farben() {
  ton = [css('--p0') || ton[0], css('--p1') || ton[1]];
  const l = ton.map((h) => { farbe.set(h).getHSL(hsl); return hsl.s < 0.35 ? (hsl.l > 0.75 ? 0.36 : 0.16) : 0.27; });
  ton.forEach((h, i) => document.documentElement.style.setProperty('--i' + i, tinte(h, l[i])));
  ink = ton.map((h, i) => tinte(h, l[i] * 0.62));                                                // im Kerzenlicht wirkt alles heller als auf dem Bildschirm
}

/* ---------- das Blatt ---------- */
const cv = document.createElement('canvas'), g = cv.getContext('2d'), Q = 4;                    // Q: Zeichenpunkte je Bildschirmpunkt
const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
const blatt = new THREE.Group(), geo = new THREE.PlaneGeometry(1, 1, 16, 10).rotateX(-Math.PI / 2);
{ const p = geo.attributes.position;                                                            // die Ecken heben sich ein wenig
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) * 2, z = p.getZ(i) * 2, e = Math.max(0, Math.abs(x) * 0.55 + Math.abs(z) * 0.45 - 0.72); p.setY(i, e * e * (x > 0 ? 5 : 2)); }
  geo.computeVertexNormals(); }
const papier = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.3, color: 0x9c958a, roughness: 0.92, transparent: true })); papier.receiveShadow = true;
const schatten = (() => {
  const k = document.createElement('canvas'); k.width = k.height = 64; const c = k.getContext('2d'), d = c.createImageData(64, 64);
  for (let i = 0; i < 4096; i++) { const e = (v) => Math.min(1, Math.max(0, (31.5 - Math.abs((v) - 31.5)) / 7)), a = e(i % 64) * e(i >> 6); d.data[i * 4 + 3] = 150 * a * a * (3 - 2 * a); }
  c.putImageData(d, 0, 0);
  return new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(k), color: 0x1c0a02, transparent: true, depthWrite: false }));
})();
const stift = new THREE.Group();
{ const m = (c, r = 0.5) => new THREE.MeshStandardMaterial({ color: c, roughness: r }), teil = (geom, mat, x) => { const o = new THREE.Mesh(geom.rotateZ(-Math.PI / 2), mat); o.position.x = x; stift.add(o); };
  teil(new THREE.CylinderGeometry(0.3, 0.3, 8, 6), m(0xa3231a, 0.35), 0);
  teil(new THREE.ConeGeometry(0.29, 0.95, 12), m(0xe3bb84, 0.8), 4.47);
  teil(new THREE.ConeGeometry(0.09, 0.3, 8), m(0x1d1a1a), 4.82);
  teil(new THREE.CylinderGeometry(0.31, 0.31, 0.6, 14), m(0xd9ab4a, 0.3), -4.2); }
const stiftSchatten = schatten.clone();
const pult = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x6a2e14, roughness: 0.5 })); pult.castShadow = pult.receiveShadow = true;
scene.add(pult); pult.visible = false;
blatt.add(schatten, papier, stift, stiftSchatten); blatt.visible = false; scene.add(blatt);

/* Wo es liegt: Gesucht ist einmal je Bildschirmgröße das Rechteck auf dem Tisch, das vom normalen Sitz aus ein Feld in
   der rechten unteren Ecke füllt, ohne das Brett zu berühren. Danach bleibt es dort liegen. */
const auge = new THREE.PerspectiveCamera(), strahl = new THREE.Raycaster(), ndc = new THREE.Vector2(), v = new THREE.Vector3();
const ECKEN = [[-1, -1], [1, -1], [1, 1], [-1, 1]], OBEN = new THREE.Vector3(0, 1, 0);
const q = { p: new THREE.Vector3(), w: 0, d: 0 }, N = new THREE.Vector3(), X = new THREE.Vector3(), Z = new THREE.Vector3(), A = new THREE.Vector3(), lage = new THREE.Matrix4();
let B = 0, H = 0, fuer = '';
function treffer(x, y, p, n, ziel) { ndc.set(x / S.view.W * 2 - 1, 1 - y / S.view.H * 2); strahl.setFromCamera(ndc, auge); const { origin: o, direction: d } = strahl.ray; return ziel.copy(d).multiplyScalar(v.copy(p).sub(o).dot(n) / d.dot(n)).add(o); }
const ecke = (i, j) => v.copy(q.p).addScaledVector(X, i * q.w / 2).addScaledVector(Z, j * q.d / 2);
function messen() {
  const { W, H: Hs } = S.view, k = W + 'x' + Hs + ':' + S.view.shift.toFixed(1); if (k === fuer) return false;
  fuer = k; const quer = W > Hs; B = quer ? Math.min(196, W * 0.23) : Math.min(212, W * 0.52); H = B * 0.5;
  cv.width = Math.round(B * Q); cv.height = Math.round(H * Q); tex.dispose(); legen(W, Hs, quer); S.dirty(); return true;
}
function legen(W, Hs, quer) {
  S.heim(auge); const rechts = parseFloat(css('--sr')) || 0, unten = parseFloat(css('--sb')) || 0;
  for (let b = B; b > B * 0.6; b *= 0.96) {
    const hh = b * 0.5, cx = W - rechts - 12 - b / 2, cy = Hs - unten - 9 - hh / 2;
    let mx = cx, my = cy, hoch = 0.15; q.w = 15; q.d = 10; X.set(0, 0, 0);
    for (let i = 60; i--;) {
      treffer(cx, cy, A.set(0, S.TABLE_Y + hoch, 0), OBEN, q.p); A.copy(q.p);
      N.copy(OBEN); if (quer) N.lerp(v.copy(auge.position).sub(A).normalize(), 0.7).normalize();
      if (!X.lengthSq()) X.set(1, 0, 0).applyQuaternion(auge.quaternion);
      X.addScaledVector(N, -X.dot(N)).normalize(); Z.crossVectors(X, N); treffer(mx, my, A, N, q.p);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, tief = 1e9;
      for (const [i2, j] of ECKEN) { tief = Math.min(tief, ecke(i2, j).y); v.project(auge); const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * Hs; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      q.w *= Math.pow(b / (x1 - x0), 0.5); q.d *= Math.pow(hh * 1.05 / (y1 - y0), 0.5); mx += (cx - (x0 + x1) / 2) * 0.5; my += (cy - (y0 + y1) / 2) * 0.5;
      if (quer) hoch += (S.TABLE_Y + 0.9 - tief) * 0.5;                                          // auf dem Pult berührt die untere Kante fast den Tisch
      ecke(-1, 0).project(auge); const lx = v.x * W, ly = v.y * Hs; ecke(1, 0).project(auge);    // die Zeilen laufen im Bild fast waagrecht
      X.applyAxisAngle(N, (0.035 - Math.atan2(v.y * Hs - ly, v.x * W - lx)) * 0.5);
    }
    let nah = 1e9; for (let i = -1; i <= 1; i += 0.25) for (const j of [-1, 1]) { ecke(i, j); nah = Math.min(nah, Math.hypot(v.x, v.z)); }
    stift.visible = stiftSchatten.visible = nah > S.R_OUT + 3; if (nah > S.R_OUT + 0.8) break;
  }
  const { w, d } = q, f = w / 15;
  blatt.position.copy(q.p); blatt.quaternion.setFromRotationMatrix(lage.makeBasis(X, N, Z));
  papier.scale.set(w, w / 15, d); schatten.scale.set(w * 1.07, 1, d * 1.13); schatten.position.set(0.012 * w, -0.06, 0.03 * d);
  stift.scale.setScalar(f); stift.position.set(w * 0.12, 0.3 * f, -d / 2 - 0.7 * f); stift.rotation.y = 0.06;
  stiftSchatten.scale.set(9.6 * f, 1, 1.1 * f); stiftSchatten.position.set(w * 0.13, -0.04, -d / 2 - 0.55 * f); stiftSchatten.rotation.y = 0.06;
  pultBauen(quer, w, d, f);
}
/* Das Pult: ein Keil aus dunklem Holz, oben so groß wie Blatt und Stift, unten steht er auf dem Tisch. */
let pultDa = false;
function pultBauen(quer, w, d, f) {
  pultDa = quer; if (!quer) return;
  const o = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => new THREE.Vector3().copy(q.p).addScaledVector(N, -0.12).addScaledVector(X, i * (w / 2 + 0.5 * f)).addScaledVector(Z, j < 0 ? -d / 2 - 1.5 * f : d / 2 + 0.4 * f));
  const u = o.map((p) => new THREE.Vector3(p.x, S.TABLE_Y, p.z)), P = [];
  const vier = (a, b, c, e) => { for (const p of [a, c, b, a, e, c]) P.push(p.x, p.y, p.z); };
  vier(o[0], o[1], o[2], o[3]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; vier(o[j], o[i], u[i], u[j]); }
  pult.geometry.dispose(); pult.geometry = new THREE.BufferGeometry(); pult.geometry.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); pult.geometry.computeVertexNormals();
}
/* Ist der Zettel gerade lesbar im Bild? */
const streifen = $('zStand'), felder = streifen.children; let gelesen = '';
function imBlick() {
  const { W, H: Hs } = S.view; let x0 = 1e9, x1 = -1e9;
  for (const [i, j] of ECKEN) { ecke(i * 0.9, j * 0.9).project(S.cam); const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * Hs; if (v.z > 1 || x < -4 || x > W + 4 || y < 0 || y > Hs + 4) return false; x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
  return x1 - x0 > B * 0.55;
}
function streife(z, da) {
  const zeig = !!z && z.play && da && !imBlick(); if (streifen.hidden === zeig) streifen.hidden = !zeig;
  if (!zeig) return;
  const t = z.sp[z.r].join() + z.turn; if (t === gelesen) return; gelesen = t;
  [0, 1].forEach((s) => { felder[s].textContent = '● ' + z.sp[z.r][s]; felder[s].classList.toggle('dran', z.turn === s); });
}

/* ---------- das Titelbild: die gewählte Figur füllt die Bühne zwischen Logo und Namen ---------- */
const buehne = S.view.buehne = { m: 0, px: 4, py: S.TABLE_Y + 17, pz: -60, x: 0, y: 0, z: 1 };
let imMenue = null;
function titelbild(dt, an) {
  if (an !== imMenue) {
    const erst = imMenue === null; imMenue = an;
    if (an) Object.assign(S.cs, { sxT: 0, elT: 0.3, fwT: 0.42, fx: 0, fz: 0, pxT: 0, pzT: 0 }); else if (!erst && !$('round').classList.contains('open')) S.resetView();
    if (an && erst) { S.cs.sx = 0; S.cs.fw = 0.42; buehne.m = 1; }
  }
  const ziel = an ? 1 : 0; buehne.m = Math.abs(ziel - buehne.m) < 0.004 ? ziel : buehne.m + (ziel - buehne.m) * (1 - Math.exp(-dt * 6));
  if (!an) return;
  const r = $('mRaum').getBoundingClientRect(), { W, H: Hs } = S.view; if (!r.height) return;
  auge.copy(S.cam, false); auge.setViewOffset(W, Hs, 0, -S.view.shift, W, Hs); auge.updateMatrixWorld(true);
  const hoch = (y) => (1 - v.set(buehne.px, y, buehne.pz).project(auge).y) / 2 * Hs, h = hoch(buehne.py) - hoch(S.TABLE_Y + 74);
  buehne.z = Math.max(0.8, Math.min(r.height / h, r.width / (h * 0.86))); buehne.x = r.left + r.width / 2; buehne.y = r.bottom;
}
function blaettern(um) { const L = [...$('mFigur').querySelectorAll('[data-w]')].filter((b) => !b.hidden), i = L.findIndex((b) => b.getAttribute('aria-pressed') === 'true'); L[(i + um + L.length) % L.length].click(); }
$('mVor').addEventListener('click', () => blaettern(-1)); $('mNach').addEventListener('click', () => blaettern(1));
{ let x0 = null; const m = $('mBuehne');
  m.addEventListener('pointerdown', (e) => { x0 = e.clientX; }); addEventListener('pointercancel', () => { x0 = null; });
  addEventListener('pointerup', (e) => { if (x0 === null) return; const d = e.clientX - x0; x0 = null; if (Math.abs(d) > 36) blaettern(d < 0 ? 1 : -1); }); }

/* ---------- was draufsteht ---------- */
const rauschen = (() => { const k = document.createElement('canvas'); k.width = 512; k.height = 256; const c = k.getContext('2d'); for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(120,80,30,${Math.random() * 0.06})`; c.fillRect(Math.random() * 512, Math.random() * 256, 1.5, 1.5); } return k; })();
const T = (t, x, y, s, c, a = 'left') => { g.font = s + 'px ' + HAND; g.fillStyle = c; g.textAlign = a; g.textBaseline = 'middle'; g.fillText(t, x, y); return g.measureText(t).width; };
const passend = (t, s, breit) => { g.font = s + 'px ' + HAND; const w = g.measureText(t).width; return w > breit ? s * breit / w : s; };
function linie(x0, y0, x1, y1, w = 0.8, c = 'rgba(40,26,16,.8)') { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + 0.6, (y0 + y1) / 2 + 0.9, x1, y1); g.stroke(); }
function kringel(x, y, rx, ry) { g.strokeStyle = OCKER; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = -2.2 + i / 40 * 6.75, r = 1 + 0.07 * Math.sin(a * 1.5 + 1) + i * 0.0016; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r); } g.stroke(); }
const stein = (x, y, r, c, rand) => { g.fillStyle = c; g.strokeStyle = rand; g.lineWidth = 0.9; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); g.stroke(); };
const fett = (t, x, y, s, c, a = 'left', w = s * 0.045) => { g.font = s + 'px ' + HAND; g.fillStyle = g.strokeStyle = c; g.lineWidth = w; g.lineJoin = 'round'; g.textAlign = a; g.textBaseline = 'middle'; g.strokeText(t, x, y); g.fillText(t, x, y); return g.measureText(t).width; };
function leer() {
  g.setTransform(Q, 0, 0, Q, 0, 0); g.clearRect(0, 0, B, H); g.save(); g.beginPath(); g.roundRect(1, 1, B - 2, H - 2, 2); g.clip();
  g.fillStyle = '#fff6e2'; g.fillRect(0, 0, B, H); g.drawImage(rauschen, 0, 0, B, H); g.restore();
  const s = B / 240; g.scale(s, s); return [240, H / s];
}
function stand() {                              // die Runden als Spalten; die laufende zeigt, was wäre, wenn sie jetzt endete
  const M = S.M(); if (!M) return null;
  const play = M.phase === 'play', L = S.hist().live, alt = L && L.id === M.id && Array.isArray(L.rounds) ? L.rounds : [], brett = S.K.boardScore(S.world());
  const sp = []; for (let r = 0; r < S.ROUNDS; r++) sp.push(r === M.round - 1 ? (play || !M.res ? [0, 1].map((s) => brett[s] + 20 * M.tw[s]) : M.res.tot.slice()) : r < M.round - 1 ? (alt[r] ? alt[r].slice(0, 2) : '?') : null);
  return { play, sp, r: M.round - 1, won: M.won.slice(0, 4), pts: M.pts.slice(), left: M.left.slice(), tw: M.tw.slice(), turn: play ? M.turn : -1, namen: [0, 1].map(S.nameOf), weg: M.mode === 'online' && !S.net.opp, on: M.mode === 'online', ich: S.seat() };
}
function marker(x0, x1, y, h) {                 // Textmarker: wer dran ist
  g.fillStyle = 'rgba(255,196,40,.62)'; g.beginPath(); g.moveTo(x0, y - h / 2 + 2); g.lineTo(x1 - 3, y - h / 2 - 1); g.lineTo(x1 + 1, y - h * 0.1); g.lineTo(x1 - 2, y + h / 2); g.lineTo(x0 + 2, y + h / 2 - 2); g.lineTo(x0 - 2, y + h * 0.1); g.closePath(); g.fill();
}
function striche(x, y, n, c) {                  // gewonnene Runden als Strichliste, eine geteilte als halber Strich
  g.strokeStyle = c; g.lineWidth = 2.3; g.lineCap = 'round';
  for (let i = 0; i < Math.ceil(n); i++) { const h = n - i < 1 ? 5 : 9; g.beginPath(); g.moveTo(x + i * 6.5 + 1.4, y - h + (h < 9 ? 4 : 0)); g.lineTo(x + i * 6.5, y + 8); g.stroke(); }
}
function malePartie(z) {
  const [W, Hh] = leer(), y = [47, 92], j = z.sp[z.r];
  if (z.weg) fett('Gegner nicht verbunden', 10, 14, 17, '#960d04');
  else { fett('Runde ' + (z.r + 1) + ' von ' + S.ROUNDS, 10, 14, 17, INK, 'left', 0.4); T('Punkte', W - 12, 14, 15, INK, 'right'); }
  linie(6, 25, W - 6, 24.5, 1.2); linie(6, 69.5, W - 6, 70, 0.9);
  for (const s of [0, 1]) {
    const Y = y[s];
    if (z.turn === s) marker(8, 164, Y - 7, 25);
    stein(20, Y - 7, 7, ton[s], ink[s]);
    const br = Math.min(82, fett(z.namen[s], 33, Y - 6.5, passend(z.namen[s], 26, 82), ink[s]));
    striche(33 + br + 11, Y - 7, z.pts[s] / 2, ink[s]);
    for (let i = 0; i < 8; i++) { g.strokeStyle = g.fillStyle = ink[s]; g.lineWidth = 0.9; g.globalAlpha = i < z.left[s] ? 1 : 0.45; g.beginPath(); g.arc(17 + i * 10.4, Y + 14, i < z.left[s] ? 3.7 : 3, 0, 6.2832); if (i < z.left[s]) g.fill(); else g.stroke(); } g.globalAlpha = 1;
    if (z.tw[s]) T(z.tw[s] + '× Loch', 105, Y + 14, 14.5, ink[s]);
    const n = String(j[s]); fett(n, 201, Y + 1.5, n.length > 2 ? 37 : 46, ink[s], 'center', 1.7);
    if (j[s] > j[1 - s]) { g.save(); kringel(201, Y, n.length > 2 ? 32 : 29, 20.5); g.restore(); }
  }
}
function maleUeben(z) {
  const [W, Hh] = leer();
  fett('Üben', 10, 14, 17, INK, 'left', 0.4); linie(6, 25, W - 6, 24.5, 1.2);
  [['im Loch', z[0]], ['Schüsse', z[1]], ['Serie', z[2]]].forEach(([n, u], i) => { const x = W * (0.175 + i * 0.325); fett(String(u), x, 57, 46, i ? INK : ink[0], 'center', 1.7); T(n, x, Hh - 20, 18, INK, 'center'); if (i) linie(W * (0.012 + i * 0.325), 33, W * (0.012 + i * 0.325) + 0.5, Hh - 10, 0.8); });
}

/* ---------- die Werte an den Steinen ---------- */
const marken = $('zMarken'), D = document;
function markenBauen() {
  marken.textContent = ''; const L = [];
  for (const d of S.world().discs) { if (d.st !== S.K.BOARD || d === S.G.aimDisc) continue; const w = S.K.zoneValue(d); if (!w) continue; const e = D.createElement('b'); e.className = 'i' + d.owner; e.textContent = w; e.style.setProperty('--r', ((d.x * 7) % 9) + 'deg'); marken.append(e); L.push([e, d]); }
  return L;
}

/* ---------- Startmenü: der Name der Wahl steht unter der Figur ---------- */
for (const [reihe, name] of [['mFigur', 'nFigur'], ['mSets', 'nSteine']]) {
  const zeig = () => { const b = $(reihe).querySelector('[aria-pressed=true]'), t = b ? b.textContent.trim() || b.title || b.getAttribute('aria-label') || '' : ''; if ($(name).textContent !== t) $(name).textContent = t; };
  new MutationObserver(zeig).observe($(reihe), { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed'] }); zeig();
}

/* ---------- einmal je Bild ---------- */
let n = 0, key = '', cKey = '', ende = '', liste = [], fontDa = false;
if (D.fonts && D.fonts.load) D.fonts.load('20px "Patrick Hand"', 'Rü0').then(() => { fontDa = true; key = ''; }, () => {});
function takt(dt) {
  if (n++ % 10 === 0) { const ck = css('--p0') + css('--p1'); if (ck !== cKey) { cKey = ck; farben(); key = ''; } }
  if (messen()) key = '';
  const M = S.M(), z = stand(), menu = $('menu').classList.contains('open') || $('lobby').classList.contains('open') || $('help').classList.contains('open') || $('hist').classList.contains('open');
  const rund = $('round').classList.contains('open') && !!z && !z.play, bar = $('app').classList.contains('bare'), da = !bar && !rund && (M ? true : !menu);
  const rk = rund ? fuer : '';                   // auch neu, wenn das Handy dabei gedreht wird
  if (rk !== ende) {                          // Rundenende: aufstehen und von oben schauen; danach wieder hinsetzen
    ende = rk;
    if (rund) { Object.assign(S.cs, { sxT: 0, elT: 1.2, fwT: S.view.W > S.view.H ? 0.36 : 0, fx: 0, fz: 0, pxT: 0, pzT: S.view.W > S.view.H ? 0 : 20 }); liste = markenBauen(); }
    else { liste = []; marken.textContent = ''; S.resetView(); }
  }
  /* Quer liegt das Rundenblatt rechts: Brett und Figur rücken so lange nach links. */
  { const ziel = S.view.W > S.view.H && S.view.H < 600 && rund ? S.view.W * 0.23 : 0, v0 = S.view.seit || 0; S.view.seit = Math.abs(ziel - v0) < 0.5 ? ziel : v0 + (ziel - v0) * (1 - Math.exp(-dt * 9)); }
  titelbild(dt, $('menu').classList.contains('open'));
  if (ende) for (const [e, d] of liste) { const p = S.toScreen(d.x, 1, d.z); e.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-50%) rotate(var(--r))`; }
  if (blatt.visible !== da) { blatt.visible = da; S.dirty(); } if (pult.visible !== (da && pultDa)) pult.visible = da && pultDa;
  streife(z, da);
  const u = [S.G.tw, S.G.shots, S.G.streak], k = z ? JSON.stringify(z) : 'u' + u;
  if (da && k !== key) { key = k; if (z) malePartie(z); else maleUeben(u); tex.needsUpdate = true; }
}
window.__zettel = { takt, blatt, papier, q, buehne };
