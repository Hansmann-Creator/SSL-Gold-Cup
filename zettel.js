/* Der Zählzettel: ein Blatt Papier, auf dem mitgeschrieben wird. Es ist ein echtes Objekt der Szene, bekommt also Licht
   und Perspektive wie alles andere.
   - Es liegt vorn in der Ecke, die der Stein gerade nicht braucht. Schiebt man den Stein auf die andere Seite, rutscht
     das Blatt hinüber, damit der Finger beim Schnipsen freie Bahn hat.
   - Es kommt mit, wenn man sich umsieht: Als zöge man es am Tisch mit sich, folgt es dem Blick mit etwas Trägheit und
     liegt danach wieder gleich groß und gleich lesbar in seiner Ecke.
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
/* Das Blatt liegt obenauf, auch wenn gerade Plätzchen oder die Zarge darunter sind: immer zuletzt gezeichnet, Tiefe trotzdem geschrieben. */
const obenauf = (o, n) => { o.material.depthFunc = THREE.AlwaysDepth; o.material.transparent = true; o.renderOrder = n; return o; };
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
obenauf(schatten, 50); obenauf(stiftSchatten, 51); obenauf(papier, 52); stift.children.forEach((o, i) => obenauf(o, 53 + i));
blatt.add(schatten, papier, stift, stiftSchatten); blatt.visible = false; scene.add(blatt);

/* Wo es liegt: Gesucht ist das Rechteck auf dem Tisch, das im Bild ein festes Feld in der Ecke füllt. Beim
   Umsehen hinkt es dem Feld ein wenig nach und dreht sich dabei leicht, wie Papier, das man über Stoff zieht. */
const auge = new THREE.PerspectiveCamera(), strahl = new THREE.Raycaster(), ndc = new THREE.Vector2(), v = new THREE.Vector3();
const ECKEN = [[-1, -1], [1, -1], [1, 1], [-1, 1]], glatt = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const q = { p: new THREE.Vector3(), w: 0, d: 0, mx: 0, my: 0, ox: 0, oy: 0, l: 0 }, zug = new THREE.Vector2(), N = new THREE.Vector3(), X = new THREE.Vector3(), Z = new THREE.Vector3(), A = new THREE.Vector3(), lage = new THREE.Matrix4();
let B = 0, H = 0, fuer = '', seite = 0, wo = 0, unten = 0, links = 0, rechts = 0, gross = 1, dreh = 0;
function treffer(x, y, p, n, ziel) { ndc.set(x / S.view.W * 2 - 1, 1 - y / S.view.H * 2); strahl.setFromCamera(ndc, auge); const { origin: o, direction: d } = strahl.ray, c = d.dot(n); return ziel.copy(d).multiplyScalar(c < -0.02 ? Math.min(400, v.copy(p).sub(o).dot(n) / c) : 200).add(o); }
const ecke = (i, j) => v.copy(q.p).addScaledVector(X, i * q.w / 2).addScaledVector(Z, j * q.d / 2);
function messen() {
  const { W, H: Hs } = S.view, k = W + 'x' + Hs; if (k === fuer) return false;
  fuer = k; unten = parseFloat(css('--sb')) || 0; links = parseFloat(css('--sl')) || 0; rechts = parseFloat(css('--sr')) || 0;
  B = W > Hs ? Math.min(250, W * 0.29) : Math.min(286, W * 0.68); H = B * 0.5;
  cv.width = Math.round(B * Q); cv.height = Math.round(H * Q); tex.dispose(); q.l = 0; return true;
}
const OBEN = new THREE.Vector3(0, 1, 0), P0 = new THREE.Vector3();
function legen(dt, sofort) {
  const { W, H: Hs } = S.view, cam = S.cam;
  auge.copy(cam, false); auge.updateMatrixWorld(true);
  /* Vorgebeugt wird das Blatt etwas kleiner: dann zählt das Brett. */
  const g1 = 1 - 0.24 * glatt(0.6, 1, S.cs.fw) * (1 - glatt(0.35, 0.9, S.cs.el)), b = B * g1, hh = H * g1, e = wo * wo * (3 - 2 * wo);
  let cx = (links + 14 + b / 2) * (1 - e) + (W - rechts - 14 - b / 2) * e, cy = Hs - unten - hh / 2 - 14; gross = g1;
  /* Trägheit: Wo läge das Blatt jetzt im Bild, wenn es liegen geblieben wäre? Von dort zieht es weich in seine Ecke, höchstens eine Fingerbreite zurück. */
  if (sofort || !q.l) zug.set(0, 0);
  else { v.copy(q.p).project(auge); const k = Math.exp(-dt * 8); zug.set(((v.x + 1) / 2 * W - cx - q.ox) * k, ((1 - v.y) / 2 * Hs - cy - q.oy) * k); const m = zug.length(), g = 24 * Math.tanh(m / 24); if (m > 0.01) zug.multiplyScalar(g / m); else zug.set(0, 0); }
  cx += zug.x; cy += zug.y; dreh = zug.x * 0.005;
  /* Hochkant liegt das Blatt flach auf dem Tuch. Quer ist der Blick so weit, dass es in der Ecke schief gezogen wirkte:
     dort lehnt es sich dem Spieler entgegen. Die Zeilen laufen immer waagrecht im Bild, bis auf einen Hauch. */
  const tuch = P0.set(0, S.TABLE_Y + 0.2, 0); treffer(cx, cy, tuch, OBEN, A);
  N.copy(OBEN); if (W > Hs) N.lerp(v.copy(auge.position).sub(A).normalize(), 0.72).normalize();
  X.set(1, 0, 0).applyQuaternion(auge.quaternion); X.addScaledVector(N, -X.dot(N)).normalize();
  X.applyAxisAngle(N, 0.04 * (1 - 2 * e) + Math.sin(e * Math.PI) * 0.14 + dreh); Z.crossVectors(X, N);
  const neu = !q.l; if (neu) { q.mx = cx; q.my = cy; q.l = 1; q.w = 15; q.d = 10; }
  for (let i = neu || sofort ? 24 : 8; i--;) {
    treffer(q.mx, q.my, A, N, q.p);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [i2, j] of ECKEN) { ecke(i2, j).project(auge); const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * Hs; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const kw = Math.pow(b / (x1 - x0), 0.6), kd = Math.pow(hh * 1.05 / (y1 - y0), 0.6);
    q.w = Math.min(120, Math.max(1, q.w * kw)); q.d = Math.min(120, Math.max(0.5, q.d * kd)); q.mx += (cx - (x0 + x1) / 2) * 0.7; q.my += (cy - (y0 + y1) / 2) * 0.7;
  }
  v.copy(q.p).project(auge); q.ox = (v.x + 1) / 2 * W - cx; q.oy = (1 - v.y) / 2 * Hs - cy;      // die Blattmitte liegt perspektivisch etwas neben der Feldmitte
  const { w, d } = q, f = w / 15;
  blatt.position.copy(q.p); blatt.quaternion.setFromRotationMatrix(lage.makeBasis(X, N, Z));
  papier.scale.set(w, w / 15, d); schatten.scale.set(w * 1.07, 1, d * 1.13); schatten.position.set(0.012 * w, -0.06, 0.03 * d);
  stift.scale.setScalar(f); stift.position.set(w * 0.12, 0.3 * f, -d / 2 - 0.7 * f); stift.rotation.y = 0.06;
  stiftSchatten.scale.set(9.6 * f, 1, 1.1 * f); stiftSchatten.position.set(w * 0.13, -0.04, -d / 2 - 0.55 * f); stiftSchatten.rotation.y = 0.06;
}
/* Liegt der eigene Stein trotzdem darunter, wird das Blatt durchsichtig. */
let sicht = 1;
function durchsicht(dt, a) {
  let z = 1;
  if (a) { const p = S.toScreen(a.x, 0, a.z), b = B * gross, h = H * gross, e = wo > 0.5, x0 = e ? S.view.W - rechts - 14 - b : links + 14; if (p.x > x0 - 14 && p.x < x0 + b + 14 && p.y > S.view.H - unten - 26 - h) z = 0.3; }
  sicht += (z - sicht) * Math.min(1, dt * 9); if (Math.abs(sicht - z) < 0.01) sicht = z;
  papier.material.opacity = sicht; schatten.material.opacity = sicht; stift.visible = stiftSchatten.visible = sicht > 0.6;
}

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

/* ---------- Startmenü: der Name der Wahl steht über der Reihe ---------- */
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
  /* Quer liegen Menü und Rundenblatt rechts: Brett und Figur rücken so lange nach links. */
  { const ziel = S.view.W > S.view.H && S.view.H < 600 && (rund || $('menu').classList.contains('open')) ? S.view.W * 0.23 : 0, v0 = S.view.seit || 0; S.view.seit = Math.abs(ziel - v0) < 0.5 ? ziel : v0 + (ziel - v0) * (1 - Math.exp(-dt * 9)); }
  if (ende) for (const [e, d] of liste) { const p = S.toScreen(d.x, 1, d.z); e.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-50%) rotate(var(--r))`; }
  const neuDa = da && !blatt.visible; if (blatt.visible !== da) blatt.visible = da;
  /* Platz machen: das Blatt liegt auf der Seite, auf der der eigene Stein gerade nicht liegt. */
  const a = S.G.aimDisc; if (a && S.G.phase === 'aim' && (!M || a.owner === S.seat())) { const x = S.toScreen(a.x, 0, a.z).x / S.view.W; if (seite === 0 && x < 0.42) seite = 1; else if (seite === 1 && x > 0.56) seite = 0; }
  if (wo !== seite) { const t = dt / 0.45; wo = seite > wo ? Math.min(1, wo + t) : Math.max(0, wo - t); }
  if (da) { legen(dt, neuDa || !q.l); durchsicht(dt, a && S.G.phase === 'aim' && (!M || a.owner === S.seat()) ? a : null); }
  const u = [S.G.tw, S.G.shots, S.G.streak], k = z ? JSON.stringify(z) : 'u' + u;
  if (da && k !== key) { key = k; if (z) malePartie(z); else maleUeben(u); tex.needsUpdate = true; }
}
window.__zettel = { takt, blatt, q };
