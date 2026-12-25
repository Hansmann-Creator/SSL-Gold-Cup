/* Bewegung aller Figuren: Haltungen der Hände, Posen zu jeder Stimmung, der Zug am Stein, Umschauen, Blick und Blinzeln.
   Eine Figur liefert ihre Teile (figuren.js, sammelfigur.js), belebe() bewegt sie. */
export const MOODS = ['ruhig', 'zielt', 'jubelt', 'autsch', 'staunt', 'weint'];      // Gesichter
export const GES = { winkt: 'jubelt', klatscht: 'jubelt', verlegen: 'jubelt' };       // Stimmungen, die sich ein Gesicht leihen
/* Eine Haltung je Hand: für kleinen Finger, Ringfinger, Mittelfinger, Zeigefinger [Spreizung, Grund-, Mittel-, Endgelenk], dann Daumen [seitlich, tief, beugen, beugen] */
export const HALTUNG = {
  ruhe:    [[-0.1, 0.2, 0.42, 0.3], [-0.03, 0.14, 0.4, 0.28], [0.03, 0.12, 0.4, 0.28], [0.1, 0.14, 0.36, 0.25], [0.75, 0.15, -0.2, -0.1]],
  offen:   [[-0.3, 0, 0.06, 0.05], [-0.1, -0.03, 0.05, 0.05], [0.08, -0.03, 0.05, 0.05], [0.26, 0, 0.05, 0.05], [0.95, 0, -0.1, -0.05]],
  flach:   [[-0.06, 0, 0.08, 0.05], [-0.02, 0, 0.06, 0.05], [0.02, 0, 0.06, 0.05], [0.06, 0, 0.08, 0.05], [0.45, 0.1, -0.1, 0]],
  faust:   [[0, 1.35, 1.6, 0.9], [0, 1.35, 1.6, 0.9], [0, 1.35, 1.6, 0.9], [0, 1.3, 1.6, 0.9], [0.45, 0.8, -0.5, -0.5]],
  zeigt:   [[-0.04, 0.85, 1.35, 0.8], [0, 0.8, 1.35, 0.8], [0.02, 0.7, 1.3, 0.8], [-0.12, 0.5, 0.22, 0.12], [0.55, 0.5, -0.35, -0.3]],
  lauert:  [[-0.12, 0.75, 1.25, 0.8], [-0.05, 0.7, 1.2, 0.8], [0, 0.62, 1.2, 0.8], [-0.12, 0.2, 1.75, 0.95], [0.34, 0.62, -0.5, -0.45]],
  spannt:  [[-0.12, 0.8, 1.3, 0.85], [-0.05, 0.75, 1.25, 0.85], [0, 0.7, 1.25, 0.85], [-0.12, 0.12, 1.95, 1.1], [0.26, 0.7, -0.62, -0.6]],
  greift:  [[-0.05, 0.7, 1.2, 0.75], [0, 0.62, 1.1, 0.7], [0.02, 0.45, 0.75, 0.45], [-0.12, 0.42, 0.5, 0.35], [0.3, 0.95, -0.35, -0.25]],
  schnippt:[[-0.14, 0.75, 1.2, 0.8], [-0.06, 0.68, 1.15, 0.75], [0, 0.55, 1.05, 0.7], [-0.12, -0.02, 0.04, 0.02], [0.6, 0.55, -0.3, -0.2]]
};
/* Fingergelenke einer Hand. s: +1 Daumen bei +x; FING: je Finger [x, Dicke, Länge]; HK: Grösse der Hand */
export function gelenke(THREE, finger, s, FING, GLIED, HK) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), UPY = V(0, 1, 0);
  const w = HALTUNG.ruhe.map((q) => q.slice());
  function form(ziel, k) {
    ziel.forEach((q, i) => q.forEach((a, j) => { w[i][j] += (a - w[i][j]) * k; }));
    for (let i = 0; i < 4; i++) { finger[i][0].rotation.set(w[i][1], s * w[i][0], 0, 'YXZ'); finger[i][1].rotation.x = w[i][2]; finger[i][2].rotation.x = w[i][3]; }
    finger[4][0].rotation.set(w[4][1], s * w[4][0], 0, 'YXZ'); finger[4][1].rotation.y = s * w[4][2]; finger[4][2].rotation.y = s * w[4][3];
  }
  form(HALTUNG.ruhe, 1);
  // Ort eines Punkts am Zeigefinger im Raum der Hand, für eine Haltung ausgerechnet
  function spitze(h, glieder = 3) { const q = h[3], [x, , l] = FING[3], o = V(s * x, 0.1, 5.7); let a = 0; const d = V(0, 0, 0); for (let i = 0; i < glieder; i++) { a += q[i + 1]; d.set(0, -Math.sin(a), Math.cos(a)).applyAxisAngle(UPY, s * q[0]); o.addScaledVector(d, GLIED[i] * l); } return o.multiplyScalar(HK); }
  return { form, spitze };
}

export function belebe(THREE, o) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), UPY = V(0, 1, 0), { group, rumpf, kopf, arme, augen, ohren, schwanz, stimm, tropfen, HK, L1, L2, gesicht, flaeche } = o;
  const SCH = V(0, 0, 0), HG = V(0, 0, 0), DI = V(0, 0, 0), PO = V(0, 0, 0);
  function stelleArm(a) {
    SCH.set(a.s * o.schulter, 21.6, -12).applyEuler(rumpf.rotation).add(rumpf.position);
    a.hand.m.position.copy(a.p); a.hand.m.quaternion.copy(a.q);
    HG.set(0, 0, -4.4 * HK).applyQuaternion(a.q).add(a.p);           // hier steckt die Hand im Ärmel
    DI.copy(HG).sub(SCH); let d = DI.length(); const k = Math.max(1, d / ((L1 + L2) * 0.985)), l1 = L1 * k, l2 = L2 * k; DI.divideScalar(d); d = Math.max(d, Math.abs(l1 - l2) + 0.5);
    const e = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - e * e));
    PO.copy(a.pol).addScaledVector(DI, -a.pol.dot(DI)).normalize(); a.E.copy(SCH).addScaledVector(DI, e).addScaledVector(PO, h);
    if (a.stoff) { a.stoff(SCH, a.E, HG, PO); return; }              // ein durchgehender Ärmel
    a.ober.position.copy(SCH); a.ober.quaternion.setFromUnitVectors(UPY, DI.copy(a.E).sub(SCH).normalize()); a.ober.scale.y = a.E.distanceTo(SCH) / L1;
    a.unter.position.copy(a.E); a.unter.quaternion.setFromUnitVectors(UPY, DI.copy(HG).sub(a.E).normalize()); a.unter.scale.y = a.E.distanceTo(HG) / L2;
  }
  // Blickrichtung der Finger, dazu Richtung des Handrückens -> Drehung der Hand
  const MX = new THREE.Matrix4(), X3 = V(0, 0, 0), Y3 = V(0, 0, 0), Z3 = V(0, 0, 0);
  const dreh = (q, fx, fy, fz, ux, uy, uz) => { Z3.set(fx, fy, fz).normalize(); Y3.set(ux, uy, uz); X3.crossVectors(Y3, Z3).normalize(); Y3.crossVectors(Z3, X3); return q.setFromRotationMatrix(MX.makeBasis(X3, Y3, Z3)); };

  /* Wo Hände und Körper in jeder Stimmung sind: s = Seite, t = Zeit seit Beginn */
  const ZP = V(0, 0, 0), ZQ = new THREE.Quaternion(), ZPOL = V(0, 0, 0);
  const auf = (s) => { ZP.set(s * 11.5, 2.2, 13.5); dreh(ZQ, -s * 0.5, -0.06, 0.86, 0, 1, 0); ZPOL.set(s, -0.35, -0.2); return HALTUNG.ruhe; };
  const POSE = {
    ruhig: auf, zielt: auf,
    jubelt: (s, t) => { ZP.set(s * 27, 41 + Math.sin(t * 13) * 1.6, 1); dreh(ZQ, s * 0.12, 1, 0.05, 0, 0.05, -1); ZPOL.set(s, -0.8, 0); return HALTUNG.offen; },
    autsch: (s, t) => { if (s < 0) return auf(s); ZP.set(16.5, 37, 1.5); dreh(ZQ, -0.25, 1, 0.05, 0.75, 0.1, -0.6); ZPOL.set(1, -0.7, 0.3); return HALTUNG.offen; },
    winkt: (s, t) => { if (s > 0) return auf(s); const w = Math.sin(t * 10) * 0.38; ZP.set(-25 + w * 5, 41, 3); dreh(ZQ, w, 1, 0.1, 0, 0.1, -1); ZPOL.set(-1, -0.8, 0); return HALTUNG.offen; },
    klatscht: (s, t) => { const a = Math.abs(Math.sin(t * 9)); ZP.set(s * (2.0 + a * 6), 21, 15); dreh(ZQ, -s * 0.12, 0.75, 0.6, s, 0, 0); ZPOL.set(s, -0.6, -0.2); return HALTUNG.flach; },
    staunt: (s) => { ZP.set(s * 15.5, 36, 3.5); dreh(ZQ, -s * 0.12, 1, 0.02, s * 0.9, 0, -0.4); ZPOL.set(s, -0.7, 0.2); return HALTUNG.flach; },
    verlegen: (s, t) => { if (s < 0) return auf(s); ZP.set(20, 50 + Math.sin(t * 8) * 0.8, -13); dreh(ZQ, -0.75, 0.62, 0, 0.6, 0.6, -0.5); ZPOL.set(1, 0.1, 0.1); return HALTUNG.ruhe; },
    weint: (s, t) => { ZP.set(s * 12.5, 41.5 + Math.sin(t * 7 + s) * 0.7, 9.5); dreh(ZQ, -s * 0.75, 0.72, -0.1, s * 0.4, 0.3, 0.9); ZPOL.set(s, -0.8, 0.2); return HALTUNG.faust; }
  };

  /* ---------- Bewegung ---------- */
  const LID = { ruhig: [-0.62, 0.62], zielt: [-0.32, 0.4], jubelt: [-0.34, -0.36], autsch: [-1.0, 0.95], winkt: [-0.7, 0.6], klatscht: [-0.34, -0.36], staunt: [-1.05, 0.95], verlegen: [-0.34, -0.36], weint: [0.3, 0.28] };
  const KOPF = { ruhig: [0, 0, 0], zielt: [0.1, 0.16, 0.1], jubelt: [-0.03, -0.1, 0], autsch: [-0.04, 0, -0.09], winkt: [0, -0.04, 0.09], klatscht: [0.02, -0.05, 0], staunt: [-0.05, -0.06, 0], verlegen: [0, 0.06, -0.12], weint: [0.08, 0.2, 0] };
  const ld = o.lid || (o.tier && [-0.86, 0.8]); if (ld) for (const m of ['ruhig', 'winkt']) LID[m] = ld;
  if (o.froh) for (const m of ['jubelt', 'klatscht', 'verlegen']) LID[m] = [o.froh + 0.02, o.froh];
  let mood = 'ruhig', seit = 0, zeit = 0, greif = null, greifSeit = 0; const st = { l: 0, n: 0, r: 0, g: 0, dx: 0, tief: 0, dreh: 0, ux: 0, uy: 0, uz: 0, o: 0, sw: 0 };
  const um = { x: 0, y: 0, z: 0 };
  function setMood(m) { if (!KOPF[m]) return; if (m !== mood) seit = zeit; mood = m; const f = GES[m] || m; for (const k of MOODS) stimm[k].visible = k === f; }
  /* Umschauen: wohin der Kopf vom normalen Sitz aus rückt, in cm (x zur Seite, y aufstehen, z übers Brett beugen) */
  function setUmsehen(x, y, z) { um.x = x; um.y = y; um.z = z; }
  /* Die Hand am Stein. g: { art: 'traegt' | 'schiebt' | 'lauert' | 'spannt' | 'schnippt', p: Mitte des Steins, hin: Richtung zur Brettmitte } in Weltkoordinaten, oder null */
  function setGreif(g) { if ((g && g.art) !== (greif && greif.art)) greifSeit = zeit; greif = g; }
  let seite = -1; const STEIN = V(0, 0, 0), HIN = V(0, 0, 0), SP = V(0, 0, 0);
  const Q = V(0, 0, 0);
  function update(t, blick, sofort) {                                // t in Sekunden, blick: Punkt in Weltkoordinaten
    const dt = Math.min(0.1, Math.max(0, t - zeit)); zeit = t; const K = KOPF[mood], L = LID[mood], nah = (r) => (sofort ? 1 : 1 - Math.exp(-dt * r)), k = nah(9), k5 = nah(6), T = Math.max(0, t - seit);
    let unruhig = T < 0.8 || !['ruhig', 'zielt'].includes(mood);
    if (greif) { group.updateWorldMatrix(true, false); STEIN.copy(greif.p); group.worldToLocal(STEIN); HIN.copy(greif.hin).normalize(); if (greif.art === 'traegt' && seite * STEIN.x > -9) { /* unterwegs bleibt der Stein in derselben Hand */ } else if (STEIN.x > 5) seite = 1; else if (STEIN.x < -5) seite = -1; }
    if (greif && dt > 0) { const v = (STEIN.x - (st.sx ?? STEIN.x)) / dt; st.vx = (st.vx || 0) + (Math.max(-60, Math.min(60, v)) - (st.vx || 0)) * nah(9); st.sx = STEIN.x; } else { st.vx = 0; st.sx = undefined; }
    // Wer an den Stein will, lehnt sich vor und zur Seite
    st.g += ((greif ? 1 : 0) - st.g) * k5; st.dx += ((greif ? STEIN.x : 0) - st.dx) * k5;
    st.l += (K[0] - st.l) * k; st.n += (K[1] - st.n) * k; st.r += (K[2] - st.r) * k;
    const zielend = greif && (greif.art === 'lauert' || greif.art === 'spannt' || greif.art === 'schnippt');
    st.tief += ((zielend ? 1 : 0) - st.tief) * nah(4); st.dreh += ((greif ? -seite : 0) - st.dreh) * nah(5);
    st.ux += (um.x - st.ux) * nah(5); st.uy += (um.y - st.uy) * nah(5); st.uz += (um.z - st.uz) * nah(5);
    if (Math.abs(um.x - st.ux) + Math.abs(um.y - st.uy) + Math.abs(um.z - st.uz) > 0.15) unruhig = true;
    const hopp = mood === 'jubelt' ? Math.abs(Math.sin(T * 6.5)) * 1.6 * Math.exp(-T * 0.5) : mood === 'weint' ? Math.abs(Math.sin(T * 9)) * 0.5 : 0;
    const kipp = Math.sin(t * 0.37) * 0.5 + Math.sin(t * 0.23 + 1) * 0.4;                       // ganz still sitzt niemand
    rumpf.position.set(st.dx * (0.22 + 0.14 * st.tief) * st.g + st.ux * 0.55 + kipp * 0.5, Math.sin(t * 1.5) * 0.18 + hopp + st.uy - 1.5 * st.tief, (5 + 2 * st.tief) * st.g + st.uz * 0.3);
    rumpf.rotation.set(st.l + (0.3 + 0.07 * st.tief) * st.g + st.uz * 0.014, st.dx * 0.007 * st.g + st.dreh * 0.16 + st.ux * 0.006, -st.dx * 0.004 * st.g - st.ux * 0.0105 - kipp * 0.012);
    let gx = 0, gy = -0.1; if (blick) { rumpf.updateWorldMatrix(true, true); Q.copy(blick); kopf.parent.worldToLocal(Q).sub(kopf.position); gx = Math.max(-0.6, Math.min(0.6, Math.atan2(Q.x, Q.z))); gy = Math.max(-0.55, Math.min(0.3, Math.atan2(Q.y - 1.7, Math.hypot(Q.x, Q.z)))); }
    st.gx = (st.gx || 0) + (gx - (st.gx || 0)) * nah(7); st.gy = (st.gy || 0) + (gy - (st.gy || 0)) * nah(7);
    kopf.rotation.set(st.n + Math.sin(t * 0.9) * 0.012 - st.gy * 0.35 - 0.12 * st.g, st.gx * 0.45 + Math.sin(t * 0.6) * 0.02 + (mood === 'weint' ? Math.sin(T * 5) * 0.06 : 0) - st.dreh * 0.1, st.r + st.ux * 0.006 + st.dreh * 0.1 * st.tief);
    // Ohren und Schwanz leben mit: hängen, wenn es schlecht läuft, zucken ab und zu
    const hang = { autsch: 0.75, weint: 1, verlegen: 0.6, staunt: -0.3, jubelt: -0.15, zielt: 0.25 }[mood] || 0; st.o += (hang - st.o) * nah(8);
    for (const e of ohren) { const z = (t + (e.s > 0 ? 0 : 2.3)) % 5.7, zuck = z < 0.35 ? Math.sin(z / 0.35 * 9.42) * 0.16 : 0, h = mood === 'jubelt' ? Math.sin(T * 13 + e.s) * 0.12 : 0; e.o.rotation.set(e.grund[0] - st.o * 0.25, e.grund[1] + zuck, e.grund[2] - e.s * (st.o * 0.55 + zuck * 0.5 + h)); }
    if (schwanz) { st.sw += dt * (mood === 'jubelt' || mood === 'klatscht' ? 11 : 1.7); schwanz.rotation.set(0, 0, Math.sin(st.sw) * 0.14 - Math.max(0, st.o) * 0.9); schwanz.position.y = -6 + st.uy; }
    const b = (t + o.blinzel) % 4.3, zu = L[1] < 0.3 ? 0 : b < 0.16 ? Math.sin(b / 0.16 * Math.PI) : 0;
    for (const a of augen) {
      const wink = mood === 'zielt' && a.s > 0, ob = wink ? 0.16 : L[0], u = wink ? 0.14 : L[1]; a.o += (ob - a.o) * k; a.u += (u - a.u) * k;
      a.oben.rotation.x = a.o + (a.u + 0.03 - a.o) * zu; a.unten.rotation.x = a.u; a.gl.visible = a.u - a.oben.rotation.x > 0.55;
      a.ball.rotation.set(-st.gy * 0.65, st.gx * 0.55, 0);
    }
    if (o.mimik) o.mimik(k, mood, GES[mood] || mood, t, T);
    for (const a of arme) {
      const da = greif && a.s === seite; let h, r = 9, rf = 14;
      if (da) {
        unruhig = true; ZPOL.set(a.s, 0.25, -0.35); const lang = Math.min(0.6, zeit - greifSeit);
        if (greif.art === 'schiebt' || greif.art === 'traegt') {      // Zeigefinger von oben auf den Stein, die Hand kommt schräg von hinten; beim Auflegen hält der Daumen von unten
          const traegt = greif.art === 'traegt'; h = traegt ? HALTUNG.greift : HALTUNG.zeigt; const w = Math.atan2(STEIN.x - a.s * 16, STEIN.z + 6); const zug = Math.max(-0.35, Math.min(0.35, (st.vx || 0) * 0.012)); dreh(ZQ, Math.sin(w - zug) * 0.93, traegt ? -0.5 : -0.36, Math.cos(w - zug) * 0.93, -zug * 0.6, 1, 0);      // das Handgelenk schwingt nach
          SP.copy(a.hand.spitze(h)).applyQuaternion(ZQ); ZP.copy(STEIN).sub(SP); ZP.y += 0.5 / group.scale.x + 0.85 * HK; r = traegt ? 22 : lang < 0.25 ? 14 : 40;
        } else {                                                     // die Schnipshand liegt hinter dem Stein und zielt zur Mitte
          h = HALTUNG[greif.art]; const spannt = greif.art === 'spannt', auf = Math.min(1, lang / 0.32), f = HALTUNG.lauert; dreh(ZQ, HIN.x * 0.95, spannt ? -0.3 - 0.12 * auf : greif.art === 'schnippt' ? -0.24 + Math.max(0, lang - 0.12) * 0.9 : -0.3, HIN.z * 0.95, a.s * -0.25, 1, 0);
          SP.copy(a.hand.spitze(f, 1)).applyQuaternion(ZQ); ZP.copy(STEIN).sub(SP).addScaledVector(HIN, -(1.6 / group.scale.x + 1.25 * HK)); ZP.y += 0.75; r = 12;
          if (greif.art === 'lauert') { const mm = Math.max(0, Math.sin(t * 1.9)) ** 6; ZP.addScaledVector(HIN, -0.55 * mm + Math.sin(t * 7) * 0.05); ZP.x += Math.sin(t * 0.8) * 0.16; if (mm > 0.05) h = HALTUNG.spannt; }      // Mass nehmen
          if (spannt) { ZP.addScaledVector(HIN, -2.1 * auf * auf * (3 - 2 * auf)); ZP.y += 0.5 * auf; r = 20; }
          if (greif.art === 'schnippt') { rf = 90; ZP.addScaledVector(HIN, 1.3); ZP.y += Math.max(0, lang - 0.12) * 7; r = lang < 0.1 ? 45 : 14; }
        }
      } else h = POSE[mood](a.s, T);
      if (sofort) { a.p.copy(ZP); a.q.copy(ZQ); a.pol.copy(ZPOL); a.hand.form(h, 1); }
      else { if (a.p.distanceToSquared(ZP) > 0.02) unruhig = true; a.p.lerp(ZP, nah(r)); a.q.slerp(ZQ, nah(r)); a.pol.lerp(ZPOL, nah(8)); a.hand.form(h, nah(rf)); }
      // unterwegs über Bande und Kranz heben, nicht hindurch
      if (!sofort && a.p.z > 16 && a.p.z < 34 && !(da && a.p.distanceToSquared(ZP) < 9)) a.p.y = Math.max(a.p.y, 8.5);
      stelleArm(a);
    }
    tropfen.forEach((m, i) => {
      m.visible = false;
      if (mood === 'weint') { const u = (T * 1.1 + i * 0.17 + (i % 2) * 0.09) % 1, s = i % 2 ? 1 : -1, x = o.traene + 0.35 + u * 2.6, y = -0.8 - u * 11; m.visible = T > 0.25; m.position.set(s * x, y, flaeche(x, Math.max(-10, y)) + 0.7); m.scale.setScalar(0.75 + 0.3 * Math.sin(u * 3)); }
      else if (mood === 'verlegen' && i === 0) { m.visible = true; m.position.set(-o.stirn[0], o.stirn[1] + 1.5 - Math.min(1, T * 0.5) * 3.5, gesicht(...o.stirn) + 1); m.scale.setScalar(1.15); }
    });
    return unruhig || st.g > 0.01 && st.g < 0.99;
  }
  setMood('ruhig'); update(0, null, true);
  return { setMood, setGreif, setUmsehen, update, get mood() { return mood; } };
}
