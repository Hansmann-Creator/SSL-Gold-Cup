/* Die Figuren am Brett: Frida, Oskar, der Weihnachtsmann und fünf Tiere. Einheiten: cm, wie im Spiel.
   figur(THREE, wer, farbe) mit wer aus NAMEN -> { group, setMood(name), setGreif(griff), setUmsehen(kopfversatz), setFarbe(farbe), update(zeit, blick) }
   Ursprung: Mitte der hinteren Tischkante auf Tischhöhe, die Figur schaut nach +z (zum Spieler).
   Stimmungen: ruhig, zielt, jubelt, autsch, winkt, klatscht, staunt, verlegen, weint. */
export const MOODS = ['ruhig', 'zielt', 'jubelt', 'autsch', 'staunt', 'weint'];      // Gesichter
const GES = { winkt: 'jubelt', klatscht: 'jubelt', verlegen: 'jubelt' };              // Stimmungen, die sich ein Gesicht leihen

export const NAMEN = { frida: 'Frida', oskar: 'Oskar', santa: 'Weihnachtsmann', fuchs: 'Fips', baer: 'Bruno', hase: 'Hanni', katze: 'Minka', rentier: 'Rudi' };

/* Die Tiere. W, H, D: halbe Breite, Höhe, Tiefe des Kopfs. relief: Beulen [Höhe, x, y, Breite, Höhe], x gespiegelt; die grösste ist die Schnauze.
   fleck(ax, y): 0 = Fellfarbe, 1 = heller Teil, 2 = dunkle Zeichnung. mund: Höhe und Breite des Mauls. muster: Strickbild, je Zeichen eine Masche. */
const glatt = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const TIERE = {
  fuchs: { W: 12, H: 11.6, D: 10.6, relief: [[6.6, 0, -4.4, 3.5, 3.1], [1.4, 7, -4, 3.4, 3.4]], auge: [4.9, 1.9, 3.0], nase: [-2.6, 1.55], mund: [-6.9, 0.66], fell: '#d4601f', hell: '#fff1dd', dunkel: '#3a1c12', pfote: '#4a261a', iris: ['#c98a2e', '#8f5516', '#2a1405'], wolle: '#2c6b4c', wolle2: '#f1e4c8', buschig: 1.25, ohr: 'spitz', schwanz: 1,
    fleck: (ax, y) => Math.max(glatt(-5.2, -6.4, y), glatt(0, 1.6, ax - 2.2 - (y + 5) * 0.62) * glatt(1.2, -0.6, y)), muster: ['............', '.....#......', '....###.....', '...#####....', '....###.....', '.....#......', '............', '...........#', '#.........##', '##.......###', '#.........##', '...........#'] },
  baer: { W: 12.8, H: 12, D: 11.4, relief: [[4.4, 0, -4.4, 4.7, 3.7], [0.9, 7.4, -3.4, 3.6, 3.4]], auge: [4.9, 2.1, 2.75], nase: [-2.5, 2.1], mund: [-6.7, 0.8], fell: '#7a4a28', hell: '#dcb68a', dunkel: '#2c160c', pfote: '#6b3f21', iris: ['#7a4a22', '#4c2a10', '#1a0c04'], wolle: '#274f7d', wolle2: '#f4ead6', buschig: 0.95, ohr: 'rund',
    fleck: (ax, y) => glatt(1.15, 0.85, Math.hypot(ax / 5.6, (y + 5) / 4.5)), muster: ['............', '.....#......', '...#.#.#....', '....###.....', '..#######...', '....###.....', '...#.#.#....', '.....#......', '............', '...........#', '............', '............'] },
  hase: { W: 11.4, H: 12.4, D: 11, relief: [[2.6, 1.9, -4.8, 2.8, 2.5], [1.4, 0, -3, 2.6, 2.6], [1.3, 6.8, -3.8, 3.6, 3.4]], auge: [5.2, 1.6, 3.35], nase: [-2.7, 1.15], mund: [-6.6, 0.68], fell: '#c9ab8a', hell: '#fff6ea', dunkel: '#5d4030', pfote: '#ead9c4', iris: ['#8a5a34', '#56321a', '#1c0d06'], wolle: '#c24d66', wolle2: '#fbe9dc', buschig: 1.1, ohr: 'lang', rosa: 1,
    fleck: (ax, y) => Math.max(glatt(1.2, 0.8, Math.hypot(ax / 6.4, (y + 6) / 5.2)), glatt(1.25, 1, Math.hypot((ax - 5.2) / 4.6, (y - 1.6) / 4.8))), muster: ['............', '...##.##....', '..#######...', '..#######...', '...#####....', '....###.....', '.....#......', '............', '............', '...........#', '#.........##', '...........#'] },
  katze: { W: 12.8, H: 11, D: 10.8, relief: [[2.1, 1.9, -4.3, 2.6, 2.2], [1.1, 0, -2.6, 2.2, 2.4], [1.2, 7.4, -3.4, 3.4, 3]], auge: [5.2, 1.6, 3.2], nase: [-2.4, 1.05], mund: [-5.9, 0.68], fell: '#8d8a90', hell: '#fbf6ef', dunkel: '#4a474e', pfote: '#f3ece4', iris: ['#a8c24a', '#6f9226', '#22320a'], wolle: '#6d3f82', wolle2: '#f0d9a0', buschig: 1.05, ohr: 'spitz', rosa: 1, schwanz: 1, bart: 1,
    fleck: (ax, y, x) => { const h = Math.max(glatt(1.15, 0.8, Math.hypot(ax / 5.4, (y + 5.4) / 4)), glatt(1.6, 0.6, ax + (y - 1) * 0.16) * glatt(6, 4, y)); if (h > 0.02) return h; return 1 + Math.max(glatt(0.35, 0.7, Math.cos(ax * 1.75)) * glatt(4.6, 5.6, y), glatt(0.4, 0.75, Math.sin(y * 1.7 + ax * 0.4)) * glatt(8.6, 9.6, ax)) || 0; }, muster: ['............', '..#.....#...', '............', '.....#......', '............', '..#.....#...', '............', '...........#', '............', '..#.....#...', '............', '.....#......'] },
  rentier: { W: 11, H: 13.4, D: 10.8, relief: [[6.4, 0, -6.2, 4.6, 4.3], [0.9, 6.4, -2.6, 3.4, 3.4]], auge: [5.1, 2.6, 2.95], nase: [-3.7, 2.35], mund: [-9.0, 0.82], fell: '#8f5c35', hell: '#ecd6b8', dunkel: '#3b2214', pfote: '#5c3820', iris: ['#6b3f1e', '#41230e', '#170a03'], wolle: '#a3242b', wolle2: '#fff4e2', buschig: 1, ohr: 'seit', geweih: 1, rot: 1,
    fleck: (ax, y) => Math.max(glatt(1.15, 0.8, Math.hypot(ax / 5.6, (y + 8) / 4.4)), 0.8 * glatt(1.3, 1, Math.hypot((ax - 5.1) / 4, (y - 2.6) / 4.1))), muster: ['.....#......', '...#.#.#....', '....###.....', '..#######...', '....###.....', '...#.#.#....', '.....#......', '............', '...........#', '#.#.#.#.#.#.', '...........#', '............'] }
};

export function figur(THREE, wer, farbe = '#3277e0') {
  const A = TIERE[wer], fr = wer === 'frida', sa = wer === 'santa', V = (x, y, z) => new THREE.Vector3(x, y, z);
  let seed = fr ? 11 : A ? 53 : 29;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const phys = (o) => new THREE.MeshPhysicalMaterial(o), std = (o) => new THREE.MeshStandardMaterial(o);
  const group = new THREE.Group(), rumpf = new THREE.Group(), kopf = new THREE.Group();
  group.add(rumpf); rumpf.add(kopf); kopf.position.set(0, A ? 48 : 49, A ? -8 : -9); if (A) kopf.scale.setScalar(1.24);
  const add = (p, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; p.add(m); return m; };

  /* ---------- Stoffe: gemalt, mit Relief ---------- */
  function tex(w, h, draw, srgb = true) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const maschen = (bg, a, b) => (x, w, h) => {                       // rechte Maschen: ein V neben dem anderen
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    const n = 4, s = w / n; x.lineCap = 'round';
    for (let j = -1; j <= n + 1; j++) for (let i = 0; i < n; i++) for (const d of [-1, 1]) {
      const cx = (i + 0.5) * s, y = j * s;
      const g = x.createLinearGradient(cx, 0, cx + d * s * 0.5, 0); g.addColorStop(0, b); g.addColorStop(0.5, a); g.addColorStop(1, b);
      x.strokeStyle = g; x.lineWidth = s * 0.36; x.beginPath(); x.moveTo(cx + d * s * 0.12, y + s * 0.75); x.lineTo(cx + d * s * 0.34, y); x.stroke();
    }
  };
  const strick = (col, rx, ry) => {
    const bump = tex(128, 128, maschen('#000', '#fff', '#777'), false), map = tex(128, 128, maschen('#8a8a8a', '#fff', '#c4c4c4'));
    for (const t of [bump, map]) t.repeat.set(rx, ry);
    return phys({ color: col, map, bumpMap: bump, bumpScale: 2.2, roughness: 0.95, sheen: 0.6, sheenRoughness: 0.6, sheenColor: new THREE.Color(col).lerp(new THREE.Color('#fff'), 0.4) });
  };
  const karo = (rx, ry) => {
    const map = tex(256, 256, (x, w, h) => {
      x.fillStyle = '#2f6b49'; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(9,30,20,.55)'; x.fillRect(0, 0, w * 0.42, h); x.fillRect(0, 0, w, h * 0.42);
      x.fillStyle = 'rgba(232,200,130,.7)'; x.fillRect(w * 0.7, 0, 7, h); x.fillRect(0, h * 0.7, w, 7);
      x.globalAlpha = 0.16; for (let i = -h; i < w; i += 4) { x.strokeStyle = i % 8 ? '#fff' : '#000'; x.beginPath(); x.moveTo(i, 0); x.lineTo(i + h, h); x.stroke(); }
    });
    map.repeat.set(rx, ry); return phys({ map, roughness: 0.9, sheen: 0.35, sheenColor: new THREE.Color('#9fd0b0') });
  };
  const norweger = (bg, fg, bild, rx, ry) => {                        // Strick mit Bild: 12 mal 12 Maschen, dann von vorn
    const m = strick('#ffffff', rx, ry), n = 12, map = tex(480, 480, (x, w, h) => { const s = w / n; x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.lineCap = 'round';
      for (let j = -1; j <= n; j++) for (let i = 0; i < n; i++) { const c = new THREE.Color(bild[(j + n) % n][i] === '#' ? fg : bg), a = '#' + c.getHexString(), b = '#' + c.clone().multiplyScalar(0.55).getHexString(); if (j >= 0) { x.fillStyle = b; x.fillRect(i * s, j * s, s + 1, s + 1); }
        for (const d of [-1, 1]) { const cx = (i + 0.5) * s, y = j * s, g = x.createLinearGradient(cx, 0, cx + d * s * 0.5, 0); g.addColorStop(0, b); g.addColorStop(0.5, a); g.addColorStop(1, b); x.strokeStyle = g; x.lineWidth = s * 0.36; x.beginPath(); x.moveTo(cx + d * s * 0.12, y + s * 0.75); x.lineTo(cx + d * s * 0.34, y); x.stroke(); } } });
    map.repeat.set(rx / 3, ry / 3); m.map = map; m.sheenColor.set(bg).lerp(new THREE.Color('#fff'), 0.4); return m;
  };
  const samt = (col) => phys({ color: col, roughness: 0.85, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color(col).lerp(new THREE.Color('#ffd0c0'), 0.45), bumpMap: tex(64, 64, (x, w, h) => { const d = x.createImageData(w, h); for (let i = 0; i < w * h; i++) { d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = 120 + rnd() * 110; d.data[i * 4 + 3] = 255; } x.putImageData(d, 0, 0); }, false), bumpScale: 0.6 });
  const hautF = A ? A.fell : fr ? '#a3694b' : sa ? '#e0aa90' : '#d9a78c';
  const haut = A ? phys({ color: hautF, roughness: 0.85, sheen: 0.7, sheenRoughness: 0.5, sheenColor: new THREE.Color(A.fell).lerp(new THREE.Color('#fff'), 0.4) }) : phys({ color: hautF, roughness: 0.52, sheen: 0.25, sheenRoughness: 0.5, sheenColor: new THREE.Color(fr ? '#ffb090' : '#ffb0a0'), clearcoat: 0.12, clearcoatRoughness: 0.5 });
  const fellM = (c) => { const m = haut.clone(); m.color.set(c); m.sheenColor.set(c).lerp(new THREE.Color('#fff'), 0.4); return m; }, haarig = (a, b) => (sa ? ['#cfc6ba', '#ffffff'] : [a, b]);
  const gold = std({ color: 0xe6b450, metalness: 0.95, roughness: 0.25, envMapIntensity: 2.6 });
  const haarF = fr ? '#2a120c' : '#a8481a';
  const haarM = phys({ color: '#ffffff', roughness: 0.55, sheen: 0.4, sheenColor: new THREE.Color(fr ? '#b0644a' : '#ffb070') });
  const dunkel = std({ color: A ? A.dunkel : '#1c0a06', roughness: 0.6 });
  const stoff = A ? strick(A.wolle, 1, 1) : fr ? strick('#c98a26', 1, 1) : sa ? samt('#b3161c') : karo(1, 1), gestrickt = !!A || fr, pelz = std({ color: '#f4eee4', roughness: 1 });
  const brust = A ? norweger(A.wolle, A.wolle2, A.muster, 1, 1) : stoff;
  const team = strick(farbe, 1, 1), teamM = [team], hellM = [];

  /* ---------- Bausteine ---------- */
  // Schlauch mit wechselnder Dicke; Muster in cm, damit es überall gleich gross ist
  function schlauch(pts, rad, mat, p, n = 28, m = 16, cm = 0, flach = 1, vorn = false) {      // vorn: die flache Seite schaut nach +z
    const c = new THREE.CatmullRomCurve3(pts.map((q) => V(...q))), F = c.computeFrenetFrames(n), L = vorn ? (F.tangents.forEach((T, i) => { F.normals[i].set(1, 0, 0).addScaledVector(T, -T.x).normalize(); if (Math.abs(T.x) > 0.8) F.normals[i].set(-T.y, T.x, 0).normalize().multiplyScalar(T.y > 0 ? -1 : 1); F.binormals[i].crossVectors(T, F.normals[i]); }), c.getLength()) : c.getLength(), pos = [], uv = [], ix = [];
    const R = (t) => { const k = t * (rad.length - 1), i = Math.min(rad.length - 2, Math.floor(k)); return rad[i] + (rad[i + 1] - rad[i]) * (k - i); };
    const ring = (o, t, r, i) => { for (let j = 0; j <= m; j++) { const a = j / m * 6.28319, q = o.clone().addScaledVector(F.normals[i], Math.cos(a) * r).addScaledVector(F.binormals[i], Math.sin(a) * r * flach); pos.push(q.x, q.y, q.z); uv.push(cm ? Math.round(6.28 * rad[0] / cm) * j / m : j / m, cm ? t * L / cm : t); } };
    const cap = 5;                                                   // runde Enden
    for (let k = cap; k > 0; k--) { const a = k / cap * 1.5708, r = R(0); ring(c.getPointAt(0).addScaledVector(F.tangents[0], -Math.sin(a) * r * 0.9), -Math.sin(a) * r / L, Math.max(1e-3, Math.cos(a) * r), 0); }
    for (let i = 0; i <= n; i++) ring(c.getPointAt(i / n), i / n, R(i / n), i);
    for (let k = 1; k <= cap; k++) { const a = k / cap * 1.5708, r = R(1); ring(c.getPointAt(1).addScaledVector(F.tangents[n], Math.sin(a) * r * 0.9), 1 + Math.sin(a) * r / L, Math.max(1e-3, Math.cos(a) * r), n); }
    const rows = n + 1 + 2 * cap;
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    return add(p, g, mat);
  }
  const kugel = (p, mat, x, y, z, a, b, c, n = 24) => { const m = add(p, new THREE.SphereGeometry(1, n, Math.round(n * 0.6)), mat, x, y, z); m.scale.set(a, b, c); return m; };
  const UPY = V(0, 1, 0);
  function buschel(p, geo, liste, mat, farben) {                     // viele Locken oder Strähnen auf einmal
    const im = new THREE.InstancedMesh(geo, mat, liste.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), S = V(1, 1, 1), c = new THREE.Color(), a = new THREE.Color(farben[0]), b = new THREE.Color(farben[1]);
    liste.forEach((l, i) => { Q.setFromUnitVectors(UPY, l.d.clone().normalize()); q2.setFromAxisAngle(UPY, l.r ?? rnd() * 6.28); Q.multiply(q2); S.set(l.w ?? 1, l.s ?? 1, l.w ?? 1); M.compose(l.p, Q, S); im.setMatrixAt(i, M); im.setColorAt(i, l.c ? c.copy(l.c).multiplyScalar(0.8 + rnd() * 0.35) : c.copy(a).lerp(b, rnd())); });
    im.receiveShadow = true; im.frustumCulled = false; p.add(im); return im;
  }

  /* ---------- Kopf: eine geformte Fläche, auf die sich alles im Gesicht bezieht ---------- */
  const W = A ? A.W : fr ? 10.9 : 11.8, H = A ? A.H : 14.2, D = A ? A.D : 11.6;
  const kiefer = (v) => (v < 0 ? 1 - (A ? 0.12 : fr ? 0.3 : 0.16) * v * v : 1 - 0.05 * v);
  const g2 = (x, y, a, b, s) => Math.exp(-((x - a) ** 2 + (y - b) ** 2) / (s * s));
  const relief = (x, y) => { const ax = Math.abs(x); if (A) { let h = -1.3 * g2(ax, y, A.auge[0], A.auge[1], 3.2); for (const [a, cx, cy, sx, sy] of A.relief) h += a * Math.exp(-(((ax - cx) / sx) ** 2) - ((y - cy) / sy) ** 2); return h; } return 0.95 * g2(ax, y, 6.0, -3.6, 3.4) - 1.15 * g2(ax, y, 4.6, 1.7, 3.0) + 0.5 * g2(ax, y, 4.4, 6.0, 3) + 0.7 * g2(ax, y, 0, -11.6, 3.4) + 0.5 * g2(ax, y, 0, -6.6, 3.4); };
  const F1 = new THREE.Color(A ? A.fell : '#fff'), F2 = new THREE.Color(A ? A.hell : '#fff'), F3 = new THREE.Color(A ? A.dunkel : '#fff');
  const fellFarbe = (c, x, y, z) => { const f = z > -1 ? A.fleck(Math.abs(x), y, x) : 0; c.copy(F1); if (f > 1) c.lerp(F3, (f - 1) * 0.8); else c.lerp(F2, f); return c; };
  const gesicht = (x, y) => { const v = y / H, u = x / (W * kiefer(v)); return D * Math.sqrt(Math.max(0.02, 1 - u * u - v * v)) + relief(x, y); };
  {
    const g = new THREE.SphereGeometry(1, 52, 40), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const v = P.getY(i), x = P.getX(i) * W * kiefer(v), y = v * H, w = P.getZ(i); P.setXYZ(i, x, y, w * D + (w > 0 ? relief(x, y) * Math.min(1, w * 2.5) : 0)); }
    g.computeVertexNormals();
    const c = new Float32Array(P.count * 3), WS = new THREE.Color('#fff'), B = new THREE.Color(fr ? '#f09080' : sa ? '#f58070' : '#f59a88'), T = new THREE.Color();
    for (let i = 0; i < P.count; i++) { if (A) { fellFarbe(T, P.getX(i), P.getY(i), P.getZ(i)); c.set([T.r, T.g, T.b], i * 3); continue; } const x = Math.abs(P.getX(i)), y = P.getY(i), k = P.getZ(i) > 0 ? 0.6 * g2(x, y, 6.6, -3.2, 3.2) : 0; T.copy(WS).lerp(B, k); c.set([T.r, T.g, T.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const m = haut.clone(); m.vertexColors = true; if (A) m.color.set('#fff'); add(kopf, g, m);
  }
  if (!A) for (const s of [-1, 1]) { const o = kugel(kopf, haut, s * (W + 0.2), 0, -1, 1.3, 3.1, 2.1); o.rotation.y = s * 0.35; o.rotation.z = -s * 0.12; }
  // Nase
  if (A) {
    const [ny, nr] = A.nase, nm = phys(A.rot ? { color: '#e01414', roughness: 0.12, clearcoat: 1, emissive: '#c00808', emissiveIntensity: 0.55 } : { color: A.rosa ? '#d9808a' : '#1a0d0a', roughness: 0.25, clearcoat: 0.9, clearcoatRoughness: 0.15 });
    if (A.rot) kugel(kopf, nm, 0, ny, gesicht(0, ny) + 0.9, nr, nr * 0.95, nr); else { kugel(kopf, nm, 0, ny, gesicht(0, ny) + 0.15, nr * 1.15, nr * 0.72, nr * 0.75); kugel(kopf, nm, 0, ny - nr * 0.42, gesicht(0, ny - nr * 0.42) + 0.1, nr * 0.62, nr * 0.6, nr * 0.6); }
  } else if (fr) { kugel(kopf, haut, 0, -2.6, gesicht(0, -2.6) + 0.5, 1.75, 1.45, 1.75); kugel(kopf, haut, 0, 0, gesicht(0, 0) - 0.3, 0.95, 3, 1.1); for (const s of [-1, 1]) kugel(kopf, haut, s * 1.45, -2.9, gesicht(1.4, -2.9), 1, 0.9, 1.1); }
  else { const n = haut.clone(); n.color.set('#d08a72'); kugel(kopf, n, 0, -2.5, gesicht(0, -2.5) + 0.9, 2.6, 2.2, 2.4); kugel(kopf, haut, 0, 0.6, gesicht(0, 0.6) - 0.3, 1.25, 3, 1.3); for (const s of [-1, 1]) kugel(kopf, n, s * 2, -2.9, gesicht(2, -2.9) + 0.1, 1.25, 1.15, 1.3); }

  /* ---------- Augen mit Lidern, die sich schliessen können ---------- */
  const RA = A ? A.auge[2] : fr ? 3.15 : 2.85, AX = A ? A.auge[0] : 4.55, AY = A ? A.auge[1] : 1.7, augen = [];
  const iris = tex(8, 128, (x, w, h) => { const g = x.createLinearGradient(0, h, 0, 0); const [a, b, c] = A ? A.iris : fr ? ['#7a4a22', '#5a3014', '#1e0d05'] : ['#79b4bd', '#3f7f90', '#123840']; g.addColorStop(0, b); g.addColorStop(0.45, a); g.addColorStop(0.8, b); g.addColorStop(1, c); x.fillStyle = g; x.save(); x.scale(1, -1); x.translate(0, -h); x.fillRect(0, 0, w, h); x.restore(); });
  const kappe = (r, th) => new THREE.SphereGeometry(r, 32, 8, 0, 6.2832, 0, th).rotateX(Math.PI / 2);
  for (const s of [-1, 1]) {
    const a = new THREE.Group(), ball = new THREE.Group(); a.position.set(s * AX, AY, gesicht(AX, AY) - RA * (A ? 0.5 : 0.56)); kopf.add(a); a.add(ball);
    add(ball, new THREE.SphereGeometry(RA, 24, 16), phys({ color: '#fbf4ea', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05 }));
    const ir = add(ball, kappe(RA * 1.012, A ? 0.74 : 0.56), phys({ map: iris, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.03 }));
    const pu = add(ball, kappe(RA * 1.022, A ? 0.5 : 0.29), phys({ color: '#050302', roughness: 0.08, clearcoat: 1 }));
    const gl = add(a, new THREE.SphereGeometry(A ? 0.52 : 0.36, 10, 8), new THREE.MeshBasicMaterial({ color: '#fffaf0' }), -0.85, 1.05, RA * 0.95);
    for (const o of [ir, pu, gl]) o.castShadow = false;
    const lid = (unten) => {
      const l = new THREE.Group(), g = new THREE.SphereGeometry(RA * 1.07, 32, 12, 0, 6.2832, 0, Math.PI / 2); if (unten) g.rotateX(Math.PI);
      const m = haut.clone(); m.side = THREE.DoubleSide; if (A) fellFarbe(m.color, AX, AY + (unten ? -RA : RA), 9); if (!unten) m.color.multiplyScalar(0.93); add(l, g, m);
      if (!unten) { const w = add(l, new THREE.TorusGeometry(RA * 1.08, fr || A ? 0.19 : 0.15, 6, 28, Math.PI).rotateX(Math.PI / 2), fr || A ? dunkel : std({ color: '#5a2a14', roughness: 0.7 })); w.castShadow = false;
        if (fr || (A && A.rosa)) for (const k of [0.3, 0.55, 0.8]) { const x = s * Math.cos(k) * RA * 1.05, z = Math.sin(k) * RA * 1.05; schlauch([[x, 0, z], [x * 1.16, 0.15, z * 1.12], [x * 1.27, 0.75, z * 1.16]], [0.13, 0.1, 0.03], dunkel, l, 5, 5); } }
      a.add(l); return l;
    };
    augen.push({ s, ball, gl, oben: lid(false), unten: lid(true), o: 0, u: 0, oz: 0, uz: 0 });
  }

  /* ---------- Gesicht je Stimmung ---------- */
  const mw = A ? A.mund[1] : 1, mundY = A ? A.mund[0] : fr ? -7.2 : -7.6, bartC = V(0, -9.6, 0.6), bartR = V(12.1, 11.2, 13.2);
  const bartZ = (x, y) => bartC.z + bartR.z * Math.sqrt(Math.max(0.02, 1 - (x / bartR.x) ** 2 - ((y - bartC.y) / bartR.y) ** 2));
  const flaeche = (x, y) => (fr || A ? gesicht(x, y) : Math.max(gesicht(x, y), bartZ(x, y)));
  function fleck(p, w, ob, un, off, mat) {                           // Fläche zwischen zwei Kurven, ans Gesicht geschmiegt
    w *= mw; const n = 28, m = 8, pos = [], ix = [];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const t = i / n * 2 - 1, x = t * w, y = ob(t) + (un(t) - ob(t)) * j / m; pos.push(x, y, flaeche(x, y) + off); }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); const o = add(p, g, mat); o.castShadow = false; return o;
  }
  const linie = (p, f, w, r, mat, off = 0.1, n = 12) => { w *= mw; const q = []; for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, x = t * w, y = f(t); q.push([x, y, flaeche(x, y) + off]); } const o = schlauch(q, r, mat, p, 30, 8); o.castShadow = false; return o; };
  const lippe = phys({ color: A ? '#3a1712' : fr ? '#7d3024' : '#a04a38', roughness: 0.38, clearcoat: 0.3 }), rachen = std({ color: '#2c0806', roughness: 0.8 }), zahn = phys({ color: '#fbf5e8', roughness: 0.22, clearcoat: 0.8 }), zunge = phys({ color: '#c94a44', roughness: 0.35, clearcoat: 0.5 });
  const brauL = [];
  if (!fr && !A) { const g = new THREE.ConeGeometry(0.36, 2.5, 4, 2).translate(0, 1.0, 0); brauL.push(g); }
  function brauen(p, f) {                                            // f(s, t) -> [x, y], t von innen nach aussen
    for (const s of [-1, 1]) {
      if (fr || A) { const q = []; for (let i = 0; i <= 6; i++) { const [x, y] = f(s, i / 6); q.push([s * x, y, gesicht(x, y) + 0.12]); } schlauch(q, [0.45, 0.62, 0.55, 0.14], dunkel, p, 14, 8, 0, 0.6); }
      else { const l = []; for (let i = 0; i < 70; i++) { const t = rnd() * 0.92, [x, y] = f(s, t), [x2, y2] = f(s, t + 0.08), yy = y + (rnd() - 0.5) * 1.5; l.push({ p: V(s * x, yy, gesicht(x, yy) + 0.35), d: V(s * (x2 - x) * 1.1, (y2 - y) + 0.12 + rnd() * 0.25, 0.22), s: 0.8 + rnd() * 0.4 }); } buschel(p, brauL[0], l, haarM, haarig('#8a3a14', '#c4632a')); }
    }
  }
  const stimm = {};
  for (const m of MOODS) { const p = stimm[m] = new THREE.Group(); kopf.add(p); }
  const by = A ? AY + RA + 1.5 : fr ? 7.0 : 5.7;
  brauen(stimm.ruhig, (s, t) => [2.2 + t * 5.8, by + Math.sin(t * 2.7) * 1.1 - t * 0.7]);
  brauen(stimm.zielt, (s, t) => [1.9 + t * 5.8, by - 1.7 + (s < 0 ? t * 1.7 : t * 0.7 - 0.2)]);
  brauen(stimm.jubelt, (s, t) => [2.2 + t * 5.8, by + 1.1 + Math.sin(t * 2.9) * 1.4 - t * 0.7]);
  brauen(stimm.autsch, (s, t) => [1.9 + t * 5.6, by + 2.3 - t * 2.3]);
  brauen(stimm.staunt, (s, t) => [2.2 + t * 5.6, by + 2.2 + Math.sin(t * 3) * 1.2]);
  brauen(stimm.weint, (s, t) => [1.8 + t * 5.6, by + 2.0 - t * 3.0]);
  { // ruhig: geschlossenes Lächeln, bei den Tieren unter der Nase geteilt
    if (A) { const f = (t) => mundY + 0.9 - 1.15 * Math.abs(Math.sin(t * 2.9)) + 0.9 * t * t; linie(stimm.ruhig, f, 4.2, [0.12, 0.27, 0.3, 0.27, 0.12], lippe, 0.08, 24);
      for (const m of ['ruhig', 'zielt']) { const y0 = A.nase[0] - A.nase[1] * 0.6, q = []; for (let i = 0; i <= 5; i++) { const y = y0 + (mundY + 0.8 - y0) * i / 5; q.push([0, y, gesicht(0, y) + 0.06]); } schlauch(q, [0.2, 0.2], lippe, stimm[m], 8, 6).castShadow = false; }
      if (wer === 'hase') for (const m of ['ruhig', 'zielt', 'jubelt', 'staunt']) for (const s of [-1, 1]) { const o = kugel(stimm[m], zahn, s * 0.72, mundY - (m === 'ruhig' || m === 'zielt' ? 0.5 : -0.4), flaeche(0.7, mundY) + 0.18, 0.68, 1.15, 0.35, 12); o.castShadow = false; } }
    else { const f = (t) => mundY + 1.55 * t * t - 0.7; linie(stimm.ruhig, f, 4.1, [0.12, 0.42, 0.5, 0.42, 0.12], lippe); linie(stimm.ruhig, (t) => f(t) - 0.62 * (1 - t * t), 3.0, [0.1, 0.5, 0.6, 0.5, 0.1], lippe, -0.05); }
    // zielt: schmaler Mund, Zungenspitze
    linie(stimm.zielt, (t) => mundY + 0.35 * t, 2.9, [0.15, 0.45, 0.45, 0.15], lippe); const z = kugel(stimm.zielt, zunge, 1.5, mundY - 0.45, flaeche(1.5, mundY) + 0.25, 0.95, 1.15, 0.55); z.rotation.z = 0.2;
    // jubelt: weit offen
    const o = (t) => mundY + 1.5 + 0.9 * t * t, u = (t) => mundY + 2.4 - 5.6 * Math.sqrt(1 - t * t) ** 1.0;
    fleck(stimm.jubelt, 4.9, o, u, 0.12, rachen); fleck(stimm.jubelt, 4.5, (t) => o(t) - 0.1, (t) => Math.max(u(t) + 0.1, o(t) - 1.45), 0.26, zahn); fleck(stimm.jubelt, 2.9, (t) => mundY - 2.7 + 1.1 * Math.sqrt(1 - t * t), (t) => mundY - 2.7 - 0.45 * Math.sqrt(1 - t * t), 0.24, zunge);
    linie(stimm.jubelt, o, 4.9, [0.15, 0.4, 0.4, 0.4, 0.15], lippe, 0.15); linie(stimm.jubelt, u, 4.9, [0.15, 0.42, 0.55, 0.42, 0.15], lippe, 0.15, 24);
    // staunt: rundes O; weint: offener Mund mit hängenden Winkeln
    const kr = (t) => Math.sqrt(Math.max(0, 1 - t * t)), O = (t) => mundY + 0.2 + 2.1 * kr(t), P = (t) => mundY + 0.2 - 2.6 * kr(t);
    fleck(stimm.staunt, 1.9, O, P, 0.14, rachen); linie(stimm.staunt, O, 1.9, [0.4, 0.45, 0.4], lippe, 0.14, 28); linie(stimm.staunt, P, 1.9, [0.4, 0.5, 0.4], lippe, 0.14, 28);
    const wo = (t) => mundY + 1.5 - 1.7 * t * t, wu = (t) => mundY - 1.3 - 0.5 * t * t + 0.35 * Math.cos(t * 9);
    fleck(stimm.weint, 3.6, wo, wu, 0.14, rachen); fleck(stimm.weint, 3.0, (t) => wo(t) - 0.1, (t) => wo(t) - 0.95, 0.24, zahn); linie(stimm.weint, wo, 3.7, [0.3, 0.42, 0.3], lippe, 0.14, 20); linie(stimm.weint, wu, 3.7, [0.3, 0.45, 0.3], lippe, 0.14, 28);
    // autsch: zusammengebissene Zähne
    const a = (t) => mundY + 1.3 - 0.6 * t * t - 0.9 * t ** 8, b = (t) => mundY - 1.3 - 0.75 * t * t + 1.6 * t ** 8;
    fleck(stimm.autsch, 4.2, a, b, 0.14, zahn); linie(stimm.autsch, (t) => (a(t) + b(t)) / 2, 4, [0.09, 0.09], rachen, 0.18); for (const k of [-0.66, -0.33, 0, 0.33, 0.66]) { const q = [0, 0.5, 1].map((e) => { const x = k * 4.2 * mw, y = a(k) + (b(k) - a(k)) * e; return [x, y, flaeche(x, y) + 0.16]; }); schlauch(q, [0.06, 0.06], rachen, stimm.autsch, 4, 5); }
    linie(stimm.autsch, a, 4.2, [0.3, 0.42, 0.42, 0.3], lippe, 0.12, 24); linie(stimm.autsch, b, 4.2, [0.3, 0.45, 0.45, 0.3], lippe, 0.12, 24);
  }

  /* Rippen: ein gedrehtes Profil mit Längsrillen, für Mützen */
  const rippe = (prof, nR, tief, mat, rep) => { const m = 132, pos = [], uv = [], ix = []; prof.forEach(([r, y], i) => { for (let j = 0; j <= m; j++) { const a = j / m * 6.28319, k = r * (1 + tief * Math.cos(a * nR) * Math.min(1, r / 6)); pos.push(Math.cos(a) * k * 1.02, y, Math.sin(a) * k * 1.0); uv.push(j / m * rep, i / (prof.length - 1) * rep / 7); } }); for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(ix); q.computeVertexNormals(); return add(kopf, q, mat, 0, 0.9, -0.6); };
  /* Pelzbommel und Pelzbesatz: weiche weisse Büschel */
  const flausch = new THREE.ConeGeometry(0.5, 2.2, 4, 1, true).translate(0, 0.9, 0);
  const pelzband = (p, pts, r, n) => { const c = new THREE.CatmullRomCurve3(pts), l = [], N = V(0, 0, 0), up = V(0, 1, 0); for (let i = 0; i < n; i++) { const t = rnd(), o = c.getPointAt(t), T = c.getTangentAt(t); N.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5); N.addScaledVector(T, -N.dot(T)).normalize(); l.push({ p: o.clone().addScaledVector(N, r * 0.8), d: N.clone().addScaledVector(T, (rnd() - 0.5) * 1.4).addScaledVector(up, -0.3), s: 0.7 + rnd() * 0.5, w: 1.1 }); } buschel(p, flausch, l, haarM, ['#d8d0c4', '#ffffff']); };
  const ohren = [];
  if (A) {
    /* ---------- Tiere: Fell aus Büscheln, Ohren, Geweih, Schnurrhaare ---------- */
    const fg = new THREE.ConeGeometry(0.62, 2.9, 4, 1, true).translate(0, 1.05, 0), l = [], n = 3000;
    for (let i = 0; i < n; i++) {
      const v = 1 - 2 * (i + 0.5) / n, a = i * 2.39996, q = Math.sqrt(1 - v * v), x = Math.cos(a) * q * W * kiefer(v), y = v * H, w = Math.sin(a) * q, z = w > 0 ? gesicht(x, y) : w * D;
      if (w < -0.75) continue;
      const da = Math.hypot(Math.abs(x) - AX, y - AY), dm = Math.hypot(x / 6.6, (y - mundY - 1.6) / 5.4);
      if (w > 0.1 && (da < RA * 1.12 || dm < 1)) continue;
      const N = V(x / W / W, y / H / H, (w > 0 ? 0.9 : w) / D).normalize(), t = V(x * 0.09, y > 0 ? 0.5 : -0.75, -0.55), k = t.dot(N); t.addScaledVector(N, -k).normalize().addScaledVector(N, 0.42);
      t.x += (rnd() - 0.5) * 0.35; t.y += (rnd() - 0.5) * 0.35;
      const nah = w > 0.1 ? Math.min(1, 0.42 + 0.22 * Math.min(da - RA, (dm - 1) * 6)) : 1, seit = Math.abs(x) > W * 0.72 && y < 1 && y > -9 ? A.buschig * 1.25 : A.buschig;
      l.push({ p: V(x, y, z).addScaledVector(N, -0.35), d: t, s: Math.max(0.3, nah * seit * (0.75 + rnd() * 0.5)), w: 0.75 + 0.5 * nah, c: fellFarbe(new THREE.Color(), x, y, w > 0 ? z : -2) });
    }
    if (A.ohr !== 'lang' && !A.geweih) for (let i = 0; i < 26; i++) l.push({ p: V((rnd() - 0.5) * 3, H - 0.8, 2 + rnd() * 3), d: V((rnd() - 0.5) * 0.9, 1, 0.5), s: 1.2, w: 1, c: F1.clone() });      // Schopf
    buschel(kopf, fg, l, haarM, ['#fff', '#fff']);
    const fell = fellM(A.fell), innen = fellM(A.rosa ? '#eba8a4' : A.hell), aussen = fellM(wer === 'fuchs' ? '#8c3412' : A.fell);
    for (const s of [-1, 1]) {
      const o = new THREE.Group(), saum = []; kopf.add(o); let grund = [0, 0, 0];
      const zupf = (pts, L, f) => { for (const [x, y, z] of pts) for (let i = 0; i < 5; i++) saum.push({ p: V(x + (rnd() - 0.5), y + (rnd() - 0.5), z + (rnd() - 0.5) * 0.6), d: V(s * 0.3 + (rnd() - 0.5) * 0.7, 1, (rnd() - 0.5) * 0.6), s: L * (0.7 + rnd() * 0.5), w: 0.8, c: f }); };
      if (A.ohr === 'spitz') { o.position.set(s * 7.6, H * 0.66, -1.5); grund = [0.1, 0, -s * 0.3]; const h = wer === 'fuchs' ? 11.5 : 8.6; schlauch([[0, -2, 0], [0, h * 0.4, 0], [s * 0.6, h, 0.2]], [4.6, 4.1, 2.5, 0.5], aussen, o, 14, 18, 0, 0.4, true); schlauch([[0, -0.5, 1.0], [0, h * 0.4, 1.25], [s * 0.5, h * 0.82, 0.8]], [3.0, 2.6, 1.4, 0.3], innen, o, 12, 14, 0, 0.3, true); zupf([[-1.6, 0.4, 1.8], [0, 0.2, 2.1], [1.6, 0.4, 1.8]], 1.7, F2); }
      else if (A.ohr === 'rund') { o.position.set(s * 9.2, H * 0.72, -1); grund = [0, -s * 0.15, -s * 0.35]; kugel(o, fell, 0, 1.6, 0, 4.3, 4.3, 2); kugel(o, fellM(A.hell), 0, 1.6, 1.15, 2.8, 2.8, 1.3); for (let i = 0; i < 80; i++) { const a = rnd() * 3.9 - 0.4; saum.push({ p: V(Math.cos(a) * 3.8, 1.6 + Math.sin(a) * 3.8, (rnd() - 0.6) * 2), d: V(Math.cos(a), Math.sin(a), (rnd() - 0.5) * 0.7), s: 0.75, w: 1, c: F1 }); } }
      else if (A.ohr === 'lang') { o.position.set(s * 4.6, H * 0.8, -1.5); grund = [-0.12, 0, -s * 0.2]; const kn = s > 0 ? [[0, -2, 0], [0.6, 6, 0], [2.4, 11.5, 0.6], [6.4, 12.4, 2.6], [8.6, 8.4, 3.8]] : [[0, -2, 0], [-0.4, 6, 0], [-1.2, 12, 0], [-2.2, 18, 0.4]]; schlauch(kn, [2.2, 2.9, 3.2, 2.6, 0.9], fell, o, 26, 18, 0, 0.42, true); schlauch(kn.map(([x, y, z], i) => [x * 0.99, y + (i === 0 ? 1.5 : i === kn.length - 1 ? (s > 0 ? 1.6 : -1.6) : 0), z + 0.85]), [1.2, 1.9, 2.1, 1.7, 0.5], innen, o, 24, 14, 0, 0.32, true); zupf([[-1.2, 0.3, 1.4], [1.2, 0.3, 1.4]], 1.3, F2); }
      else { o.position.set(s * 10, H * 0.36, -2); grund = [0, -s * 0.25, s * 0.05]; schlauch([[-s * 1.5, 0, 0], [s * 3.4, 0.9, 0.2], [s * 8.4, -0.6, 0.6]], [1.5, 2.9, 2.5, 0.5], fell, o, 14, 16, 0, 0.45, true); schlauch([[0, 0, 0.95], [s * 3.4, 0.8, 1.2], [s * 7.2, -0.3, 1.1]], [0.8, 1.8, 1.5, 0.3], innen, o, 12, 12, 0, 0.35, true); }
      if (saum.length) buschel(o, fg, saum, haarM, ['#fff', '#fff']);
      ohren.push({ o, s, grund });
      if (A.geweih) { const hm = phys({ color: '#7b5535', roughness: 0.55, clearcoat: 0.2 }), z0 = -1.5; schlauch([[s * 3.6, H * 0.86, z0], [s * 6.4, H + 4.5, z0 - 1], [s * 10.6, H + 7.2, z0 - 0.6], [s * 12.2, H + 11.6, z0 + 1]], [1.15, 1, 0.85, 0.45], hm, kopf, 24, 10); schlauch([[s * 5.6, H + 3, z0 - 0.8], [s * 5, H + 5.8, z0 + 2], [s * 5.2, H + 7.8, z0 + 3]], [0.8, 0.65, 0.35], hm, kopf, 12, 8); schlauch([[s * 9.4, H + 6.4, z0 - 0.8], [s * 8.8, H + 9.4, z0 - 0.6], [s * 8.2, H + 11.8, z0 + 0.4]], [0.75, 0.6, 0.35], hm, kopf, 12, 8); schlauch([[s * 11, H + 7.8, z0 - 0.4], [s * 13.6, H + 8.4, z0 + 0.4], [s * 15.4, H + 10, z0 + 1]], [0.7, 0.55, 0.32], hm, kopf, 12, 8); }
      if (A.bart) for (const [y, dy] of [[-3.6, 1.2], [-4.5, 0], [-5.3, -1.3]]) { const z = gesicht(3.4, y); schlauch([[s * 3.2, y, z], [s * 8.4, y + dy * 0.8, z + 0.6], [s * 13.6, y + dy * 1.7 - 0.5, z - 2.4]], [0.1, 0.08, 0.03], phys({ color: '#fdf8f0', roughness: 0.4 }), kopf, 12, 4).castShadow = false; }
    }
  } else if (fr) {
    /* ---------- Frida: Lockenkopf, Haarband, Brille, Ohrringe ---------- */
    const hc = V(0, 3.2, -4.6), hr = V(16.6, 16, 13);
    const basis = phys({ color: '#1c0b07', roughness: 0.9 }); kugel(kopf, basis, hc.x, hc.y, hc.z, hr.x, hr.y, hr.z, 36);
    for (const s of [-1, 1]) kugel(kopf, basis, s * 11.5, -9.5, -4.5, 6.5, 7.5, 7);
    class Helix extends THREE.Curve { getPoint(t, o = V(0, 0, 0)) { const a = t * 13, r = 1.15 * (1 - 0.35 * t); return o.set(Math.cos(a) * r, t * 5 - 1, Math.sin(a) * r); } }
    const lock = new THREE.TubeGeometry(new Helix(), 15, 0.52, 3), l = [];
    const setz = (c, r, n, test) => { for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, a = i * 2.39996, q = Math.sqrt(1 - y * y), N = V(Math.cos(a) * q, y, Math.sin(a) * q), P = V(c.x + N.x * r.x, c.y + N.y * r.y, c.z + N.z * r.z); if (!test(P)) continue; const d = N.clone().multiplyScalar(0.55).add(V((rnd() - 0.5) * 1.5, -0.5 + (rnd() - 0.5) * 0.8, (rnd() - 0.5) * 1.5)); l.push({ p: P, d, s: 0.8 + rnd() * 0.5, w: 0.9 + rnd() * 0.5 }); } };
    const frei = (P) => !(P.z > 0 && Math.abs(P.x) < 12.2 && P.y < 13.2 - Math.abs(P.x) * 0.1) && P.z > -13;
    setz(hc, hr, 460, frei); for (const s of [-1, 1]) setz(V(s * 11.8, -9.5, -4.5), V(6.5, 7.5, 7), 110, (P) => Math.abs(P.x) > 9.6 && P.z > -11);
    buschel(kopf, lock, l, haarM, ['#1d0b07', '#54281a']);
    const band = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI, x = 12.1 * Math.cos(a), y = 0.6 + 10.9 * Math.sin(a); band.push([x, y, -1.5 + 10.6 * Math.sin(a) ** 0.8]); }
    schlauch(band, [1.1, 1.5, 1.6, 1.5, 1.1], team, kopf, 40, 12, 2.6, 0.75);
    const zg = gesicht(4.6, 1.7) + 2.9;
    for (const s of [-1, 1]) { const o = add(kopf, new THREE.TorusGeometry(4.35, 0.32, 10, 48), gold, s * 4.75, 1.5, zg); o.rotation.y = s * 0.12; schlauch([[s * 9.05, 2.3, zg - 0.6], [s * 11.4, 2.2, zg - 5], [s * 11.9, 1.6, -1]], [0.24, 0.24], gold, kopf, 16, 8);
      const ri = add(kopf, new THREE.TorusGeometry(1.5, 0.36, 10, 28), gold, s * 11.6, -5, 0.6); ri.rotation.y = s * 0.5; }
    schlauch([[-0.55, 2.1, zg], [0, 2.7, zg + 0.25], [0.55, 2.1, zg]], [0.28, 0.28], gold, kopf, 8, 8);
    const sp = std({ color: '#6b341c', roughness: 0.8 }); for (const [x, y] of [[5.4, -3], [6.6, -2.4], [7.3, -3.7], [6, -4.2], [4.6, -3.9]]) for (const s of [-1, 1]) { const o = kugel(kopf, sp, s * x + rnd() * 0.3, y + rnd() * 0.3, gesicht(x, y) + 0.02, 0.2, 0.2, 0.08, 8); o.castShadow = false; }
  } else {
    /* ---------- Oskar: Bart aus Strähnen, Strickmütze mit Bommel ---------- */
    kugel(kopf, phys({ color: sa ? '#b9b0a4' : '#7e3412', roughness: 0.95 }), bartC.x, bartC.y, bartC.z, bartR.x, bartR.y, bartR.z, 40);
    const g = new THREE.ConeGeometry(0.8, 5.4, 4, sa ? 3 : 5).translate(0, 2.3, 0), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); const f = Math.min(1, 0.2 + Math.max(0, y + 0.4) * 0.65); P.setX(i, P.getX(i) * f + 0.045 * y * y); P.setZ(i, P.getZ(i) * 0.75 * f); } g.computeVertexNormals();
    const l = [], n = 1300, nah = { ruhig: [], zielt: [], autsch: [], jubelt: [], staunt: [], weint: [] };
    for (let i = 0; i < n; i++) {
      const y = 1 - 2 * (i + 0.5) / n, a = i * 2.39996, q = Math.sqrt(1 - y * y), N = V(Math.cos(a) * q, y, Math.sin(a) * q), p = V(bartC.x + N.x * bartR.x, bartC.y + N.y * bartR.y, bartC.z + N.z * bartR.z);
      if (p.z < -5 || (p.z > 0 && p.z < gesicht(p.x, p.y) - 0.6 && p.y > -13)) continue;
      const innen = (a, o, u) => p.z > 0 && (p.x / a) ** 2 + ((p.y - mundY) / (p.y > mundY ? o : u)) ** 2 < 1, zone = innen(6.2, 6, 4.4);
      const t = V(-N.x * 0.15, -1, 0.05), k = t.dot(N); t.addScaledVector(N, -k * 0.8).addScaledVector(N, 0.2); t.x += (rnd() - 0.5) * 0.3;
      const e = { p, d: t, s: 0.75 + rnd() * 0.45, w: 0.85 + rnd() * 0.4 };
      if (!zone) { l.push(e); continue; }
      if (!innen(4.6, 6, 1.3)) { nah.ruhig.push(e); nah.zielt.push(e); } if (!innen(5, 6, 2.5)) { nah.autsch.push(e); nah.weint.push(e); } if (!innen(4, 6, 3.4)) nah.staunt.push(e); if (!innen(5.6, 6, 4)) nah.jubelt.push(e);
    }
    for (const m of MOODS) if (nah[m].length) buschel(stimm[m], g, nah[m], haarM, haarig('#8d3a13', '#cc6a2c'));
    buschel(kopf, g, l, haarM, haarig('#8d3a13', '#cc6a2c'));
    const sb = []; for (const s of [-1, 1]) for (let i = 0; i < 120; i++) { const t = rnd(), x = 0.3 + t * 5.2, y = -4.5 - t * t * 1.5 + (rnd() - 0.5) * 2.0 * (1 - t * 0.5); sb.push({ p: V(s * x, y, flaeche(x, y) + 0.75 * (1 - t * 0.4)), d: V(s * 1, -0.32 - t * 0.35 + (t > 0.7 ? 0.6 : 0), 0.05), s: 0.62 + rnd() * 0.25, w: 0.9 }); }
    buschel(kopf, g, sb, haarM, haarig('#a0481a', '#dd7c3a'));
    // Koteletten bis unter die Mütze
    const kt = []; for (const s of [-1, 1]) for (let i = 0; i < 70; i++) { const y = 6 - rnd() * 9, x = W * Math.sqrt(1 - (y / H) ** 2) * 0.985; kt.push({ p: V(s * x, y, 0.5 + rnd() * 4.2 - (y > 0 ? 0.3 : 0)), d: V(s * 0.15, -1, 0.1), s: 0.6 }); } buschel(kopf, g, kt, haarM, haarig('#8d3a13', '#c4632a'));
    if (sa) {
      /* Zipfelmütze mit Pelzrand, der Zipfel fällt zur Seite; dazu eine kleine Lesebrille */
      const rot = samt('#b3161c'); rot.side = THREE.DoubleSide; const dom = []; for (let i = 0; i <= 14; i++) { const a = i / 14; dom.push([12.7 * (1 - a) ** 0.62 + 5.2 * a, 9 + 9.5 * a]); } rippe(dom, 7, 0.02, rot, 4);
      schlauch([[0.4, 18, -0.6], [3.4, 22.4, -1], [9.4, 22.6, -0.4], [14.2, 16.4, 1], [15.4, 10.4, 2]], [6.2, 5.2, 3.8, 2.6, 1.4], rot, kopf, 34, 22);
      const rand = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * 6.28319; rand.push(V(Math.cos(a) * 12.9, 10.4 + Math.sin(a) * -0.4, Math.sin(a) * 12.6 - 0.6)); } add(kopf, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rand), 60, 1.9, 10), pelz); pelzband(kopf, rand, 2.1, 850);
      const bo = V(15.6, 8, 2.2), bl = []; kugel(kopf, pelz, bo.x, bo.y, bo.z, 2.4, 2.4, 2.4); for (let i = 0; i < 260; i++) { const y = 1 - 2 * (i + 0.5) / 260, a = i * 2.39996, q = Math.sqrt(1 - y * y), N = V(Math.cos(a) * q, y, Math.sin(a) * q); bl.push({ p: bo.clone().addScaledVector(N, 1.9), d: N.add(V((rnd() - 0.5) * 0.6, (rnd() - 0.5) * 0.6, (rnd() - 0.5) * 0.6)), s: 0.8, w: 1.1 }); } buschel(kopf, flausch, bl, haarM, ['#d8d0c4', '#ffffff']);
      const zg = gesicht(4.6, -1) + 2.2; for (const s of [-1, 1]) { const o = add(kopf, new THREE.TorusGeometry(3.3, 0.22, 10, 40), gold, s * 4.3, -0.9, zg); o.scale.y = 0.8; schlauch([[s * 7.5, -0.4, zg - 0.3], [s * 11, 0.6, zg - 5], [s * 12, 1, -1]], [0.18, 0.18], gold, kopf, 14, 6); } schlauch([[-1, -0.7, zg], [0, -0.2, zg + 0.3], [1, -0.7, zg]], [0.2, 0.2], gold, kopf, 8, 6);
    } else {
    // Mütze: Kuppel und Umschlag mit Rippen
    const mu = new THREE.MeshPhysicalMaterial().copy(team); mu.side = THREE.DoubleSide; teamM.push(mu);
    const dom = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI / 2; dom.push([12.9 * Math.cos(a) ** 0.8 + 0.01, 9 + 12.2 * Math.sin(a)]); }
    rippe(dom, 26, 0.014, mu, 26);
    const um = []; for (let i = 0; i <= 14; i++) { const a = -Math.PI / 2 + i / 14 * Math.PI; um.push([12.3 + 1.7 * Math.cos(a) ** 0.6, 10.4 + 2.9 * Math.sin(a)]); }
    rippe(um, 44, 0.02, mu, 26);
    const pc = V(0, 24.4, -0.6), pl = [], pg = new THREE.ConeGeometry(0.24, 4.3, 3, 1, true).translate(0, 2.1, 0), pm = phys({ color: '#fff', roughness: 1 }), pk = std({ color: '#fff', roughness: 1 }); hellM.push([pm, 0.72], [pk, 0.55]);
    for (let i = 0; i < 460; i++) { const y = 1 - 2 * (i + 0.5) / 460, a = i * 2.39996, q = Math.sqrt(1 - y * y), N = V(Math.cos(a) * q, y, Math.sin(a) * q); pl.push({ p: pc.clone(), d: N.add(V((rnd() - 0.5) * 0.25, (rnd() - 0.5) * 0.25, (rnd() - 0.5) * 0.25)), s: 0.92 + rnd() * 0.16, w: 1.5 }); }
    kugel(kopf, pk, pc.x, pc.y, pc.z, 3, 3, 3); buschel(kopf, pg, pl, pm, ['#c8c8c8', '#ffffff']);
    }
  }

  /* ---------- Rumpf ---------- */
  schlauch([[0, 26, -12], [0, 32, -11], [0, 38, -10]], [6, 5.4, 5.6], haut, rumpf, 8, 24);
  {
    const pr = [[-26, 17, 11], [-8, 17.5, 11.5], [6, 18, 12], [15, 18.8, 12], [21, 18.6, 11], [25, 16.5, 9.6], [28, 12.5, 8.4], [30, 8.8, 7.6], [31.3, 6.4, 6.4]].map((p) => V(...p)), k = A ? (wer === 'baer' ? 1.12 : 1) : fr ? 0.98 : sa ? 1.22 : 1.1;
    const c = new THREE.CatmullRomCurve3(pr), n = 40, m = 72, pos = [], uv = [], ix = []; let L = 0, last = null;
    for (let i = 0; i <= n; i++) { const p = c.getPoint(i / n); if (last) L += last.distanceTo(p); last = p; for (let j = 0; j <= m; j++) { const a = j / m * 6.28319 - Math.PI / 2, C = Math.cos(a), S = Math.sin(a), e = 0.86; pos.push(Math.sign(C) * Math.abs(C) ** e * p.y * k, p.x, -12 + Math.sign(S) * Math.abs(S) ** e * p.z * k); uv.push(j / m * (gestrickt ? 21 : 10), L / (gestrickt ? 4.8 : 10)); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); add(rumpf, g, brust);
    const vorne = (x, y) => { let best = 12; for (let i = 0; i <= 60; i++) { const p = c.getPoint(i / 60); if (Math.abs(p.x - y) < 0.7) { const q = Math.min(0.999, Math.abs(x) / (p.y * k)); best = p.z * k * (1 - q ** (2 / 0.86)) ** (0.86 / 2); } } return -12 + best; };
    if (A || sa) {
      // Schal in der Farbe der eigenen Steine, ein Ende hängt vorn herunter
      const sch = strick(farbe, 14, 1.4); teamM.push(sch); const hy = sa ? 31.5 : 32; for (const [y, r, d, ry] of [[hy - 1.6, 8.6 * Math.sqrt(k), 2.5, 0.1], [hy + 1.7, 7.9 * Math.sqrt(k), 2.3, -0.12]]) { const o = add(rumpf, new THREE.TorusGeometry(r, d, 14, 52).rotateX(Math.PI / 2), sch, 0, y, -10.6); o.rotation.z = ry; }
      const e = strick(farbe, 1, 1); teamM.push(e); const q = []; for (const y of [30, 26, 21, 15, 9.5]) { const x = -5.6 - (30 - y) * 0.09; q.push([x, y, vorne(x, y) + (y > 28 ? 2.2 : 1.25)]); } schlauch(q, [2.6, 2.9, 3, 3.1], e, rumpf, 24, 16, 4.8, 0.34);
      const fr2 = []; for (let i = 0; i < 26; i++) fr2.push({ p: V(-7.4 + (i / 25 - 0.5) * 5, 8.4, vorne(-7.4, 8.4) + 1.1 + (i % 2) * 0.5), d: V((rnd() - 0.5) * 0.25, -1, 0.1), s: 1.1, w: 0.6 }); const fm = phys({ color: farbe, roughness: 0.95 }); teamM.push(fm); buschel(rumpf, new THREE.ConeGeometry(0.42, 2.6, 5).translate(0, 1.2, 0), fr2, fm, ['#c8c8c8', '#ffffff']);
      if (sa) {                                                     // Pelzleiste, Gürtel mit Schnalle
        const v = []; for (const y of [-8, 0, 8, 16, 23, 28]) v.push(V(0, y, vorne(0, y) + 0.5)); pelzband(rumpf, v, 1.7, 480); schlauch(v.map((p) => p.toArray()), [1.7, 1.7], pelz, rumpf, 20, 12, 0, 0.7);
        const g2r = [], yb = 5.4; for (let j = 0; j < 40; j++) { const a = j / 40 * 6.28319, C = Math.cos(a), S = Math.sin(a), pp = pr.find((q) => q.x >= yb); g2r.push(V(Math.sign(C) * Math.abs(C) ** 0.86 * (pp.y * k + 0.5), 0, -12 + Math.sign(S) * Math.abs(S) ** 0.86 * (pp.z * k + 0.9))); }
        const gu = add(rumpf, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(g2r, true), 80, 0.8, 8, true), phys({ color: '#17100d', roughness: 0.4, clearcoat: 0.5 }), 0, yb, 0); gu.scale.y = 2.3; const sn = add(rumpf, new THREE.TorusGeometry(2.5, 0.42, 8, 4), gold, 0, yb, vorne(0, yb) + 2.3); sn.rotation.z = 0.785;
      }
    } else if (fr) { for (const [y, r, d] of [[30.2, 7.6, 2.1], [33, 6.9, 1.9]]) { const o = add(rumpf, new THREE.TorusGeometry(r, d, 14, 48).rotateX(Math.PI / 2), strick('#e0a02c', 12, 3), 0, y, -11.4); o.scale.y = 1.05; } }
    else {
      const leder = phys({ color: '#5e2f16', roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4 });
      for (const s of [-1, 1]) { const q = []; for (const y of [-6, 2, 10, 17, 22, 25.5, 28]) { const x = s * (y > 22 ? 9.6 : 9 + 0.03 * (22 - y)); q.push([x, y + (y > 25 ? 0.5 : 0), vorne(x, y) + 0.25]); } const o = schlauch(q, [1.5, 1.5], leder, rumpf, 36, 12); o.scale.z = 1; add(rumpf, new THREE.TorusGeometry(1.5, 0.24, 8, 4), gold, s * 9.2, 13, vorne(9.2, 13) + 1.7).rotation.z = 0.785;
        const kr = schlauch([[s * 7.4, 32.5, -14], [s * 7.6, 31.6, -8], [s * 4, 29.4, -2.6], [s * 1.2, 26.6, -1.2]], [1.3, 1.7, 1.9, 0.6], stoff, rumpf, 20, 12, 10, 0.55); kr.castShadow = true; }
      for (const y of [3, 9, 15, 21]) { const o = add(rumpf, new THREE.CylinderGeometry(0.62, 0.62, 0.3, 16).rotateX(Math.PI / 2), phys({ color: '#efe0bd', roughness: 0.3, clearcoat: 0.6 }), 0, y, vorne(0, y) + 0.12); o.castShadow = false; }
    }
  }

  /* ---------- Schwanz: ragt hinter der Schulter hervor und schwingt ---------- */
  let schwanz = null;
  if (A && A.schwanz) {
    schwanz = new THREE.Group(); schwanz.position.set(17, -6, -24); group.add(schwanz); const fu = wer === 'fuchs', pts = fu ? [[0, 0, 0], [7, 10, -2], [10, 22, -2], [7, 34, 0]] : [[0, 0, 0], [6, 12, -2], [7, 26, -2], [2, 34, 0], [4, 40, 1]], c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), l = [];
    schlauch(pts, fu ? [2.5, 5, 5.6, 3.6, 0.8] : [2, 2.1, 2, 1.8, 1.2], fellM(A.fell), schwanz, 30, 16);
    for (let i = 0; i < (fu ? 900 : 620); i++) { const t = rnd(), o = c.getPointAt(t), T = c.getTangentAt(t), N = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5); N.addScaledVector(T, -N.dot(T)).normalize(); const r = fu ? 5.4 * Math.sin(Math.min(1, t * 1.15 + 0.12) * 2.9) ** 0.7 || 1 : 1.9; l.push({ p: o.addScaledVector(N, r * 0.85), d: T.clone().multiplyScalar(0.9).add(N), s: fu ? 1.7 : 0.8, w: 1.2, c: fu && t > 0.74 ? F2 : !fu && Math.sin(t * 34) > 0.35 ? F3 : F1 }); }
    buschel(schwanz, new THREE.ConeGeometry(0.62, 2.9, 4, 1, true).translate(0, 1.05, 0), l, haarM, ['#fff', '#fff']);
  }

  /* ---------- Hände: ein Netz mit Gelenken, Finger nach +z, Handrücken nach oben ---------- */
  const handM = A ? fellM(A.pfote) : sa ? phys({ color: '#f1ece2', roughness: 0.8, sheen: 0.6, sheenColor: new THREE.Color('#fff') }) : haut, balM = phys({ color: A && A.rosa ? '#e79a98' : '#3a201a', roughness: 0.6 }), FD = A ? 1.24 : sa ? 1.12 : 1;      // Pfoten und Handschuhe sind dicker
  const nagelM = phys({ color: fr ? '#d39a7a' : '#f3c4a8', roughness: 0.3, clearcoat: 0.6 }), HK = A ? 1 : fr ? 0.92 : 1.05;
  const FING = [[-2.75, 0.88, 0.86], [-0.95, 0.96, 1], [0.95, 0.97, 1], [2.75, 0.92, 0.84]];      // x, Dicke, Länge; Reihenfolge von links nach rechts
  const GLIED = A ? [3.2, 2.15, 1.6] : [3.5, 2.4, 1.9];
  /* Eine Haltung je Hand: für kleinen Finger, Ringfinger, Mittelfinger, Zeigefinger [Spreizung, Grund-, Mittel-, Endgelenk], dann Daumen [seitlich, tief, beugen, beugen] */
  const HALTUNG = {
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
  const HTEIL = new THREE.Vector3(), QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), EU = new THREE.Euler();
  function baueHand(s) {                                             // s: +1 Daumen bei +x, -1 bei -x
    const bones = [new THREE.Bone()], pos = [], nor = [], ix = [], si = [], sw = [], M = new THREE.Matrix4(), v = V(0, 0, 0), N = new THREE.Matrix3();
    const teil = (geo, m, b) => { const g = geo.attributes, base = pos.length / 3; N.getNormalMatrix(m); for (let i = 0; i < g.position.count; i++) { v.fromBufferAttribute(g.position, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(g.normal, i).applyMatrix3(N).normalize(); nor.push(v.x, v.y, v.z); si.push(b, 0, 0, 0); sw.push(1, 0, 0, 0); } for (let i = 0; i < geo.index.count; i++) ix.push(base + geo.index.getX(i)); };
    const mat = (x, y, z, a = 1, b = 1, c = 1, rx = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), V(a, b, c));
    teil(new THREE.SphereGeometry(1, 20, 14), mat(0, 0, 3.4, 3.75, 1.6, 4.2), 0);
    teil(new THREE.CapsuleGeometry(2.3, 5, 5, 14), mat(0, -0.1, -2.2, 1, 1, 0.78, Math.PI / 2), 0);
    teil(new THREE.SphereGeometry(1, 12, 8), mat(s * 2.3, -0.5, 1.8, 1.7, 1.35, 2.5), 0);
    const finger = [], enden = [];
    const reihe = (x, y, z, r, L, p) => { const f = []; let eltern = bones[0], off = V(x, y, z); L.forEach((l, i) => { const b = new THREE.Bone(); b.position.copy(off); eltern.add(b); bones.push(b); f.push(b); const q = r * (1 - 0.07 * i); teil(new THREE.CapsuleGeometry(q, l, 4, 10), mat(0, 0, l / 2, 1, 1, 1, Math.PI / 2), bones.length - 1); eltern = b; off = V(0, 0, l); }); finger.push(f); const e = new THREE.Object3D(); e.position.copy(off); eltern.add(e); enden.push(e); return p; };
    FING.forEach(([x, r, l]) => reihe(s * x, 0.1, 5.7, r * FD, GLIED.map((g) => g * l)));
    reihe(s * 2.6, -0.5, 2.2, 1.12 * (FD * 0.4 + 0.6), [3.2, 2.5, 1.6]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(ix);
    // Alle Teile sind im Raum ihres Knochens gebaut: die Umkehrmatrizen sind darum die Einheitsmatrix
    const m = new THREE.SkinnedMesh(g, handM); m.add(bones[0]); m.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), new THREE.Matrix4());
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.scale.setScalar(HK); group.add(m);
    if (A) { const b = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), balM); b.scale.set(2.4, 0.7, 2); b.position.set(0, -1.2, 3); bones[0].add(b); for (let i = 0; i < 4; i++) { const q = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), balM); q.scale.set(0.8, 0.45, 0.95); q.position.set(0, -FING[i][1] * FD * 0.72, GLIED[2] * FING[i][2] * 0.75); finger[i][2].add(q); } }
    else if (!sa) for (let i = 0; i < 4; i++) { const nl = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), nagelM); nl.scale.set(0.55, 0.26, 0.72); nl.position.set(0, FING[i][1] * 0.72, GLIED[2] * FING[i][2] * 0.95); finger[i][2].add(nl); }
    const w = HALTUNG.ruhe.map((q) => q.slice());
    function form(ziel, k) {
      ziel.forEach((q, i) => q.forEach((a, j) => { w[i][j] += (a - w[i][j]) * k; }));
      for (let i = 0; i < 4; i++) { finger[i][0].rotation.set(w[i][1], s * w[i][0], 0, 'YXZ'); finger[i][1].rotation.x = w[i][2]; finger[i][2].rotation.x = w[i][3]; }
      finger[4][0].rotation.set(w[4][1], s * w[4][0], 0, 'YXZ'); finger[4][1].rotation.y = s * w[4][2]; finger[4][2].rotation.y = s * w[4][3];
    }
    form(HALTUNG.ruhe, 1);
    // Ort eines Punkts am Zeigefinger im Raum der Hand, für eine Haltung ausgerechnet
    function spitze(h, glieder = 3) { const q = h[3], [x, , l] = FING[3], o = V(s * x, 0.1, 5.7); let a = 0; const d = V(0, 0, 0); for (let i = 0; i < glieder; i++) { a += q[i + 1]; d.set(0, -Math.sin(a), Math.cos(a)).applyAxisAngle(UPY, s * q[0]); o.addScaledVector(d, GLIED[i] * l); } return o.multiplyScalar(HK); }
    return { m, form, spitze };
  }

  /* ---------- Arme: zwei Glieder, der Ellbogen ergibt sich ---------- */
  const AB = A ? 1 : fr ? 0.92 : sa ? 1.14 : 1.06, L1 = 25.5, L2 = 22.5;
  function baueArm(s) {                                              // s: -1 links im Bild (rechter Arm der Figur)
    const teil = (rad, L) => { const g = new THREE.Group(); group.add(g); schlauch([[0, 0, 0], [0, L * 0.5, 0], [0, L, 0]], rad.map((r) => r * AB), stoff, g, 14, 18, gestrickt ? 4.8 : 10); return g; };
    const ober = teil([6.1, 5.6, 4.9], L1), unter = teil([4.9, 4.3, 3.6], L2), hand = baueHand(-s);
    schlauch([[0, L2 - 1.6, 0], [0, L2 + 0.2, 0], [0, L2 + 1.8, 0]], [3.8 * AB, 4 * AB, 3.7 * AB], A ? strick(A.wolle2, 8, 1) : fr ? strick('#e0a02c', 8, 1) : sa ? pelz : stoff, unter, 5, 18, gestrickt ? 0 : 10);
    if (sa) pelzband(unter, [V(0, L2 - 2, 0), V(0, L2 + 1.8, 0)], 4.7, 260);
    return { s, ober, unter, hand, p: V(s * 12.5, 3.6, 13), q: new THREE.Quaternion(), pol: V(s, -0.2, -0.3), frei: true, E: V(0, 0, 0) };
  }
  const arme = [baueArm(-1), baueArm(1)], SCH = V(0, 0, 0), HG = V(0, 0, 0), DI = V(0, 0, 0), PO = V(0, 0, 0);
  function stelleArm(a) {
    SCH.set(a.s * 14.4 * (A ? 1 : fr ? 0.96 : sa ? 1.16 : 1.08), 21.6, -12).applyEuler(rumpf.rotation).add(rumpf.position);
    a.hand.m.position.copy(a.p); a.hand.m.quaternion.copy(a.q);
    HG.set(0, 0, -4.4 * HK).applyQuaternion(a.q).add(a.p);           // hier steckt die Hand im Ärmel
    DI.copy(HG).sub(SCH); let d = DI.length(); const k = Math.max(1, d / ((L1 + L2) * 0.985)), l1 = L1 * k, l2 = L2 * k; DI.divideScalar(d); d = Math.max(d, Math.abs(l1 - l2) + 0.5);
    const e = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - e * e));
    PO.copy(a.pol).addScaledVector(DI, -a.pol.dot(DI)).normalize(); a.E.copy(SCH).addScaledVector(DI, e).addScaledVector(PO, h);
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

  /* ---------- Tränen und Schweissperle ---------- */
  const nass = phys({ color: '#bfe4ff', roughness: 0.05, transparent: true, opacity: 0.8, clearcoat: 1, envMapIntensity: 2 }), tropfG = new THREE.LatheGeometry([[0, 1.5], [0.18, 1.0], [0.55, 0.2], [0.62, -0.2], [0.42, -0.6], [0, -0.75]].map((p) => new THREE.Vector2(...p)), 12);
  const tropfen = []; for (let i = 0; i < 6; i++) { const m = add(kopf, tropfG, nass); m.castShadow = false; m.visible = false; tropfen.push(m); }

  /* ---------- Bewegung ---------- */
  const LID = { ruhig: [-0.62, 0.62], zielt: [-0.32, 0.4], jubelt: [-0.34, -0.36], autsch: [-1.0, 0.95], winkt: [-0.7, 0.6], klatscht: [-0.34, -0.36], staunt: [-1.05, 0.95], verlegen: [-0.34, -0.36], weint: [0.3, 0.28] };
  const KOPF = { ruhig: [0, 0, 0], zielt: [0.1, 0.16, 0.1], jubelt: [-0.03, -0.1, 0], autsch: [-0.04, 0, -0.09], winkt: [0, -0.04, 0.09], klatscht: [0.02, -0.05, 0], staunt: [-0.05, -0.06, 0], verlegen: [0, 0.06, -0.12], weint: [0.08, 0.2, 0] };
  if (A) for (const m of ['ruhig', 'winkt']) LID[m] = [-0.86, 0.8];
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
    const b = (t + (fr ? 0 : 1.7)) % 4.3, zu = L[1] < 0.3 ? 0 : b < 0.16 ? Math.sin(b / 0.16 * Math.PI) : 0;
    for (const a of augen) {
      const wink = mood === 'zielt' && a.s > 0, o = wink ? 0.16 : L[0], u = wink ? 0.14 : L[1]; a.o += (o - a.o) * k; a.u += (u - a.u) * k;
      a.oben.rotation.x = a.o + (a.u + 0.03 - a.o) * zu; a.unten.rotation.x = a.u; a.gl.visible = a.u - a.oben.rotation.x > 0.55;
      a.ball.rotation.set(-st.gy * 0.65, st.gx * 0.55, 0);
    }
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
      if (mood === 'weint') { const u = (T * 1.1 + i * 0.17 + (i % 2) * 0.09) % 1, s = i % 2 ? 1 : -1, x = AX + 0.35 + u * 2.6, y = -0.8 - u * 11; m.visible = T > 0.25; m.position.set(s * x, y, flaeche(x, Math.max(-10, y)) + 0.7); m.scale.setScalar(0.75 + 0.3 * Math.sin(u * 3)); }
      else if (mood === 'verlegen' && i === 0) { m.visible = true; m.position.set(-W * 0.8, 5.5 - Math.min(1, T * 0.5) * 3.5, gesicht(W * 0.8, 4) + 1); m.scale.setScalar(1.15); }
    });
    return unruhig || st.g > 0.01 && st.g < 0.99;
  }
  /* Haarband oder Mütze in der Farbe der eigenen Steine */
  function setFarbe(c) { const f = new THREE.Color(c); for (const m of teamM) { m.color.copy(f); m.sheenColor.copy(f).lerp(new THREE.Color('#fff'), 0.4); } for (const [m, k] of hellM) m.color.copy(f).lerp(new THREE.Color('#fff'), k); }
  setFarbe(farbe); setMood('ruhig'); update(0, null, true);
  return { group, setMood, setGreif, setUmsehen, setFarbe, update, get mood() { return mood; }, kopf, arme };
}
