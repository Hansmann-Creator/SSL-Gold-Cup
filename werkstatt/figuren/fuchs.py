"""Fips, der Fuchs. Kopf (Ursprung Kopfmitte), Ohr (Ursprung Ansatz, rechtes im Bild), Schwanz, Pfote."""
from hand import *
OR, OT, CR, SO, RO = farbe('#e8701c'), farbe('#bf460c'), farbe('#fff0da'), farbe('#43221a'), farbe('#f2a49a')
AUGE = dict(x=5.8, y=1.9, r=3.8)
teile = {}
def zweimal(name, f, fein, grob, glatt, male):
    """Feines Netz für die Haut, grobes für die Fellschalen darüber, beide gleich bemalt."""
    for n, z in ((name, fein), (name + 'F', grob)): m = f.netz(z, glatt); male(m); teile[n] = m
def kaemme(m, k): N = m['n']; k = k - N * (k * N).sum(1, keepdims=True); m['kamm'] = k / np.maximum(np.linalg.norm(k, axis=1, keepdims=True), 1e-3)
def kopf():
    f = Feld((-24, -18, -17), (24, 22, 23), 0.3)
    f.ell((0, 2.4, -1.5), (13.6, 11.8, 12.2)); f.ell((0, -3.5, -0.5), (12.4, 8.6, 10.8), 4)
    for s in (-1, 1):
        f.ell((s * 7.4, -4.4, 3.6), (6.4, 5.4, 6.6), 3.5)
        # Backenbart: drei geschwungene Büschel, die nach hinten unten auslaufen
        for a, b, c, r in [((8.6, -1.4, 2), (15.6, -3.2, -0.4), (20.8, -1.8, -3), 4.3), ((8.2, -4.4, 2.4), (14.6, -8.0, 0.4), (19.0, -9.0, -2), 4.1), ((6.2, -6.6, 3), (10.8, -11.6, 1.6), (14.0, -14.2, -0.2), 3.7), ((2.6, -7.6, 3.5), (5.6, -13, 3.2), (6.8, -16.2, 2), 3.2)]:
            f.strang([(s * a[0], *a[1:]), (s * b[0], *b[1:]), (s * c[0], *c[1:])], [r, r * 0.66, 0.35], 1.5, n=11)
        f.strang([(s * 3.4, 7.0, 9.2), (s * 6.2, 7.6, 7.8), (s * 9, 6.2, 5.6)], [1.6, 1.9, 1.0], 2.6, n=7)            # Brauenwulst
    # Schnauze: läuft schmal zu und schwingt an der Spitze nach oben
    f.strang([(0, -2.0, 6), (0, -3.8, 11), (0, -4.3, 15), (0, -3.7, 18.2)], [6.2, 4.7, 3.2, 2.25], 3.2, n=12)
    for s in (-1, 1): f.ell((s * 2.0, -5.2, 13.4), (2.6, 2.1, 3.9), 1.6)
    f.ell((0, -7.3, 10.8), (2.9, 1.9, 4.6), 1.4)                                                                 # Kinn
    for s in (-1, 1): f.ell((s * AUGE['x'], AUGE['y'], 11.6), (4.3, 4.3, 2.7), 2.0, minus=True)
    # Schopf
    for p, r in [([(0, 11.5, 5), (1.2, 16.2, 6.6), (4.6, 18.2, 7.6)], 2.5), ([(-1.6, 11.8, 4), (-2.6, 16, 5), (-1.2, 19.6, 6)], 2.3), ([(2, 12, 3), (4.2, 15, 3.6), (7.4, 15.4, 4.2)], 2.0)]: f.strang(p, [r, r * 0.72, 0.25], 1.3, n=11)
    def male(m):
     P, N = m['p'], m['n']; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; n1 = rausch(P, 0.9, 3)
     zack = np.abs(((np.arctan2(y + 3, x) * 6.5) % 1) - 0.5) * 2.0                                                  # gezackter Rand der Maske
     unten = stufe(0.6, -0.6, y - (-3.2 + 0.30 * (x - 3.4)) + zack * 0.9 + n1 * 0.3) * stufe(-6, -1.5, z)
     maske = np.maximum(unten * np.maximum(stufe(2.3, 3.2, x + (z - 9) * 0.12), stufe(-5.0, -5.7, y)), stufe(-5.3, -5.9, y + 0.05 * (z - 10)) * stufe(1, 3, z)); maske = np.maximum(maske, stufe(-3.5, -4.1, y + 0.25 * stufe(12, 9, z) * 8) * stufe(9, 12, z))
     c = misch(OR[None], OT, np.clip(stufe(3, 15, y) * 0.55 + stufe(4, 0, x) * stufe(-3, 9, y) * 0.45 + n1 * 0.10, 0, 1)); c = misch(c, CR, maske)
     au = np.hypot(x - AUGE['x'], (y - AUGE['y'])); lid = np.hypot((x - AUGE['x'] - 0.35) / 1.12, y - AUGE['y'] - 0.1) ; stri = stufe(4.5, 4.2, lid) * stufe(5, 7, z)
     kat = stufe(0.75, 0.45, np.abs(y - AUGE['y'] - 1.6 - 0.55 * (x - 8.6))) * stufe(8.2, 8.8, x) * stufe(11.6, 10.6, x) * stufe(3, 5, z)
     c = misch(c, SO, 0.5 * stri); rose = stufe(1, 0.2, np.hypot((x - 9.4) / 3.2, (y + 3.6) / 2.4)) * stufe(3, 6, z); c = misch(c, farbe('#f7a184'), rose * 0.55)
     vorn = stufe(8.5, 13.5, z); m['c'] = c
     m['ao'] = np.maximum(m['ao'], 0.8 * stufe(8, 5, au) * stufe(2, 5, z)); m['fell'] = np.clip(0.62 * (1 - 0.9 * vorn) * (1 - 0.95 * stufe(5.4, 4.4, np.hypot(x, (y + 7.6) * 1.35)) * stufe(6, 8, z)) * stufe(4.2, 5.9, au + stufe(6, 3, z) * 9) + 0.3 * stufe(11, 17, x) + 0.12 * stufe(9, 14, y), 0.04, 1)
     kaemme(m, np.stack([P[:, 0] * 0.09, np.where(y > 2, 0.35, -0.55), np.full(len(P), -0.9)], 1))
    zweimal('kopf', f, 7500, 3500, 0.8, male)
    gx, gy = np.linspace(-14, 14, 57), np.linspace(-14, 14, 57); return hoehen(f, gx, gy)
def ohr():
    f = Feld((-10, -6, -7), (12, 22, 8), 0.25)
    f.strang([(0, -3, 0), (0.2, 3, -0.3), (1.2, 9.5, -0.2), (3.2, 16.6, 0.9)], [5.6, 5.5, 3.7, 0.45], 0, n=16)
    # vorne aushöhlen, hinten abflachen
    g = Feld((-10, -6, -7), (12, 22, 8), 0.25); P = g.punkte((slice(None),) * 3)
    d = f.d.ravel(); d = np.maximum(d, P[:, 2] - 1.9); d = np.maximum(d, -P[:, 2] - 2.6)
    f.d = d.reshape(f.d.shape).astype(F); f.strang([(0.1, 0.5, 3.3), (0.3, 4, 3.3), (1.2, 9.4, 3.0), (2.6, 14, 2.6)], [3.9, 4.0, 2.7, 0.5], 0.8, n=14, minus=True)
    for a, b, c, r in [((-2.6, -1.6, 0.4), (-1.6, 3.2, 2.2), (-0.2, 7.4, 2.4), 1.5), ((0, -2, 0.8), (0.6, 2.6, 2.9), (1.6, 6, 3.3), 1.6), ((2.8, -1.6, 0.4), (2.4, 2.6, 2.3), (2.4, 5.6, 2.8), 1.4)]: f.strang([a, b, c], [r, r * 0.8, 0.2], 0.5, n=9)
    def male(m):
     P, N = m['p'], m['n']; innen = stufe(0.2, 0.9, P[:, 2] - 0.2) * stufe(0.1, 0.5, N[:, 2] + 0.25 * (P[:, 2] < 1.5))
     c = misch(OR[None], OT, stufe(0, 8, P[:, 1])); c = misch(c, SO, stufe(8.6, 10.2, P[:, 1] + rausch(P, 1.3, 5) * 0.8)); c = misch(c, farbe('#f6c9ae'), innen * stufe(13, 9, P[:, 1])); c = misch(c, CR, innen * stufe(7.6, 5.4, P[:, 1]))
     m['c'] = c; m['fell'] = np.where(innen > 0.5, 0.16, 0.34).astype(F); kaemme(m, np.tile(v(0.1, 1, 0), (len(P), 1)))
    zweimal('ohr', f, 2200, 800, 0.7, male)
def schwanz():
    f = Feld((-12, -6, -12), (28, 50, 12), 0.36); ach = [(0, 0, 0), (8, 6, -1), (14.5, 16, -1.5), (14, 28, 0), (6.5, 37, 1.5), (7.5, 45.5, 3)]
    f.strang(ach, [2.6, 5.0, 7.6, 7.9, 5.6, 0.4], 0, n=26)
    p = kurve(ach, 40); r = kurve([2.6, 5.0, 7.6, 7.9, 5.6, 0.4], 40); g = np.random.default_rng(4)
    for i in range(46):                                                                                          # geschwungene Strähnen
        j = int(5 + g.random() * 27); t = p[j + 2] - p[j]; t /= np.linalg.norm(t); n = g.normal(size=3); n -= t * (n @ t); n /= np.linalg.norm(n); R = r[j]; L = 7 + g.random() * 3
        a = p[j] + n * R * 0.62; b = p[j] + t * L * 0.55 + n * R * 0.98; c = p[j] + t * L + n * R * 1.12; f.strang([a, b, c], [2.2, 1.5, 0.25], 0.9, n=7)
    def male(m):
     P, N = m['p'], m['n']; D = ((P[:, None] - p[None]) ** 2).sum(2); j = D.argmin(1); t = j / 39
     c = misch(OR[None], OT, np.clip(0.55 - 0.35 * m['ao'] + rausch(P, 0.5, 2) * 0.2, 0, 1)); c = misch(c, CR, stufe(0.70, 0.76, t + rausch(P, 0.8, 6) * 0.03)); m['c'] = c
     m['fell'] = np.full(len(P), 0.85, F); kaemme(m, np.gradient(p, axis=0)[j])
    zweimal('schwanz', f, 4000, 1700, 0.8, male)
FING = [[-2.85, 1.1, 0.86], None, [0.0, 1.2, 1.0], [2.85, 1.16, 0.96]]; GLIED = [3.0, 2.1, 1.7]; DAUM = [3.0, -0.6, 2.0, 1.38, [2.9, 2.2, 1.5]]
def pfote():
    m = hand(FING, GLIED, DAUM, 1, k=0.4, ballen=(3.9, 2.0, 4.2)); P, N = m['p'], m['n']; f = m.pop('feld')
    b = stufe(1, 0.8, np.hypot(P[:, 0] / 2.5, (P[:, 2] - 3.1) / 2.0)); 
    for x, _, l in [q for q in FING if q]: b = np.maximum(b, stufe(1, 0.75, np.hypot((P[:, 0] - x) / 0.95, (P[:, 2] - 5.7 - sum(GLIED[:2]) * l - 0.9) / 1.25)))
    b *= stufe(-0.45, -0.8, N[:, 1]); P -= N * (0 * b)[:, None]; P += N * (0.28 * b)[:, None]
    m['c'] = misch(misch(farbe('#4b2619')[None], farbe('#6e3a22'), stufe(3, -5, P[:, 2]) * 0.8), farbe('#c98276'), b); m['fell'] = 0.16 * (1 - b); kaemme(m, np.tile(v(0, 0, 1), (len(P), 1))); teile['hand'] = m
z = kopf(); ohr(); schwanz(); pfote()
schreibe('../../modell-fuchs.js', teile, dict(hoehe=np.round(z, 2).ravel().tolist(), auge=AUGE, finger=FING, glied=GLIED, daumen=DAUM))
