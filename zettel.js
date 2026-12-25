/* Der Zählzettel: ein Blatt Papier auf dem Tischtuch, auf dem mitgeschrieben wird. Es ist ein echtes Objekt der Szene,
   bekommt also Licht, Tiefenunschärfe und Blickwechsel wie alles andere.
   - Es liegt unten in der Ecke, die der Stein gerade nicht braucht. Schiebt man den Stein auf die andere Seite,
     rutscht das Blatt hinüber, damit der Finger beim Schnipsen freie Bahn hat.
   - Ist es beim Vorbeugen nicht im Bild, hängt oben links ein kleiner Zettel mit dem Stand.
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
const papier = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, color: 0xd9d2c6, roughness: 0.92, transparent: true })); papier.receiveShadow = true;
const schatten = (() => {
  const k = document.createElement('canvas'); k.width = k.height = 64; const c = k.getContext('2d'), d = c.createImageData(64, 64);
  for (let i = 0; i < 4096; i++) { const e = (v) => Math.min(1, Math.max(0, (31.5 - Math.abs((v) - 31.5)) / 7)), a = e(i % 64) * e(i >> 6); d.data[i * 4 + 3] = 150 * a * a * (3 - 2 * a); }
  c.putImageData(d, 0, 0);
  return new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(k), color: 0x1c0a02, transparent: true, depthWrite: false }));
})();
const stift = new THREE.Group();
{ const m = (c, r = 0.5) => new THREE.MeshStandardMaterial({ color: c, roughness: r }), teil = (geom, mat, x) => { const o = new THREE.Mesh(geom.rotateZ(-Math.PI / 2), mat); o.position.x = x; o.castShadow = true; stift.add(o); };
  teil(new THREE.CylinderGeometry(0.3, 0.3, 8, 6), m(0xa3231a, 0.35), 0);
  teil(new THREE.ConeGeometry(0.29, 0.95, 12), m(0xe3bb84, 0.8), 4.47);
  teil(new THREE.ConeGeometry(0.09, 0.3, 8), m(0x1d1a1a), 4.82);
  teil(new THREE.CylinderGeometry(0.31, 0.31, 0.6, 14), m(0xd9ab4a, 0.3), -4.2); }
const stiftSchatten = schatten.clone();
blatt.add(schatten, papier, stift, stiftSchatten); blatt.visible = false; scene.add(blatt);

/* Wo es liegt: ausgerechnet aus dem normalen Sitz, damit es auf jedem Bildschirm gleich groß in der Ecke liegt. */
const auge = new THREE.PerspectiveCamera(), strahl = new THREE.Raycaster(), ndc = new THREE.Vector2(), v = new THREE.Vector3();
const hoch = $('zBlatt'); hoch.append(cv);
const plaetze = [null, null]; let B = 0, H = 0, fuer = '', seite = 0, wo = 0, unten = 0;
function boden(x, y) { ndc.set(x / S.view.W * 2 - 1, 1 - y / S.view.H * 2); strahl.setFromCamera(ndc, auge); const o = strahl.ray.origin, d = strahl.ray.direction, t = (S.TABLE_Y - o.y) / d.y; return new THREE.Vector3(o.x + d.x * t, S.TABLE_Y, o.z + d.z * t); }
const ECKEN = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
function ecke(q, i, j) { const c = Math.cos(q.rot), s = Math.sin(q.rot), x = i * q.w / 2, z = j * q.d / 2; return v.set(q.p.x + x * c + z * s, S.TABLE_Y + 0.2, q.p.z - x * s + z * c); }
function messen() {
  const { W, H: Hs } = S.view, k = W + 'x' + Hs; if (k === fuer) return false;
  fuer = k; S.heim(auge);
  unten = parseFloat(css('--sb')) || 0;
  const quer = W > Hs; B = quer ? Math.min(196, W * 0.25) : Math.min(232, W * 0.58); H = B * 0.47;
  for (const s of [0, 1]) {
    /* Erst schätzen, dann nachrücken, bis die vier Ecken genau im vorgesehenen Feld des Bildschirms liegen. */
    const cx = s ? W - B / 2 - 14 : B / 2 + 14, cy = Hs - unten - H / 2 - 16, q = { p: boden(cx, cy), rot: 0, w: 0, d: 0 };
    let mx = cx, my = cy, l = B, h = H;
    for (let i = 0; i < 14; i++) {
      q.p = boden(mx, my); const a = boden(mx - l / 2, my), b = boden(mx + l / 2, my), o = boden(mx, my - h / 2), u = boden(mx, my + h / 2);
      q.rot = -Math.atan2(b.z - a.z, b.x - a.x) + (s ? -0.035 : 0.035);
      q.w = a.distanceTo(b); q.d = Math.abs((u.x - o.x) * Math.sin(q.rot) + (u.z - o.z) * Math.cos(q.rot));
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const [i2, j] of ECKEN) { ecke(q, i2, j).project(auge); const X = (v.x + 1) / 2 * W, Y = (1 - v.y) / 2 * Hs; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
      l *= Math.pow(B / (x1 - x0), 0.6); h *= Math.pow(H * 1.06 / (y1 - y0), 0.6); mx += (cx - (x0 + x1) / 2) * 0.7; my += (cy - (y0 + y1) / 2) * 0.7;
    }
    plaetze[s] = q;
  }
  hoch.style.width = B + 'px';
  cv.width = Math.round(B * Q); cv.height = Math.round(H * Q); tex.dispose();
  setzen(); return true;
}
function setzen() {
  const a = plaetze[0], b = plaetze[1], e = wo * wo * (3 - 2 * wo), m = (x, y) => x + (y - x) * e, w = m(a.w, b.w), d = m(a.d, b.d);
  blatt.position.lerpVectors(a.p, b.p, e); blatt.rotation.y = m(a.rot, b.rot) + Math.sin(e * Math.PI) * 0.12;
  papier.scale.set(w, 1, d); papier.position.y = 0.2;
  schatten.scale.set(w * 1.07, 1, d * 1.13); schatten.position.set(0.18, 0.13, 0.12);
  const q = w / 15; stift.scale.setScalar(q); stift.position.set(w * 0.1, 0.12 + 0.3 * q, -d / 2 - 0.75 * q); stift.rotation.y = 0.06;
  stiftSchatten.scale.set(9.6 * q, 1, 1.1 * q); stiftSchatten.position.set(w * 0.1 + 0.2, 0.14, -d / 2 - 0.6 * q); stiftSchatten.rotation.y = 0.06;
  S.dirty();
}

/* ---------- was draufsteht ---------- */
const rauschen = (() => { const k = document.createElement('canvas'); k.width = 512; k.height = 256; const c = k.getContext('2d'); for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(120,80,30,${Math.random() * 0.06})`; c.fillRect(Math.random() * 512, Math.random() * 256, 1.5, 1.5); } return k; })();
const T = (t, x, y, s, c, a = 'left') => { g.font = s + 'px ' + HAND; g.fillStyle = c; g.textAlign = a; g.textBaseline = 'middle'; g.fillText(t, x, y); return g.measureText(t).width; };
const passend = (t, s, breit) => { g.font = s + 'px ' + HAND; const w = g.measureText(t).width; return w > breit ? s * breit / w : s; };
function linie(x0, y0, x1, y1, w = 0.8, c = 'rgba(40,26,16,.8)') { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + 0.6, (y0 + y1) / 2 + 0.9, x1, y1); g.stroke(); }
function kringel(x, y, rx, ry) { g.strokeStyle = OCKER; g.lineWidth = 1.7; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = -2.2 + i / 40 * 6.75, r = 1 + 0.07 * Math.sin(a * 1.5 + 1) + i * 0.0016; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r); } g.stroke(); }
const stein = (x, y, r, c, rand) => { g.fillStyle = c; g.strokeStyle = rand; g.lineWidth = 0.9; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); g.stroke(); };
function leer() {
  g.setTransform(Q, 0, 0, Q, 0, 0); g.clearRect(0, 0, B, H); g.save(); g.beginPath(); g.roundRect(1, 1, B - 2, H - 2, 2); g.clip();
  g.fillStyle = '#ece0c4'; g.fillRect(0, 0, B, H); g.drawImage(rauschen, 0, 0, B, H); g.restore();
  const s = B / 226; g.scale(s, s); return [226, H / s];
}
function stand() {                              // die Runden als Spalten; die laufende zeigt, was wäre, wenn sie jetzt endete
  const M = S.M(); if (!M) return null;
  const play = M.phase === 'play', L = S.hist().live, alt = L && L.id === M.id && Array.isArray(L.rounds) ? L.rounds : [], brett = S.K.boardScore(S.world());
  const sp = []; for (let r = 0; r < S.ROUNDS; r++) sp.push(r === M.round - 1 ? (play || !M.res ? [0, 1].map((s) => brett[s] + 20 * M.tw[s]) : M.res.tot.slice()) : r < M.round - 1 ? (alt[r] ? alt[r].slice(0, 2) : '?') : null);
  return { play, sp, r: M.round - 1, won: M.won.slice(0, 4), pts: M.pts.slice(), left: M.left.slice(), tw: M.tw.slice(), turn: play ? M.turn : -1, namen: [0, 1].map(S.nameOf), weg: M.mode === 'online' && !S.net.opp, on: M.mode === 'online', ich: S.seat() };
}
function malePartie(z) {
  const [W, Hh] = leer(), x = [88, 121, 154, 187].map((q) => q + 8), kopf = 10, y = [36, 69], jetzt = z.sp[z.r];
  T('Runde', 9, kopf, 13, INK);
  for (let i = 0; i < 4; i++) T(String(i + 1), x[i], kopf, i === z.r ? 16 : 13, INK, 'center');
  linie(6, 19, W - 6, 18.5); linie(6, 52.5, W - 6, 52.8, 0.6); linie(76, 5, 76.5, Hh - 19, 0.6); linie(6, Hh - 18.5, W - 6, Hh - 18.8, 0.6);
  for (const s of [0, 1]) {
    const Y = y[s];
    if (z.turn === s) { g.strokeStyle = OCKER; g.lineWidth = 2; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(4.5, Y - 10); g.lineTo(9, Y - 5.5); g.lineTo(4.5, Y - 1); g.stroke(); }
    stein(17, Y - 5.5, 4.2, ton[s], ink[s]);
    T(z.namen[s], 24, Y - 5, passend(z.namen[s], 19, 49), ink[s]);
    for (let i = 0; i < 8; i++) { g.globalAlpha = i < z.left[s] ? 1 : 0.5; g.strokeStyle = ink[s]; g.fillStyle = ink[s]; g.lineWidth = 0.7; g.beginPath(); g.arc(13.5 + i * 7.6, Y + 8.5, 2.5, 0, 6.2832); if (i < z.left[s]) g.fill(); else g.stroke(); } g.globalAlpha = 1;
    for (let i = 0; i < 4; i++) {
      const c = z.sp[i]; if (!c) { T('–', x[i], Y, 13, 'rgba(40,26,16,.6)', 'center'); continue; }
      const t = c === '?' ? (z.won[i] === s ? '✓' : '·') : String(c[s]);
      if (i === z.r) { const vorn = c[s] > c[1 - s]; T(t, x[i], Y + 0.5, t.length > 2 ? 24 : 29, ink[s], 'center'); if (vorn) kringel(x[i], Y - 0.5, 17, 13.5); }
      else { g.globalAlpha = c !== '?' && c[s] < c[1 - s] ? 0.8 : 1; const w = T(t, x[i], Y, 19, ink[s], 'center'); if (c !== '?' && c[s] > c[1 - s]) linie(x[i] - w / 2 - 1, Y + 10, x[i] + w / 2 + 2, Y + 9.4, 1.4, ink[s]); g.globalAlpha = 1; }
    }
  }
  const d = jetzt[0] - jetzt[1], w = d > 0 ? 0 : 1, yf = Hh - 9;
  if (z.weg) T('Gegner nicht verbunden', 9, yf, 14.5, '#960d04');
  else T(d === 0 ? 'Gleichstand' : z.namen[w] + (z.on && w === z.ich ? ' führst' : ' führt') + ' mit ' + Math.abs(d), 9, yf, 14.5, d === 0 ? INK : ink[w]);
  if (z.tw[0] + z.tw[1]) { const l = 'Im Loch  '; const b = String(z.tw[1]), a = String(z.tw[0]); let X = W - 9; X -= T(b, X, yf, 15.5, ink[1], 'right'); X -= T(' : ', X, yf, 14.5, INK, 'right'); X -= T(a, X, yf, 15.5, ink[0], 'right'); T(l, X, yf, 13, INK, 'right'); }
}
function maleUeben(z) {
  const [W, Hh] = leer();
  T('Üben', 10, 13, 18, INK); linie(6, 24, W - 6, 23.5);
  [['20er', z[0]], ['Schüsse', z[1]], ['Serie', z[2]]].forEach(([n, q], i) => { const x = W * (0.18 + i * 0.32); T(String(q), x, 50, 34, i === 0 ? ink[0] : INK, 'center'); T(n, x, Hh - 24, 15, INK, 'center'); if (i) linie(W * (0.02 + i * 0.32), 31, W * (0.02 + i * 0.32) + 0.5, Hh - 14, 0.6); });
}

/* ---------- der kleine Zettel oben und die Werte an den Steinen ---------- */
const klein = $('zKlein'), marken = $('zMarken'), D = document;
function kleinText(z, u) {
  klein.textContent = ''; const el = (c, t) => { const n = D.createElement(c ? 'b' : 'span'); if (c) n.style.color = `var(--i${c - 1})`; n.textContent = t; klein.append(n); };
  if (z) { const j = z.sp[z.r]; el(0, 'Runde ' + (z.r + 1)); el(1, j[0]); el(0, ':'); el(2, j[1]); if (z.weg) el(0, 'Gegner nicht verbunden'); } else { el(0, '20er'); el(1, u[0]); el(0, 'von'); el(0, u[1]); }
}
function imBild() {
  const p = plaetze[wo > 0.5 ? 1 : 0];
  for (const [i, j] of ECKEN) { ecke(p, i * 0.92, j * 0.84).project(S.cam); if (Math.abs(v.x) > 1.02 || Math.abs(v.y) > 1.02 || v.z > 1) return false; }
  return true;
}
function markenBauen() {
  marken.textContent = ''; const L = [];
  for (const d of S.world().discs) { if (d.st !== S.K.BOARD || d === S.G.aimDisc) continue; const w = S.K.zoneValue(d); if (!w) continue; const e = D.createElement('b'); e.className = 'i' + d.owner; e.textContent = w; e.style.setProperty('--r', ((d.x * 7) % 9) + 'deg'); marken.append(e); L.push([e, d]); }
  return L;
}

/* ---------- einmal je Bild ---------- */
let n = 0, key = '', kKey = '', cKey = '', ende = false, liste = [], fontDa = false;
if (D.fonts && D.fonts.load) D.fonts.load('20px "Patrick Hand"', 'Rü0').then(() => { fontDa = true; key = ''; }, () => {});
function takt(dt) {
  if (n++ % 10 === 0) { const ck = css('--p0') + css('--p1'); if (ck !== cKey) { cKey = ck; farben(); key = kKey = ''; } }
  if (messen()) key = '';
  const M = S.M(), z = stand(), menu = $('menu').classList.contains('open') || $('lobby').classList.contains('open') || $('help').classList.contains('open') || $('hist').classList.contains('open');
  const rund = $('round').classList.contains('open') && !!z && !z.play, bar = $('app').classList.contains('bare'), da = !bar && !rund && (M ? true : !menu);
  if (rund !== ende) {                          // Rundenende: aufstehen und von oben schauen; danach wieder hinsetzen
    ende = rund;
    if (rund) { const q = S.view.W > S.view.H; Object.assign(S.cs, { sxT: 0, elT: 1.2, fwT: 0, fx: 0, fz: 0, pxT: q ? 17 : 0, pzT: q ? 0 : 20 }); liste = markenBauen(); }
    else { liste = []; marken.textContent = ''; S.resetView(); }
  }
  if (ende) for (const [e, d] of liste) { const p = S.toScreen(d.x, 1, d.z); e.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-50%) rotate(var(--r))`; }
  const flach = da && S.view.W > S.view.H;      // quer ist auf dem Tuch kein Platz: dort steckt dasselbe Blatt vorn am Bildschirm
  if (hoch.hidden === flach) hoch.hidden = !flach;
  if (blatt.visible !== (da && !flach)) { blatt.visible = da && !flach; S.dirty(); }
  /* Platz machen: das Blatt liegt auf der Seite, auf der der eigene Stein gerade nicht liegt. */
  const a = S.G.aimDisc, quer = S.view.W > S.view.H;
  if (quer) seite = 0; else if (a && S.G.phase === 'aim' && (!M || a.owner === S.seat())) { const x = S.toScreen(a.x, 0, a.z).x / S.view.W; if (seite === 0 && x < 0.42) seite = 1; else if (seite === 1 && x > 0.56) seite = 0; }
  if (wo !== seite) { const t = dt / 0.45; wo = seite > wo ? Math.min(1, wo + t) : Math.max(0, wo - t); setzen(); }
  const u = [S.G.tw, S.G.shots, S.G.streak], k = z ? JSON.stringify(z) : 'u' + u;
  if (da && k !== key) { key = k; if (z) malePartie(z); else maleUeben(u); tex.needsUpdate = true; }
  const zeig = da && !flach && !menu && !imBild(); if (klein.hidden === zeig) klein.hidden = !zeig;
  if (zeig && k !== kKey) { kKey = k; kleinText(z, u); }
}
window.__zettel = { takt, blatt, plaetze };
