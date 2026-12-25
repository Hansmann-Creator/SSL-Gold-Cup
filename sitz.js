/* Wer sitzt gegenüber? Setzt die gewählte Figur an den Tisch, führt ihre Hand am Stein und lässt sie auf das Spiel antworten.
   Zwei Handys: gegenüber sitzt die Figur, die der andere gewählt hat. Ein Handy: die Figur dessen, der gerade wartet.
   Im Menü sitzt dort die eigene Wahl, damit man sie sieht. */
import { figur, lade, bereit, NAMEN } from './figuren.js';
const S = window.__szene, { THREE, scene, C } = S, KANTE = -64, SEITE = 4, GROSS = 0.92, KLEIN = 0.7, $ = (i) => document.getElementById(i);
const EMO = ['winkt', 'klatscht', 'staunt', 'verlegen', 'weint', 'jubelt'], DAUER = [2.4, 2.4, 2.4, 2.6, 3.2, 2.6];
const licht = new THREE.SpotLight(0xffe2c4, 1.5, 0, 0.42, 0.9, 0); licht.position.set(-34, 78, 40); licht.target.position.set(SEITE, 30, KANTE - 10); scene.add(licht, licht.target);

const cache = {}; let gruss = ''; let akt = null, wer = '', farbe = '', mass = GROSS, gegner = null, bis = 0;
const kennt = (w) => typeof w === 'string' && Object.hasOwn(NAMEN, w), wahl = () => (kennt(S.settings.fig) ? S.settings.fig : 'frida'), andere = (w) => (w === 'santa' ? 'rentier' : w === 'oskar' ? 'frida' : w === 'frida' ? 'oskar' : 'santa');
function setze(w, f) {
  if (w !== wer) {
    // Modellierte Figuren kommen erst bei Bedarf übers Netz; bis dahin bleibt sitzen, wer schon da ist
    if (!bereit(w)) { lade(w).then(() => S.dirty(), () => {}); return akt; }
    if (akt) scene.remove(akt.group);
    akt = cache[w] || (cache[w] = figur(THREE, w, f)); akt.group.position.set(SEITE, S.TABLE_Y, KANTE); akt.group.scale.setScalar(mass); scene.add(akt.group); akt.setMood('ruhig'); akt.setGreif(null); akt.setUmsehen(0, 0, 0); wer = w; farbe = ''; bis = 0; S.dirty(); if (gruss === w) { gruss = ''; zeige('winkt', 1.8); }
  }
  if (f !== farbe) { akt.setFarbe(f); farbe = f; }
  return akt;
}
function besetze() {
  const m = S.M(), s = S.seat(), f = S.farben(), menue = $('menu') && $('menu').classList.contains('open');
  if (menue && (!m || m.mode !== 'online')) setze(wahl(), f[0]);
  else if (!m) setze(andere(wahl()), f[1]);
  else if (m.mode === 'online') setze(gegner || andere(wahl()), f[1 - s]);
  else setze(s === 0 ? andere(wahl()) : wahl(), f[1 - s]);
}
/* Im Menü schon holen, was beim Blättern als Nächstes kommt */
function nachbarn() { const L = Object.keys(NAMEN), i = L.indexOf(wahl()); lade(L[i]).then(() => Promise.all([lade(L[(i + 1) % L.length]), lade(L[(i + L.length - 1) % L.length])])).catch(() => {}); }
function zeige(m, sek) { if (!akt) return; akt.setMood(m); bis = performance.now() + sek * 1000; }

/* So gross, dass das Gesicht unter den Knöpfen am oberen Rand bleibt; gemessen im normalen Sitz, neu bei jeder Bildschirmgrösse. */
const P3 = new THREE.Vector3(); let fuer = '';
function passe() {
  const c = S.cs, k = S.view.W + 'x' + S.view.H; if (k === fuer || Math.abs(c.fw - 0.5) > 0.02 || Math.abs(c.el - 0.3) > 0.02) return;
  fuer = k; for (mass = GROSS; mass > KLEIN; mass -= 0.02) { P3.set(SEITE, S.TABLE_Y + 66 * mass, KANTE - 8).project(S.cam); if ((1 - P3.y) / 2 * S.view.H > 50) break; }
  if (akt) { akt.group.scale.setScalar(mass); S.dirty(); }
}

/* ---------- die Hand am Stein ---------- */
const griff = { art: 'lauert', p: new THREE.Vector3(), hin: new THREE.Vector3() };
let stein = null, phi = 0, bewegt = 0, schuss = 0, holt = 0, ziel = null, fest = 0;
const HOLT = 0.42, LEGT = 0.85, FACH = [15, 1.6, 13];                    // Sekunden für Ausholen und Auflegen; hier liegen die eigenen Steine neben der Figur
/* Ein neuer Stein des Gegners fällt nicht vom Himmel: die Hand holt ihn vom Tisch und legt ihn auf die Linie. */
function legtAuf(d, m, fertig) {
  const sg = S.sg(), s = d.x * sg < 0 ? -1 : 1;
  d.anim = { t: 0, dur: LEGT, fx: SEITE + s * FACH[0], fy: S.TABLE_Y + FACH[1], fz: KANTE + FACH[2], tx: d.x * sg, ty: C.H_DISC / 2, tz: d.z * sg, arc: 7, done: fertig };
  m.position.set(d.anim.fx, d.anim.fy, d.anim.fz); m.rotation.set(0, 0, 0); return true;
}
/* Der andere hat geschossen: so lange (Sekunden) dauert es noch, bis die Hand hier ausgeholt hat. */
function holtAus(d, sh) {
  if (!akt || document.hidden) return 0;
  const v = Math.hypot(sh.vx, sh.vz) || 1, sg = S.sg(); ziel = [sh.vx * sg / v, sh.vz * sg / v]; holt = performance.now();
  const rest = d.anim ? d.anim.dur - d.anim.t : 0; holt += (rest + 0.25 * (griff.art === 'lauert' && !rest ? 0 : 1)) * 1000; return (holt - performance.now()) / 1000 + HOLT;
}
function hand(now) {
  const m = S.M(), G = S.G, d = G.aimDisc, dran = m && m.mode === 'online' && m.phase === 'play' && d && d.owner !== S.seat();
  if (S.replay()) { akt.setGreif(null); return; }
  if (dran) {
    const sg = S.sg(), r = Math.hypot(d.x, d.z) || 1;
    if (d !== stein) { stein = d; phi = d.phi; bewegt = now; }       // eben hingelegt: der Finger rückt ihn zurecht
    if (Math.abs(d.phi - phi) > 1e-4) { phi = d.phi; bewegt = now; }
    const zeit = performance.now(), a = d.anim;
    griff.p.set(d.x * sg, C.H_DISC / 2, d.z * sg); griff.hin.set(-d.x * sg / r, 0, -d.z * sg / r);
    if (a) { a.tx = d.x * sg; a.tz = d.z * sg; const k = Math.min(1, Math.max(0, a.t / a.dur)), e = k * k * (3 - 2 * k); griff.p.set(a.fx + (a.tx - a.fx) * e, a.fy + (a.ty - a.fy) * e + a.arc * Math.sin(Math.PI * k), a.fz + (a.tz - a.fz) * e); griff.art = 'traegt'; bewegt = now; }
    else if (holt && ziel) { griff.art = zeit >= holt ? 'spannt' : 'lauert'; griff.hin.set(ziel[0], 0, ziel[1]); }
    else griff.art = now - bewegt < 520 ? 'schiebt' : 'lauert';
    if (griff.art === 'lauert' || griff.art === 'spannt') { if (!fest) fest = now; if (now - fest > 500 && akt.mood === 'ruhig' && !bis) akt.setMood('zielt'); } else { fest = 0; if (akt.mood === 'zielt') akt.setMood('ruhig'); }
    akt.setGreif(griff); schuss = 0;
  } else if (stein) {
    if (!schuss) { schuss = now; holt = 0; ziel = null; fest = 0; const v = Math.hypot(stein.vx, stein.vz); if (G.phase !== 'moving' || v < 1) { stein = null; akt.setGreif(null); return; } const sg = S.sg(); griff.hin.set(stein.vx * sg / v, 0, stein.vz * sg / v); }
    griff.art = 'schnippt'; akt.setGreif({ ...griff });
    if (now - schuss > 520) { stein = null; schuss = 0; akt.setGreif(null); if (akt.mood === 'zielt') akt.setMood('ruhig'); }
  } else { akt.setGreif(null); holt = 0; ziel = null; if (akt.mood === 'zielt') akt.setMood('ruhig'); }
}

/* ---------- was gerade passiert ist: im Loch, verfehlt, gewonnen ---------- */
let gelocht = new Set(), welt = null, runde = '';
function antworte() {
  const w = S.world(), m = S.M(), ich = m ? S.seat() : 0;
  if (w !== welt) { welt = w; gelocht = new Set(w.discs.filter((d) => d.st === 1)); }
  for (const d of w.discs) if (d.st === 1 && !gelocht.has(d)) { gelocht.add(d); if (d.owner === ich) zeige('autsch', 2.2); else zeige('jubelt', 2.6); }
}

/* ---------- Auswahl im Menü ---------- */
function knoepfe() { const b = $('mFigur'); if (b) for (const q of b.querySelectorAll('[data-w]')) q.setAttribute('aria-pressed', String(q.dataset.w === wahl())); }
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('#mFigur [data-w]'); if (!b) return;
  S.settings.fig = kennt(b.dataset.w) ? b.dataset.w : 'frida'; S.saveSettings(); knoepfe(); gruss = wahl(); besetze(); nachbarn(); if (S.net.on) S.net.set({ fig: S.settings.fig });
});

/* ---------- Umschauen: jedes Handy sagt dem anderen, wo sein Kopf ist (Versatz vom normalen Sitz) und wohin er schaut ---------- */
let schau = null, schauT = 0, gesagt = '', gesagtT = 0;
const rund = (v) => Math.round(v * 2) / 2, eng = (v, a, b) => Math.min(b, Math.max(a, v));
function sageBlick(now) {
  const m = S.M(); if (!m || m.mode !== 'online' || now - gesagtT < 180) return;
  const p = S.kopf(), h = S.heimKopf(), b = [p[0] - h[0], p[1] - h[1], p[2] - h[2], p[3], p[4]].map(rund), k = b.join(); if (k === gesagt) return;
  gesagt = k; gesagtT = now; S.net.set({ bl: b });
}
function umsehen(now) {
  const m = S.M();
  if (!schau || !m || m.mode !== 'online') { akt.setUmsehen(0, 0, 0); return false; }
  akt.setUmsehen(eng(-schau[0] * 0.5, -17, 17), eng(schau[1] * 0.24, -2, 13), eng(-schau[2] * 0.4, -5, 15));      // gegenüber ist alles gespiegelt
  return now - schauT < 1600;
}

const blick = new THREE.Vector3(), t0 = performance.now();
function schritt(now) {
  besetze(); if (!akt) return; passe(); hand(now); antworte(); sageBlick(now); const sucht = umsehen(now);
  const G = S.G, sg = S.sg();
  let d = G.aimDisc; if (G.phase === 'moving') { let v = 4; for (const q of S.world().discs) if (q.st === 0) { const s = Math.hypot(q.vx, q.vz); if (s > v) { v = s; d = q; } } }
  if (d) blick.set(d.x * sg, 0, d.z * sg); else blick.set(0, 0, 0);
  if (sucht && !holt && G.phase !== 'moving') blick.set(-schau[3], 0, -schau[4]);
  else if (($('menu') && $('menu').classList.contains('open')) || (akt.mood !== 'ruhig' && akt.mood !== 'zielt') || (!stein && G.phase !== 'moving' && Math.floor(now / 2600) % 3 === 0)) blick.copy(S.cam.position);      // zwischendurch ein Blick zum Mitspieler
  if (bis && now > bis) { bis = 0; akt.setMood('ruhig'); }
  if (akt.update((now - t0) / 1000, blick)) S.dirty();
}
window.__sitz = {
  hoert(pr) {
    if (kennt(pr.fig)) gegner = pr.fig;
    const b = pr.bl; if (Array.isArray(b) && b.length === 5 && b.every(Number.isFinite)) { if (!schau || b.some((v, i) => v !== schau[i])) { if (schau) schauT = performance.now(); schau = b.slice(); } } else schau = null;
  },
  legtAuf, holtAus, ungueltig(s) { const m = S.M(); if (m && s !== (m.mode === 'online' ? S.seat() : -1)) zeige(m.mode === 'online' ? 'verlegen' : 'staunt', 2.4); },
  emo(i) { if (!akt || !EMO[i]) return false; zeige(EMO[i], DAUER[i]); return true; },
  schritt, aktuell: () => akt, zeige
};
knoepfe(); besetze();
if (!window.__CROK_TEST) requestAnimationFrame(function lauf(now) { schritt(now); requestAnimationFrame(lauf); });
