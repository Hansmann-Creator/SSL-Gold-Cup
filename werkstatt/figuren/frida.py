"""Frida: Lockenkopf aus einzelnen gedrehten Locken, sanftes Gesicht."""
import oskar as O
from oskar import *
teile.clear(); S.AUGE.update(dict(x=5.0, y=1.6, r=3.45)); g = np.random.default_rng(12)
def gesicht():
    f = Feld((-16, -17, -13), (16, 16, 18), 0.28); f.ell((0, 1.6, 0), (11.6, 11.8, 10.8)); f.ell((0, -5.2, 1.2), (9.2, 7.2, 9.0), 4); f.ell((0, -10.2, 5.4), (3.0, 2.2, 2.8), 3)
    for s in (-1, 1):
        f.ell((s * 6.0, -3.4, 5.8), (3.9, 3.4, 4.0), 2.6); f.ell((s * S.AUGE['x'], S.AUGE['y'], 10.6), (4.0, 3.9, 2.5), 2, minus=True); f.ell((s * 11.4, -0.6, -1.0), (1.3, 2.9, 2.1), 0.8, dreh(0, s * 0.4, 0)); f.ell((s * 1.25, -2.9, 11.3), (0.95, 0.8, 1.1), 0.6)
    f.strang([(0, 4, 9.9), (0, 0.6, 10.5), (0, -2.0, 11.6)], [0.8, 0.8, 1.05], 1.8, n=8); f.ell((0, -2.6, 11.9), (1.65, 1.35, 1.7), 0.9); f.ell((0, -7.6, 8.8), (2.6, 1.0, 1.4), 1.4)
    m = f.netz(6000, 0.8); P = m['p']; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; H, W = farbe('#b77851'), farbe('#d8664e'); c = misch(H[None], farbe('#9c5f3f'), 0.5 * stufe(4, -6, z)); c = misch(c, W, 0.62 * stufe(1.15, 0.1, q0((x - 6.7) / 4.0, (y + 3.4) / 2.9)) * stufe(0, 4, z)); c = misch(c, W, 0.35 * stufe(1.2, 0.4, np.linalg.norm((P - v(0, -2.6, 12.6)) / v(2.4, 2, 2.4), axis=1)))
    m['c'] = c; teile['gesicht'] = m; a = np.linspace(-14, 14, 57); return hoehen(f, a, a)
def locke(f, a, d, L, R, r, n=26, windung=2.6):
    """Korkenzieher: Schlauch auf einer Schraubenlinie, zur Spitze hin enger"""
    d = d / np.linalg.norm(d); u = np.cross(d, v(0.3, 0.1, 1)); u /= np.linalg.norm(u); w = np.cross(d, u); t = np.linspace(0, 1, n); p0 = g.random() * 6.28; k = R * (1 - 0.35 * t); s = g.choice([-1, 1])
    fall = v(0, -1, 0) * (t ** 2 * L * 0.35)[:, None]; p = a + d * (t * L)[:, None] + fall + (u * np.cos(p0 + s * t * 6.283 * windung)[:, None] + w * np.sin(p0 + s * t * 6.283 * windung)[:, None]) * k[:, None]; f.strang(p.astype(F), r * (1 - 0.3 * t ** 3), 0.25, n=n)
def haare():
    f = Feld((-25, -21, -21), (25, 24, 12), 0.36); hc, hr = v(0, 2.6, -4.6), v(15.2, 14.6, 11.8); f.ell(hc, hr); 
    for s in (-1, 1): f.ell((s * 12.2, -8.4, -4.6), (5.6, 7.4, 5.8), 3)
    f.ell((0, -2, 9), (12.6, 12.6, 14.5), 1.5, minus=True); N = 185
    for i in range(N):
        y = 1 - 2 * (i + 0.5) / N; a = i * 2.39996; q = np.sqrt(1 - y * y); e = v(np.cos(a) * q, y, np.sin(a) * q); p = hc + e * hr * 0.93
        if (p[2] > 0.5 and abs(p[0]) < 11.8 and p[1] < 10.5) or (e[1] < -0.75): continue
        locke(f, p, e * v(1, 0.75, 0.8) + v(0, -0.35, 0.1) + g.normal(size=3) * 0.25, 5.6 + g.random() * 1.8, 1.5, 1.12)
    for s in (-1, 1):
        for i in range(44):
            y = 1 - 2 * (i + 0.5) / 44; a = i * 2.39996; q = np.sqrt(1 - y * y); e = v(np.cos(a) * q, y, np.sin(a) * q); p = v(s * 12.4, -8.4, -4.4) + e * v(5.4, 7.2, 5.6)
            if s * p[0] < 10.4: continue
            locke(f, p, e * 0.8 + v(0, -0.6, 0), 5.2 + g.random() * 1.6, 1.45, 1.08)
    m = f.netz(26000, 0.6); m['c'] = misch(farbe('#1c0a06')[None], farbe('#64301d'), stufe(0.25, 0.95, m['ao'] + 0.1 * rausch(m['p'], 0.4, 2))); teile['haare'] = m
S.FING[:] = [[-2.9, 0.78, 0.84], [-0.97, 0.84, 0.98], [0.97, 0.86, 1.0], [2.9, 0.82, 0.9]]
if __name__ == '__main__':
    z = gesicht(); haare(); haende('#b77851', '#e2776a')
    schreibe('../../modell-frida.js', teile, dict(hoehe=np.round(z, 2).ravel().tolist(), auge=S.AUGE, finger=S.FING, glied=S.GLIED, daumen=S.DAUM))
