/* Wer sitzt gegenüber? Setzt Frida oder Oskar an den Tisch, führt ihre Hand am Stein und lässt sie auf das Spiel antworten.
   Zwei Handys: gegenüber sitzt die Figur, die der andere gewählt hat. Ein Handy: die Figur dessen, der gerade wartet.
   Im Menü sitzt dort die eigene Wahl, damit man sie sieht. */
import { figur } from './figuren.js';
const S = window.__szene, { THREE, scene, C } = S, KANTE = -64, SEITE = 4, GROSS = 0.92, KLEIN = 0.7, $ = (i) => document.getElementById(i);
const EMO = ['winkt', 'klatscht', 'staunt', 'verlegen', 'weint', 'jubelt'], DAUER = [2.4, 2.4, 2.4, 2.6, 3.2, 2.6];
const licht = new THREE.SpotLight(0xffe2c4, 1.5, 0, 0.42, 0.9, 0); licht.position.set(-34, 78, 40); licht.target.position.set(SEITE, 30, KANTE - 10); scene.add(licht, licht.target);

const cache = {}; let akt = null, wer = '', farbe = '', mass = GROSS, gegner = null, bis = 0;
const wahl = () => (S.settings.fig === 'oskar' ? 'oskar' : 'frida'), andere = (w) => (w === 'oskar' ? 'frida' : 'oskar');
function setze(w, f) {
  if (w !== wer) {
    if (akt) scene.remove(akt.group);
    akt = cache[w] || (cache[w] = figur(THREE, w, f)); akt.group.position.set(SEITE, S.TABLE_Y, KANTE); akt.group.scale.setScalar(mass); scene.add(akt.group); akt.setMood('ruhig'); akt.setGreif(null); wer = w; farbe = ''; bis = 0; S.dirty();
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
function zeige(m, sek) { akt.setMood(m); bis = performance.now() + sek * 1000; }

/* So gross, dass das Gesicht unter den Knöpfen am oberen Rand bleibt; gemessen im normalen Sitz, neu bei jeder Bildschirmgrösse. */
const P3 = new THREE.Vector3(); let fuer = '';
function passe() {
  const c = S.cs, k = S.view.W + 'x' + S.view.H; if (k === fuer || Math.abs(c.fw - 0.5) > 0.02 || Math.abs(c.el - 0.3) > 0.02) return;
  fuer = k; for (mass = GROSS; mass > KLEIN; mass -= 0.02) { P3.set(SEITE, S.TABLE_Y + 66 * mass, KANTE - 8).project(S.cam); if ((1 - P3.y) / 2 * S.view.H > 50) break; }
  if (akt) { akt.group.scale.setScalar(mass); S.dirty(); }
}

/* ---------- die Hand am Stein ---------- */
const griff = { art: 'lauert', p: new THREE.Vector3(), hin: new THREE.Vector3() };
let stein = null, phi = 0, bewegt = 0, schuss = 0, ausruhen = 0;
function hand(now) {
  const m = S.M(), G = S.G, d = G.aimDisc, dran = m && m.mode === 'online' && m.phase === 'play' && d && d.owner !== S.seat();
  if (S.replay()) { akt.setGreif(null); return; }
  if (dran) {
    const sg = S.sg(), r = Math.hypot(d.x, d.z) || 1;
    if (d !== stein) { stein = d; phi = d.phi; bewegt = now; }       // eben hingelegt: der Finger rückt ihn zurecht
    if (Math.abs(d.phi - phi) > 1e-4) { phi = d.phi; bewegt = now; }
    griff.p.set(d.x * sg, C.H_DISC / 2, d.z * sg); griff.hin.set(-d.x * sg / r, 0, -d.z * sg / r); griff.art = now - bewegt < 650 ? 'schiebt' : 'lauert'; akt.setGreif(griff); schuss = 0;
  } else if (stein) {
    if (!schuss) { schuss = now; const v = Math.hypot(stein.vx, stein.vz); if (G.phase !== 'moving' || v < 1) { stein = null; akt.setGreif(null); return; } const sg = S.sg(); griff.hin.set(stein.vx * sg / v, 0, stein.vz * sg / v); }
    griff.art = 'schnippt'; akt.setGreif({ ...griff });
    if (now - schuss > 420) { stein = null; schuss = 0; akt.setGreif(null); }
  } else akt.setGreif(null);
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
  S.settings.fig = b.dataset.w === 'oskar' ? 'oskar' : 'frida'; S.saveSettings(); knoepfe(); besetze(); zeige('winkt', 1.8); if (S.net.on) S.net.set({ fig: S.settings.fig });
});

const blick = new THREE.Vector3(), t0 = performance.now();
function schritt(now) {
  besetze(); passe(); hand(now); antworte();
  const G = S.G, sg = S.sg();
  let d = G.aimDisc; if (G.phase === 'moving') { let v = 4; for (const q of S.world().discs) if (q.st === 0) { const s = Math.hypot(q.vx, q.vz); if (s > v) { v = s; d = q; } } }
  if (d) blick.set(d.x * sg, 0, d.z * sg); else blick.set(0, 0, 0);
  if (akt.mood !== 'ruhig' || (!stein && G.phase !== 'moving' && Math.floor(now / 2600) % 3 === 0)) blick.copy(S.cam.position);      // zwischendurch ein Blick zum Mitspieler
  if (bis && now > bis) { bis = 0; akt.setMood('ruhig'); }
  if (akt.update((now - t0) / 1000, blick)) S.dirty();
}
window.__sitz = {
  hoert(pr) { if (pr.fig === 'frida' || pr.fig === 'oskar') gegner = pr.fig; },
  emo(i) { if (!akt || !EMO[i]) return false; zeige(EMO[i], DAUER[i]); return true; },
  schritt, aktuell: () => akt, zeige
};
knoepfe(); besetze();
if (!window.__CROK_TEST) requestAnimationFrame(function lauf(now) { schritt(now); requestAnimationFrame(lauf); });
