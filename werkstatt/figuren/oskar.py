"""Oskar: gleiche Werkzeuge wie der Weihnachtsmann, jüngeres Gesicht, kupferroter Bart, Strickmütze."""
import santa as S
from santa import *
S.HAAR = farbe('#6e2408'), farbe('#c9561f'); S.AUGE.update(dict(x=4.7, y=2.5, r=2.95)); teile = S.teile
def gesicht():
    f = Feld((-16, -16, -13), (16, 17, 18), 0.28); f.ell((0, 1.4, 0), (11.6, 12.8, 11)); f.ell((0, -5, 1.0), (10.6, 8, 9.4), 4)
    for s in (-1, 1):
        f.ell((s * 6.2, -2.4, 6.6), (3.6, 3.0, 3.6), 2.4); f.ell((s * S.AUGE['x'], S.AUGE['y'], 10.6), (3.6, 3.4, 2.4), 2, minus=True); f.strang([(s * 1.8, 6.0, 10.0), (s * 5, 6.9, 9.2), (s * 8.4, 5.4, 6.6)], [1.1, 1.4, 0.8], 2, n=8)
        f.ell((s * 11.7, 0.2, -1.0), (1.6, 3.4, 2.5), 0.8, dreh(0, s * 0.4, 0)); f.ell((s * 12.8, 0.4, -0.2), (0.8, 2.2, 1.5), 0.5, minus=True); f.ell((s * 1.8, -2.0, 11.4), (1.25, 1.1, 1.4), 0.7)
    f.strang([(0, 5, 9.8), (0, 2, 11.1), (0, -0.6, 12.6)], [1.0, 1.2, 1.55], 1.6, n=8); f.ell((0, -1.4, 13.0), (2.4, 2.0, 2.4), 0.9)
    m = f.netz(5500, 0.8); P = m['p']; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; H, W = farbe('#efbd9a'), farbe('#e88468'); c = misch(H[None], W, 0.75 * stufe(1.15, 0.1, q0((x - 6.9) / 4.2, (y + 2.2) / 3.0)) * stufe(0, 4, z)); c = misch(c, W, 0.6 * stufe(1.25, 0.5, np.linalg.norm((P - v(0, -1.4, 13.6)) / v(3.2, 2.7, 3.2), axis=1))); c = misch(c, W, 0.4 * stufe(10.8, 12.2, x))
    m['c'] = c; teile['gesicht'] = m; a = np.linspace(-14, 14, 57); return hoehen(f, a, a)
q0 = np.hypot
def bart():
    f = Feld((-17, -24, -11), (17, 9, 17), 0.27); f.ell((0, -9.6, 2.4), (10.8, 6.6, 7.8)); f.ell((0, -6.6, 13.6), (4.1, 2.4, 5.5), 1.2, minus=True)
    for s in (-1, 1): f.strang([(s * 11.0, 5.0, 0.6), (s * 11.6, -1.5, 1.6), (s * 10.6, -7.5, 3)], [1.4, 2.3, 3.0], 1.5, n=9)
    for n, w0, y0, z0, L, r in [(13, 1.5, -5.6, 1.5, 9.0, 2.0), (12, 1.28, -6.6, 5.0, 8.6, 1.85), (10, 1.0, -8.0, 8.0, 7.4, 1.7), (6, 0.56, -9.0, 9.9, 5.8, 1.5)]:
        for i in range(n):
            q = (i / (n - 1) * 2 - 1) * w0 + S.g.normal() * 0.04; sx, cx = np.sin(q), np.cos(q); l = L * (1 - 0.2 * abs(q) / 1.45) * (0.9 + S.g.random() * 0.2); a = v(11.0 * sx, y0 + (1 - cx) * 7.4, z0 * (0.35 + 0.65 * cx) + 0.4); d = v(sx * 0.5, -1, 0.16 * cx); d /= np.linalg.norm(d); w = 1 if i % 2 else -1; quer = v(cx, 0, -sx) * w
            strahl(f, [a, a + d * l * 0.35 + quer * 0.7 + v(0, 0, 0.9), a + d * l * 0.7 - quer * 0.4 + v(0, 0, 0.7), a + d * l + quer * 0.5 + v(0, 0, 0.3)], r * (0.9 + S.g.random() * 0.2), dreh=1.6)
    for s in (-1, 1):
        for i in range(6): y = 5.4 - i * 2.1; a = v(s * 11.4, y, 1.0 + i * 0.35); strahl(f, [a, a + v(s * 1.2, -2.2, 0.5), a + v(s * 1.0, -4.4, 0.7), a + v(s * 1.6, -6.2, 0.3)], 1.35)
        for i in range(3): a = v(s * (4.6 + i * 1.9), -5.6 + i * 0.9, 9.8 - i * 1.4); strahl(f, [a, a + v(s * 0.8, -2.4, 0.7), a + v(s * 0.5, -4.6, 0.4), a + v(s * 0.9, -6.2, 0)], 1.45)
    haar('bart', f, 14000, 3000, 0.3)
def schnauzer():
    f = Feld((-13, -13, 3), (13, 2, 18), 0.2)
    for s in (-1, 1):
        for dy, dz, L, r in [(0.0, 0.8, 1.0, 1.45), (-0.9, 0.4, 0.92, 1.35), (0.6, 0.2, 0.86, 1.2), (-1.5, 0.0, 0.7, 1.1)]: strahl(f, [(s * 0.3, -3.9 + dy * 0.5, 12.2 + dz), (s * 2.8, -4.1 + dy, 12.1 + dz), (s * 5.6 * L, -5.8 + dy, 10.8 + dz), (s * 8.0 * L, -7.6 + dy, 8.8 + dz)], r, dreh=1.8, n=14)
    haar('schnauzer', f, 5000, 1000, 0.2)
def haupthaar():
    f = Feld((-16, -9, -16), (16, 13, 7), 0.33); f.ell((0, 2, -3), (12.3, 10.8, 10.6))
    for i in range(23):
        q = (i / 22 * 2 - 1) * 2.05; a = v(12.0 * np.sin(q), 5.0, -3.4 - 9.8 * np.cos(q)); o = v(np.sin(q), 0, -np.cos(q)); strahl(f, [a, a + o * 0.9 + v(0, -3.4, 0), a + o * 0.6 + v(0, -6.6, 0), a + o * 1.8 + v(0, -8.6, 0)], 1.7)
    haar('haar', f, 3500, 300, 0.3)
def muetze():
    """Strickmütze: gerippte Kuppel und Umschlag, weiss, die Farbe kommt im Spiel dazu"""
    f = Feld((-17, 5.5, -18), (17, 27, 17), 0.27); P = f.punkte((slice(None),) * 3); w = np.arctan2(P[:, 2] + 0.6, P[:, 0]); y = P[:, 1]; h = np.hypot(P[:, 0], P[:, 2] + 0.6)
    ri = np.abs(np.cos(w * 26)) ** 0.7 * stufe(1, 7, h); kup = ell(P, (0, 9.5, -0.6), (13.0, 14.0, 12.8)) - 0.34 * ri; kup = np.maximum(kup, 8.6 - y)
    R = np.hypot(P[:, 0] / 13.6, (P[:, 2] + 0.6) / 13.4) * 13.5; schwung = 0.35 * np.sin(w * 3 + 1); um = np.hypot(np.maximum(np.abs(R - 13.1) - 0.35, 0), np.maximum(np.abs(y - 10.2 - schwung) - 2.2, 0)) - 0.95 - 0.36 * np.abs(np.cos(w * 34)) ** 0.7
    f.d = smin(kup, um, 0.3).reshape(f.d.shape).astype(F); m = f.netz(15000, 0.6); m['c'] = np.tile(farbe('#ffffff'), (len(m['p']), 1)); teile['muetze'] = m; f = Feld((-6, -6, -6), (6, 6, 6), 0.3); f.ell((0, 0, 0), (3.3, 3.2, 3.3)); pelz('bommel', f, 700, 520, 1.0)
S.FING[:] = [[-3.1, 0.86, 0.84], [-1.04, 0.92, 0.98], [1.04, 0.94, 1.0], [3.1, 0.9, 0.9]]
def haende(haut, nagel):
    m = hand(S.FING, S.GLIED, S.DAUM, 1, ballen=(4.0, 1.75, 4.3), ziel=4200, k=0.25); m.pop('feld'); P, N = m['p'], m['n']; n = np.zeros(len(P), F)
    for x, r, l in S.FING: n = np.maximum(n, stufe(1, 0.86, q0((P[:, 0] - x) / 0.62, (P[:, 2] - 5.7 - sum(S.GLIED) * l + 0.35) / 0.85)) * stufe(0.35, 0.6, N[:, 1]))
    kn = sum(stufe(1.0, 0.2, q0(P[:, 0] - x, P[:, 2] - z)) for x, _, l in S.FING for z in (5.9, 5.7 + S.GLIED[0] * l)) * stufe(0.2, 0.7, N[:, 1]); H = farbe(haut); m['c'] = misch(misch(H[None], H * v(0.93, 0.74, 0.68), np.clip(kn * 0.45 + stufe(0, -0.8, N[:, 1]) * 0.25, 0, 1)), farbe(nagel), n); teile['hand'] = m
if __name__ == '__main__':
    z = gesicht(); bart(); schnauzer(); S.braue(); haupthaar(); muetze(); haende('#efbd9a', '#fbdcc8')
    schreibe('../../modell-oskar.js', teile, dict(hoehe=np.round(z, 2).ravel().tolist(), auge=S.AUGE, finger=S.FING, glied=S.GLIED, daumen=S.DAUM))
