"""Der Weihnachtsmann. Kopfteile liegen im Raum des Kopfs, der Rumpf im Raum der Figur (Ursprung: Tischkante)."""
from hand import *
HA, WA, NA, WS = farbe('#eab795'), farbe('#e2725c'), farbe('#dd7a62'), farbe('#fbf7ef')
AUGE = dict(x=4.6, y=2.7, r=2.75); teile = {}; g = np.random.default_rng(7)
def kaemme(m, k): N = m['n']; k = k - N * (k * N).sum(1, keepdims=True); m['kamm'] = k / np.maximum(np.linalg.norm(k, axis=1, keepdims=True), 1e-3)
def strahl(f, pts, r, k=0.35, dreh=2.2, faeden=3, n=13, spitz=0.16):
    """Eine Locke aus mehreren umeinander gedrehten Strähnen."""
    p = kurve(pts, n); t = np.linspace(0, 1, n); T = np.gradient(p, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); u = np.cross(T, v(0.13, 0.2, 1)); u /= np.linalg.norm(u, axis=1, keepdims=True); w = np.cross(T, u)
    R = r * (np.minimum(1, 0.55 + t * 2.2) * (1 - t ** 2.6) + spitz * t); ph = g.random() * 6.28
    for i in range(faeden):
        a = ph + i * 6.283 / faeden + dreh * t; o = p + (u * np.cos(a)[:, None] + w * np.sin(a)[:, None] * 0.7) * (R * 0.52)[:, None]; f.strang(o, R * 0.62, k if i else 0.7, n=n)
def gesicht():
    f = Feld((-16, -16, -13), (16, 16, 18), 0.28); f.ell((0, 0.5, 0), (11.6, 12.6, 11)); f.ell((0, -5, 1.5), (10.4, 8, 9.6), 4)
    for s in (-1, 1):
        f.ell((s * 6.3, -2.2, 6.6), (4.0, 3.3, 3.9), 2.2); f.ell((s * AUGE['x'], AUGE['y'], 10.6), (3.4, 3.2, 2.4), 2, minus=True)
        f.strang([(s * 1.8, 6.0, 10.0), (s * 5, 7.0, 9.2), (s * 8.4, 5.4, 6.6)], [1.1, 1.4, 0.8], 2, n=8); f.strang([(s * 2.4, -0.4, 9.9), (s * 5, -0.7, 9.6), (s * 7.6, 0.4, 8)], [0.5, 0.8, 0.4], 1.2, n=8)
        f.ell((s * 11.6, 0.4, -1.2), (1.5, 3.2, 2.3), 0.8, dreh(0, s * 0.4, 0)); f.ell((s * 12.6, 0.6, -0.4), (0.8, 2.0, 1.4), 0.5, minus=True)
        f.ell((s * 2.0, -1.8, 11.3), (1.35, 1.15, 1.5), 0.7)
    f.strang([(0, 5, 9.8), (0, 2, 10.9), (0, -0.4, 12.2)], [1.0, 1.15, 1.6], 1.6, n=8); f.ell((0, -1.2, 12.7), (2.6, 2.3, 2.5), 0.9)
    m = f.netz(5500, 0.8); P = m['p']; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    c = misch(HA[None], WA, 0.95 * stufe(1.2, 0.1, np.hypot((x - 6.9) / 4.4, (y + 2.4) / 3.3)) * stufe(0, 4, z)); c = misch(c, NA, 0.85 * stufe(1.25, 0.6, np.linalg.norm((P - v(0, -1.2, 13.2)) / v(3.4, 2.9, 3.4), axis=1))); c = misch(c, WA, 0.4 * stufe(10.8, 12.2, x)); c = misch(c, farbe('#d99a7c'), 0.5 * stufe(4.4, 3.2, np.hypot(x - AUGE['x'], y - AUGE['y'])) * stufe(4, 7, z))
    m['c'] = c; teile['gesicht'] = m; gx = np.linspace(-14, 14, 57); return hoehen(f, gx, gx)
def haar(name, f, fein, grob, L, glatt=0.55):
    for n, z in ((name, fein), (name + 'F', grob)):
        m = f.netz(z, glatt); P = m['p']; m['c'] = misch(farbe('#e9e0d3')[None], WS, stufe(0.3, 0.95, m['ao'])); m['fell'] = np.full(len(P), L, F); kaemme(m, np.stack([P[:, 0] * 0.05, np.full(len(P), -1.0), np.zeros(len(P))], 1)); teile[n] = m
def bart():
    f = Feld((-17, -27, -11), (17, 9, 17), 0.27)
    f.ell((0, -10.5, 2.4), (10.4, 7.6, 7.6)); f.ell((0, -6.6, 13.6), (4.1, 2.4, 5.5), 1.2, minus=True)
    for s in (-1, 1): f.strang([(s * 11.0, 4.5, 0.6), (s * 11.4, -1.5, 1.6), (s * 10.2, -7.5, 3)], [1.3, 2.2, 3.0], 1.5, n=9)
    # vier Lagen Locken: hinten lang und aussen, vorne kürzer, die Spitzen rollen sich nach aussen
    for lage, (n, w0, y0, z0, L, r) in enumerate([(11, 1.45, -6.5, 1.5, 13.5, 2.3), (10, 1.2, -7.6, 5.0, 12.5, 2.15), (8, 0.92, -9.0, 8.0, 10.5, 1.95), (5, 0.52, -9.6, 9.8, 8.0, 1.7)]):
        for i in range(n):
            q = (i / (n - 1) * 2 - 1) * w0 + g.normal() * 0.03; s = 1 if q > 0 else -1; sx, cx = np.sin(q), np.cos(q); l = L * (1 - 0.28 * abs(q) / 1.45) * (0.93 + g.random() * 0.14); X = 10.6 * sx; a = v(X, y0 + (1 - cx) * 7.6, z0 * (0.35 + 0.65 * cx) + 0.4)
            d = v(sx * 0.62, -1, 0.12 * cx); d /= np.linalg.norm(d); aus = v(cx * s if abs(q) > 0.08 else g.choice([-1, 1]), -sx * s * 0.2, 0.25); welle = 1 if i % 2 else -1
            strahl(f, [a, a + d * l * 0.33 + aus * 0.9 * welle * 0.6 + v(0, 0, 0.9), a + d * l * 0.68 - aus * 0.7 * welle * 0.5 + v(0, 0, 0.6), a + d * l * 0.95 + aus * 1.0, a + d * l * 0.93 + aus * 2.5 + v(0, 0.9, 0.5)], r * (0.9 + g.random() * 0.2))
    for s in (-1, 1):
        for i in range(5): y = 4.2 - i * 2.4; a = v(s * 11.2, y, 1.2 + i * 0.35); strahl(f, [a, a + v(s * 1.4, -2.6, 0.5), a + v(s * 1.0, -5.2, 0.9), a + v(s * 2.5, -7.0, 0.3)], 1.45)
        for i in range(3): a = v(s * (4.6 + i * 1.9), -5.6 + i * 0.9, 9.6 - i * 1.4); strahl(f, [a, a + v(s * 1.0, -2.6, 0.7), a + v(s * 0.6, -5.4, 0.4), a + v(s * 1.9, -7.4, -0.2)], 1.5)
    haar('bart', f, 13000, 3000, 0.3)
def schnauzer():
    f = Feld((-16, -13, 3), (16, 4, 18), 0.2)
    for s in (-1, 1):
        for i, (dy, dz, L, r) in enumerate([(0.0, 0.7, 1.0, 1.5), (-0.9, 0.35, 0.86, 1.4), (0.7, 0.1, 0.92, 1.25), (-1.6, -0.1, 0.66, 1.2)]):
            strahl(f, [(s * 0.35, -3.7 + dy * 0.5, 12.0 + dz), (s * 3.0, -4.0 + dy, 12.0 + dz), (s * 6.2 * L, -5.7 + dy, 10.6 + dz), (s * 9.4 * L, -5.6 + dy * 0.8, 8.6 + dz), (s * 11.0 * L, -3.3 + dy * 0.7, 7.9 + dz), (s * 9.9 * L, -2.2 + dy * 0.7, 8.6 + dz)], r, dreh=3.0, n=16)
    haar('schnauzer', f, 5000, 1100, 0.2)
def braue():
    f = Feld((-3, -4, -3), (9, 4, 4), 0.17)
    # Büschel, die innen schmal beginnen und nach aussen hochschwingen
    for a, b, c, d, r in [((-0.9, -1.0, 0.1), (1.4, 0.3, 0.7), (3.8, 0.4, 0.3), (6.9, -0.9, -1.2), 0.95), ((-0.4, -0.5, 0), (1.6, 1.1, 0.4), (4.0, 1.2, -0.1), (6.7, -0.1, -1.4), 0.8), ((0.2, -1.1, 0.3), (2.0, -0.4, 0.8), (4.2, -0.6, 0.2), (6.2, -1.5, -1.0), 0.75)]:
        p = kurve([a, b, c, d], 14); t = np.linspace(0, 1, 14); f.strang(p, r * (0.35 + 0.65 * np.sin(np.minimum(1, t * 1.5) * 1.57)) * (1 - 0.85 * t ** 3), 0.35, n=14)
    haar('braue', f, 1500, 400, 0.14)
def haupthaar():
    f = Feld((-17, -16, -17), (17, 10, 6), 0.33); f.ell((0, -1, -4), (12.4, 11, 10.4))
    for i in range(19):
        q = (i / 18 * 2 - 1) * 1.95; a = v(12.0 * np.sin(q), 3.5 - 0.6 * (i % 2), -4.2 - 9.6 * np.cos(q)); o = v(np.sin(q), 0, -np.cos(q)); strahl(f, [a, a + o * 1.5 + v(0, -5, 0), a + o * 0.8 + v(0, -10, 0), a + o * 3.2 + v(0, -13.0, 0)], 2.1)
    haar('haar', f, 3500, 300, 0.3)
def muetze():
    f = Feld((-16, 9.2, -17), (24, 32, 15), 0.33)
    ach = [(0, 9, -0.8), (0, 13, -1.2), (1.2, 17.2, -2.0), (5.4, 21.0, -2.2), (11.6, 21.4, -1.0), (15.8, 17.2, 0.6), (17.4, 11.6, 2.0)]; f.strang(ach, [12.4, 11.6, 9.4, 6.6, 4.7, 3.2, 2.0], 0, n=34)
    P = f.punkte((slice(None),) * 3); p = kurve(ach, 60); D = np.empty(len(P), np.int32)
    for i in range(0, len(P), 200000): D[i:i + 200000] = (((P[i:i + 200000, None] - p[None]) ** 2).sum(2)).argmin(1)
    t = D / 59.0; q = P - p[D]; w = np.arctan2(q[:, 2], q[:, 0] + q[:, 1] * 0.6); innen = stufe(-0.2, 1, (q * v(0.6, -1, 0)).sum(1) / 6)          # Falten: quer in der Innenseite des Knicks, längs am Rand
    f.d += (0.38 * np.sin(t * 58 + 1.1 * np.sin(w * 2)) * stufe(0.3, 0.48, t) * stufe(0.95, 0.75, t) * (0.35 + 0.65 * innen) + 0.42 * np.sin(w * 11 + 2.4 * np.sin(w * 3 + 1)) * stufe(0.34, 0.08, t) + 0.3 * rausch(P, 0.22, 3)).reshape(f.d.shape)
    m = f.netz(6500, 0.8); m['c'] = misch(farbe('#52060c')[None], farbe('#970d17'), stufe(0.45, 1, m['ao'])); teile['muetze'] = m
    f = Feld((-19, 4, -19), (19, 17, 19), 0.36); a = np.linspace(0, 2 * np.pi, 41); f.strang(np.stack([12.3 * np.cos(a), 10.6 + 0.6 * np.sin(a) + 0.25 * np.sin(5 * a), 12.0 * np.sin(a) - 0.6], 1), 2.25 + 0.22 * np.sin(a * 9), 0, n=60); pelz('rand', f, 2600, 1500, 0.62)
    f = Feld((-6, -6, -6), (6, 6, 6), 0.3); f.ell((0, 0, 0), (2.9, 2.9, 2.9)); pelz('bommel', f, 700, 520, 1.0)
def pelz(name, f, fein, grob, L):
    for n, z in ((name, fein), (name + 'F', grob)): m = f.netz(z, 0.7); P = m['p']; m['c'] = np.tile(WS, (len(P), 1)); m['fell'] = np.full(len(P), L, F); kaemme(m, np.stack([rausch(P, 0.9, 1), rausch(P, 0.9, 2) - 0.5, rausch(P, 0.9, 3)], 1)); teile[n] = m
YB = 4.2
def rumpf():
    f = Feld((-27, -16, -33), (27, 35, 9), 0.46); f.ell((0, 2, -12), (21.6, 19, 16.6)); f.ell((0, 19, -12), (15.6, 12.0, 11.8), 9)
    for s in (-1, 1): f.ell((s * 10.5, 21.5, -12), (6.6, 6.0, 6.6), 6)
    P = f.punkte((slice(None),) * 3); y = P[:, 1]; w = np.arctan2(P[:, 2] + 12, P[:, 0]); n1 = rausch(P, 0.16, 5); glattes = f.d.copy()
    e = np.exp(-np.abs(y - YB) / 3.6) * stufe(0.6, 2.4, np.abs(y - YB)); f.d += (1.1 * np.exp(-((y - YB) / 2.4) ** 2) + 0.62 * e * np.sin(w * 23 + 3 * np.sin(w * 4)) + 0.42 * n1 + 0.4 * np.sin(y * 0.55 + 4 * np.abs(np.cos(w)) + n1) * stufe(12, 20, y) * stufe(8, 13, np.abs(P[:, 0]))).reshape(f.d.shape)
    m = f.netz(6500, 0.8); Q = m['p']; m['c'] = misch(farbe('#52060c')[None], farbe('#970d17'), stufe(0.45, 1, m['ao'])); teile['mantel'] = m; gx, gy = np.linspace(-20, 20, 41), np.linspace(-14, 32, 47); z = hoehen(f, gx, gy, -20, 9)
    mantel = gaussian_filter(f.d, 1.0); weich = gaussian_filter(glattes, 1).ravel() + 1.1 * np.exp(-((y - YB) / 3.2) ** 2); vorn = np.where(P[:, 2] > -10, 0, 9)
    def schale(d): q = Feld((-27, -16, -33), (27, 35, 9), 0.46); q.d = d.reshape(q.d.shape).astype(F); return q
    r = lambda a, b, k: np.sqrt(np.maximum(a + k, 0) ** 2 + np.maximum(b + k, 0) ** 2) - k + np.minimum(np.maximum(a, b) + k, 0)
    q = schale(r(np.abs(weich - 0.35) - 0.85, np.abs(y - YB) - 2.2, 0.45)); m = q.netz(2200, 0.5); m['c'] = misch(farbe('#1c110c')[None], farbe('#35211a'), stufe(1.5, 2.1, np.abs(m['p'][:, 1] - YB))); teile['guertel'] = m
    q = schale(r(np.abs(weich - 0.2) - 1.25, np.abs(P[:, 0] + 0.25 * np.sin(y * 0.5)) - 2.1, 1.0) + vorn + 9 * (np.abs(y - YB) < 3.3)); pelz('leiste', q, 1700, 1000, 0.5)
    return z
FING = [[-3.2, 0.86, 0.84], [-1.07, 0.9, 0.98], [1.07, 0.92, 1.0], [3.2, 0.89, 0.9]]; GLIED = [3.4, 2.4, 1.9]; DAUM = [2.7, -0.5, 2.2, 1.4, [3.2, 2.5, 1.7]]
def handschuh():
    m = hand(FING, GLIED, DAUM, 1, ballen=(4.0, 1.95, 4.3), ziel=4000, k=0.25); m.pop('feld'); m['c'] = np.tile(farbe('#ffffff'), (len(m['p']), 1)); teile['hand'] = m
    f = Feld((-8, -3, -8), (8, 7, 8), 0.3); a = np.linspace(0, 2 * np.pi, 33); f.strang(np.stack([4.1 * np.cos(a), 1.3 + 0 * a, 4.1 * np.sin(a)], 1), 1.75 + 0.15 * np.sin(a * 7), 0, n=40); pelz('stulpe', f, 1100, 700, 0.55)
z = gesicht(); bart(); schnauzer(); braue(); haupthaar(); muetze(); zr = rumpf(); handschuh()
schreibe('../../modell-santa.js', teile, dict(hoehe=np.round(z, 2).ravel().tolist(), rumpfhoehe=np.round(zr, 2).ravel().tolist(), auge=AUGE, finger=FING, glied=GLIED, daumen=DAUM, guertel=YB))
