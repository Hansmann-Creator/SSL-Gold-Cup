"""Bruno (Bär), Hanni (Hase), Minka (Katze), Rudi (Rentier). Aufruf: python3 tiere.py [baer hase katze rentier]"""
import sys
from hand import *
C = farbe; q0 = lambda *a: np.hypot(*a)
class Tier:
    def __init__(s, name, auge, **k): s.name, s.auge, s.teile, s.extra = name, dict(zip(('x', 'y', 'r'), auge)), {}, k
    def feld(s, h=0.3): return Feld((-22, -19, -17), (22, 22, 24), h)
    def spiegel(s, f, pts, rad, k=1.3, n=11):
        for t in (-1, 1): f.strang([(t * p[0], *p[1:]) for p in pts], rad, k, n=n)
    def paar(s, f, c, r, k): [f.ell((t * c[0], *c[1:]), r, k) for t in (-1, 1)]
    def augen(s, f, z, r=1.13, t=2.6): [f.ell((q * s.auge['x'], s.auge['y'], z), (s.auge['r'] * r, s.auge['r'] * r, t), 2.0, minus=True) for q in (-1, 1)]
    def kopf(s, f, male, laenge, mund, schnauze, fein=7500, grob=3500):
        """male(x, y, z, n) -> Farbe; laenge: Fellwert; mund: (y, Radius), dort ist das Fell kurz; schnauze: (z0, z1), davor auch"""
        X, Y, R = s.auge['x'], s.auge['y'], s.auge['r']
        def g(m):
            P = m['p']; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; au = q0(x - X, y - Y); m['c'] = misch(male(P, x, y, z, m), C('#2a1610'), 0.45 * stufe(R + 0.7, R + 0.4, q0((x - X - 0.3) / 1.1, y - Y)) * stufe(5, 7, z))
            m['ao'] = np.maximum(m['ao'], 0.8 * stufe(R + 4.2, R + 1.2, au) * stufe(2, 5, z))
            m['fell'] = np.clip(laenge(P, x, y, z) * (1 - 0.9 * stufe(*schnauze, z)) * (1 - 0.95 * stufe(mund[1] + 1, mund[1], q0(x, (y - mund[0]) * 1.35)) * stufe(6, 8, z)) * stufe(R + 0.4, R + 2.1, au + stufe(6, 3, z) * 9), 0.04, 1)
            kaemme(m, np.stack([P[:, 0] * 0.09, np.where(y > 2, 0.35, -0.55), np.full(len(P), -0.9)], 1))
        zweimal(s.teile, 'kopf', f, fein, grob, 0.8, g); a = np.linspace(-14, 14, 57); s.hoehe = hoehen(f, a, a)
    def ohr(s, name, ach, rad, mulde, mrad, aussen, innen, tuft=(), dick=(1.9, 2.6), mz=3.2, spitze=None, L=0.4, streif=None):
        f = Feld((-9, -6, -7), (17, 24, 9), 0.27); f.strang(ach, rad, 0, n=18); P = f.punkte((slice(None),) * 3); mitte = kurve(ach, 40); zz = np.interp(P[:, 1], np.maximum.accumulate(mitte[:, 1]), mitte[:, 2]) if len(ach) < 5 else 0 * P[:, 1]
        if len(ach) >= 5: D = np.concatenate([((P[i:i + 200000, None] - mitte[None]) ** 2).sum(2).argmin(1) for i in range(0, len(P), 200000)]); zz = mitte[D, 2]
        d = f.d.ravel(); d = np.maximum(d, P[:, 2] - zz - dick[0]); d = np.maximum(d, zz - P[:, 2] - dick[1]); f.d = d.reshape(f.d.shape).astype(F); f.strang([(a, b, c + mz) for a, b, c in mulde], mrad, 0.8, n=16, minus=True)
        for p, r in tuft: f.strang(p, [r, r * 0.8, 0.2], 0.5, n=9)
        def g(m):
            P, N = m['p'], m['n']; j = ((P[:, None] - kurve(mulde, 30)[None]) ** 2).sum(2); i = j.argmin(1); w = kurve(mrad, 30)[i]; mz_ = kurve(mulde, 30)[i, 2]; inn = stufe(w + 0.2, w - 0.5, np.sqrt(((P - kurve(mulde, 30)[i])[:, :2] ** 2).sum(1))) * stufe(-1.3, -0.8, P[:, 2] - mz_) * stufe(0.0, 0.3, N[:, 2])
            c = misch(aussen[0][None], aussen[1], stufe(0, 10, P[:, 1])); 
            if spitze: c = misch(c, spitze[0], stufe(spitze[1], spitze[1] + 1.6, P[:, 1] + rausch(P, 1.3, 5) * 0.8))
            c = misch(c, innen[0], inn); c = misch(c, innen[1], inn * stufe(innen[2] + 1.5, innen[2], P[:, 1])); m['c'] = c; m['fell'] = np.where(inn > 0.4, 0.14, L).astype(F); kaemme(m, np.tile(v(0.1, 1, 0), (len(P), 1)))
        zweimal(s.teile, name, f, 2000, 800, 0.7, g)
    def pfote(s, oben, unten, ballen):
        FI = [[-2.85, 1.1, 0.86], None, [0.0, 1.2, 1.0], [2.85, 1.16, 0.96]]; GL = [3.0, 2.1, 1.7]; DA = [3.0, -0.6, 2.0, 1.38, [2.9, 2.2, 1.5]]
        m = hand(FI, GL, DA, 1, k=0.4, ballen=(3.9, 2.0, 4.2)); P, N = m['p'], m['n']; m.pop('feld'); b = stufe(1, 0.8, q0(P[:, 0] / 2.5, (P[:, 2] - 3.1) / 2.0))
        for x, _, l in [q for q in FI if q]: b = np.maximum(b, stufe(1, 0.75, q0((P[:, 0] - x) / 0.95, (P[:, 2] - 5.7 - 5.1 * l - 0.9) / 1.25)))
        b *= stufe(-0.45, -0.8, N[:, 1]); P += N * (0.28 * b)[:, None]; m['c'] = misch(misch(C(oben)[None], C(unten), stufe(3, -5, P[:, 2]) * 0.8), C(ballen), b); m['fell'] = 0.16 * (1 - b); kaemme(m, np.tile(v(0, 0, 1), (len(P), 1))); s.teile['hand'] = m; s.extra.update(finger=FI, glied=GL, daumen=DA)
    def fertig(s): print('---', s.name); schreibe(f'../../modell-{s.name}.js', s.teile, dict(hoehe=np.round(s.hoehe, 2).ravel().tolist(), auge=s.auge, **s.extra))
def tasthaar(f, y, z, r, c=(0, -7.6, 8.8), cr=(2.4, 1.8, 2.8)):      # zwei runde Backen neben der Nase und ein Kinn
    for t in (-1, 1): f.ell((t * 2.1, y, z), r, 1.6)
    f.ell(c, cr, 1.4)
def baer():
    s = Tier('baer', (5.7, 2.5, 3.45)); f = s.feld(); f.ell((0, 2, -1), (14.2, 12.2, 12.2)); f.ell((0, -4, 0), (13, 8.6, 10.8), 4); s.paar(f, (8, -4, 3), (6.6, 5.8, 6.4), 3.5)
    for a, b, c, r in [((9.4, -1.5, 1), (14.6, -4.4, -0.6), (17.4, -5.6, -2.4), 4.0), ((8.4, -5.4, 1.6), (12.6, -9.4, 0.4), (14.6, -12, -1.2), 3.9), ((4.6, -7.8, 2.6), (7.4, -12.4, 2.2), (8.8, -15, 1), 3.5)]: s.spiegel(f, [a, b, c], [r, r * 0.74, 0.5], 1.8)
    s.spiegel(f, [(3.2, 7.4, 9.0), (6.2, 8.0, 7.8), (9, 6.6, 5.4)], [1.5, 1.8, 1.0], 2.6, 7); f.ell((0, -4.4, 10.4), (6.0, 4.5, 5.4), 2.4); f.ell((0, -2.4, 12.6), (3.4, 2.6, 3.2), 1.6); s.paar(f, (2.2, -5.6, 13), (3.0, 2.3, 2.9), 1.6); f.ell((0, -8.0, 10.6), (3.2, 1.9, 3.4), 1.5); s.augen(f, 11.6)
    for p, r in [([(0, 12, 4), (-1.4, 15.6, 5.4), (-4.2, 17, 6)], 2.4), ([(1.4, 12, 3.6), (2.4, 16.2, 4.8), (1.2, 18.6, 6)], 2.3), ([(-1.5, 12, 2), (-3.6, 14.6, 2.6), (-6.6, 14.6, 3)], 1.9)]: f.strang(p, [r, r * 0.74, 0.3], 1.3, n=11)
    A, B, H = C('#99603a'), C('#633619'), C('#f0d3aa')
    def male(P, x, y, z, m):
        n1 = rausch(P, 0.8, 3); c = misch(A[None], B, np.clip(stufe(0, 15, y) * 0.5 + stufe(5, -9, z) * 0.35 + n1 * 0.12, 0, 1)); hell = stufe(1.08, 0.94, q0(x / 6.4, (y + 5.2) / 4.9) + n1 * 0.05) * stufe(6, 9, z); c = misch(c, H, hell); return misch(c, C('#d98a5e'), 0.4 * stufe(1, 0.2, q0((x - 9.6) / 3.2, (y + 3.2) / 2.5)) * stufe(3, 6, z))
    s.kopf(f, male, lambda P, x, y, z: 0.66 + 0.25 * stufe(10, 15, x) + 0.1 * stufe(9, 14, y), (-7.8, 4.6), (10, 13.5))
    s.ohr('ohr', [(0, -1.5, 0), (0.3, 2.4, 0), (0.5, 3.6, 0)], [4.4, 4.9, 4.6], [(0.2, 1.8, 0), (0.4, 3.2, 0)], [3.0, 3.1], (A, B), (H, C('#e8b58c'), 0), [], (1.7, 2.3), 2.7, L=0.5); s.pfote('#6a3d20', '#8a5430', '#e2a987'); s.fertig()
def hase():
    s = Tier('hase', (5.9, 1.5, 4.0)); f = s.feld(); f.ell((0, 1.8, -1), (12.4, 12.4, 11.8)); f.ell((0, -4.4, 0.5), (11.6, 7.6, 10.2), 4); s.paar(f, (6.6, -4.9, 4.2), (6.0, 5.0, 5.8), 3)
    for a, b, c, r in [((8.6, -2.6, 2), (13.2, -4.4, 0.4), (16.2, -4.4, -1.6), 3.4), ((8, -5.6, 2.4), (12.0, -8.8, 1), (14.4, -10.4, -0.6), 3.3), ((4.8, -7.6, 3), (7.2, -11.8, 2.4), (8.6, -14, 1), 3.0)]: s.spiegel(f, [a, b, c], [r, r * 0.7, 0.35], 1.6)
    s.spiegel(f, [(3.4, 7.4, 8.6), (6.2, 7.8, 7.2), (8.8, 6.4, 5)], [1.3, 1.6, 0.9], 2.6, 7); tasthaar(f, -5.0, 11.2, (2.9, 2.35, 3.0)); f.ell((0, -3.2, 11.4), (2.2, 1.7, 2.4), 1.5); s.augen(f, 11.0)
    for p, r in [([(0, 11.6, 5), (-1.6, 15.4, 7), (-5, 15.6, 8.6)], 2.4), ([(0.8, 12, 4.4), (0.8, 16.6, 6), (-1.6, 18.6, 7.6)], 2.4), ([(1.8, 12, 3), (4.0, 15.2, 4.6), (4.4, 18, 6)], 2.0)]: f.strang(p, [r, r * 0.74, 0.25], 1.2, n=11)
    A, B, H, R = C('#dcb78c'), C('#b0815a'), C('#fff6ea'), C('#f0a59c')
    def male(P, x, y, z, m):
        n1 = rausch(P, 0.9, 3); c = misch(A[None], B, np.clip(stufe(3, 15, y) * 0.6 + stufe(5, -9, z) * 0.3 + n1 * 0.12, 0, 1)); w = np.maximum(stufe(0.6, -0.5, y + 3.0 - 0.18 * (x - 4) + n1 * 0.4) * stufe(-6, -1, z), stufe(1.55, 1.36, q0(x - 5.9, y - 1.5) / 4.0) * stufe(4, 7, z)); w = np.maximum(w, stufe(1.5, 0.6, x + (y - 1) * 0.1 + n1 * 0.3) * stufe(8, 5, y) * stufe(6, 8, z)); c = misch(c, H, w); return misch(c, C('#f79c94'), 0.6 * stufe(1, 0.2, q0((x - 9.0) / 3.0, (y + 4.0) / 2.3)) * stufe(3, 6, z))
    s.kopf(f, male, lambda P, x, y, z: 0.58 + 0.28 * stufe(9.5, 14, x) + 0.12 * stufe(9, 14, y), (-7.4, 4.4), (10.5, 13))
    tf = [([(-1.6, -1.4, 0.6), (-1.0, 2.6, 2.4), (0.0, 5.6, 2.6)], 1.3), ([(1.6, -1.4, 0.6), (1.4, 2.2, 2.4), (1.6, 4.8, 2.7)], 1.3)]
    s.ohr('ohr', [(0, -2.5, 0), (0.6, 5, 0.2), (2.6, 10.6, 0.8), (6.2, 12.6, 2.4), (9.2, 9.4, 3.8), (10.2, 4.6, 4.2)], [2.7, 3.5, 3.9, 3.8, 3.2, 0.7], [(0.2, 1.5, 0), (0.8, 5.6, 0.2), (2.8, 10.2, 0.8), (6.0, 11.8, 2.4), (8.8, 9.0, 3.8), (9.7, 6.2, 4.2)], [1.7, 2.3, 2.6, 2.5, 1.9, 0.5], (A, B), (R, H, 2.5), tf, (1.5, 1.7), 2.3, L=0.36)
    s.ohr('ohr2', [(0, -2.5, 0), (0.3, 5, -0.2), (1.3, 11.5, 0), (2.4, 17.6, 0.8)], [2.7, 3.5, 3.8, 0.8], [(0.1, 1.5, 0), (0.4, 5.6, -0.2), (1.3, 11, 0), (2.1, 15.2, 0.6)], [1.7, 2.3, 2.4, 0.5], (A, B), (R, H, 2.5), tf, (1.5, 1.7), 2.3, L=0.36)
    s.pfote('#efdcc2', '#dcb78c', '#f0a59c'); s.fertig()
def katze():
    s = Tier('katze', (6.0, 1.5, 3.95)); f = s.feld(); f.ell((0, 1.2, -1), (13.8, 11.4, 11.6)); f.ell((0, -4, 0), (12.6, 7.6, 10.4), 4); s.paar(f, (7.4, -4.6, 3.6), (6.0, 4.8, 5.8), 3)
    for a, b, c, r in [((9.4, -1.8, 1.6), (15.0, -2.6, -0.2), (19.2, -1.2, -2.4), 3.5), ((9, -4.8, 2), (14.2, -7.2, 0.4), (17.8, -7.4, -1.8), 3.4), ((7, -7, 2.6), (10.8, -11.2, 1.4), (13.6, -12.6, -0.2), 3.1), ((2.8, -7.4, 3.2), (5.0, -12.2, 3), (6.2, -14.8, 2), 2.9)]: s.spiegel(f, [a, b, c], [r, r * 0.66, 0.3], 1.4)
    s.spiegel(f, [(3.4, 6.8, 9.0), (6.4, 7.4, 7.6), (9.2, 6, 5)], [1.3, 1.6, 0.9], 2.6, 7); tasthaar(f, -4.8, 11.6, (2.9, 2.2, 2.9)); f.ell((0, -3.0, 11.8), (2.2, 1.7, 2.4), 1.5); s.augen(f, 11.0)
    for p, r in [([(0, 10.8, 5), (0.4, 14.2, 6.4), (2.8, 15.6, 7.6)], 2.1), ([(-1.2, 11, 4), (-2.2, 14, 5), (-1.8, 16.4, 6.2)], 1.9)]: f.strang(p, [r, r * 0.72, 0.25], 1.2, n=11)
    A, B, H, R = C('#a39cad'), C('#544c60'), C('#fffaf2'), C('#f2a7ab')
    def male(P, x, y, z, m):
        n1 = rausch(P, 0.9, 3); c = misch(A[None], C('#8a8296'), np.clip(stufe(3, 13, y) * 0.5 + stufe(5, -9, z) * 0.4 + n1 * 0.15, 0, 1))
        st = np.maximum(stufe(0.42, 0.7, np.cos(P[:, 0] * 1.5)) * stufe(4.6, 6.0, y - 0.12 * x) * stufe(8.5, 7, x), stufe(0.45, 0.75, np.sin(y * 1.55 + x * 0.35 + 0.6)) * stufe(9.6, 10.8, x) * stufe(-9, -5, y)); st = np.maximum(st, stufe(0.4, 0.75, np.sin(z * 1.1)) * stufe(1, -2, z) * stufe(-4, 0, y)); c = misch(c, B, st * 0.9)
        w = np.maximum(stufe(0.6, -0.5, y + 3.0 - 0.28 * (x - 4) + n1 * 0.4) * stufe(-6, -1, z), stufe(1.9, 0.8, x + (y - 1) * 0.16 + n1 * 0.3) * stufe(7, 4, y) * stufe(6, 8, z)); c = misch(c, H, w); return misch(c, C('#f5a3a0'), 0.5 * stufe(1, 0.2, q0((x - 9.4) / 3.0, (y + 3.8) / 2.3)) * stufe(3, 6, z))
    s.kopf(f, male, lambda P, x, y, z: 0.52 + 0.32 * stufe(10.5, 16, x) + 0.12 * stufe(9, 13, y), (-7.2, 4.4), (10.5, 13))
    s.ohr('ohr', [(0, -3, 0), (0.3, 2.4, -0.2), (1.2, 7.4, 0), (2.8, 12.4, 0.8)], [5.8, 5.6, 3.6, 0.5], [(0.1, 0.6, 0), (0.4, 3.4, 0), (1.2, 7.0, 0.1), (2.2, 10.2, 0.5)], [4.1, 3.9, 2.5, 0.5], (A, B), (R, H, 2.0), [([(-2.6, -1.4, 0.4), (-1.6, 2.8, 2.2), (-0.4, 6.2, 2.4)], 1.4), ([(0.2, -1.6, 0.8), (0.6, 2.4, 2.8), (1.4, 5.0, 3.2)], 1.5), ([(2.8, -1.4, 0.4), (2.3, 2.2, 2.2), (2.2, 4.6, 2.7)], 1.3)], (1.8, 2.4), 3.2, L=0.36)
    f = Feld((-10, -6, -10), (26, 54, 12), 0.36); ach = [(0, 0, 0), (7, 5, -1), (12, 14, -1.5), (11.5, 25, -0.5), (6.5, 34, 1), (7.5, 42.5, 2.5), (13, 45.5, 3.5)]; rad = [2.6, 3.2, 3.5, 3.6, 3.7, 3.8, 2.6]; f.strang(ach, rad, 0, n=34); p = kurve(ach, 60)
    def male2(m): j = ((m['p'][:, None] - p[None]) ** 2).sum(2).argmin(1); t = j / 59; c = misch(A[None], B, stufe(0.25, 0.6, np.sin(t * 44)) * 0.9); m['c'] = misch(c, H, stufe(0.83, 0.87, t)); m['fell'] = np.full(len(t), 0.7, F); kaemme(m, np.gradient(p, axis=0)[j])
    zweimal(s.teile, 'schwanz', f, 2600, 1400, 0.8, male2); s.pfote('#f6eee4', '#a39cad', '#f2a7ab'); s.fertig()
def rentier():
    s = Tier('rentier', (5.6, 3.4, 3.6)); f = s.feld(); f.ell((0, 3.6, -1), (11.8, 11.4, 11.4)); f.ell((0, -3.6, 1), (9.8, 8, 9.6), 4); s.paar(f, (6.2, -3, 4), (5.0, 5.0, 5.6), 3); f.strang([(0, 0, 7), (0, -3.2, 10.6), (0, -5.0, 13.4)], [6.0, 5.6, 5.2], 3, n=9); s.paar(f, (2.6, -5.6, 14.2), (3.0, 2.7, 3.0), 1.8); f.ell((0, -8.6, 11.4), (3.4, 2.1, 3.8), 1.5); f.ell((0, -3.2, 14.6), (3.6, 2.8, 2.8), 1.6)
    for a, b, c, r in [((8, -3.4, 1), (12.4, -6.4, -0.6), (14.6, -9, -2.4), 3.6), ((7, -6.6, 1.6), (10.2, -11.4, 0.6), (11.4, -14.6, -0.8), 3.6), ((3.6, -8.4, 3), (5.4, -13.6, 2.8), (6.0, -17, 1.8), 3.3)]: s.spiegel(f, [a, b, c], [r, r * 0.7, 0.35], 1.7)
    s.spiegel(f, [(3.2, 8.4, 8.8), (6.0, 8.8, 7.4), (8.6, 7.4, 5)], [1.4, 1.7, 0.9], 2.6, 7); s.augen(f, 11.0)
    for p, r in [([(0, 13, 4), (-1.2, 14.6, 8.4), (-3.0, 12.4, 11.4)], 2.4), ([(0.6, 13.4, 3.6), (1.6, 16.2, 7.8), (2.4, 14.4, 11.2)], 2.4), ([(-0.8, 13.4, 2), (-1.2, 17.6, 4.4), (0.6, 19.4, 7)], 2.2), ([(1.8, 13, 2), (4.0, 15.4, 5), (5.4, 13.8, 8)], 1.9)]: f.strang(p, [r, r * 0.76, 0.3], 1.1, n=12)
    A, B, H = C('#a86c40'), C('#6a3b1e'), C('#f3dfc2')
    def male(P, x, y, z, m):
        n1 = rausch(P, 0.9, 3); c = misch(A[None], B, np.clip(stufe(6, 15, y) * 0.55 + stufe(3, 0, x) * stufe(-1, 5, y) * stufe(4, 7, z) * 0.4 + stufe(5, -9, z) * 0.35 + n1 * 0.12, 0, 1)); w = np.maximum(stufe(0.7, -0.7, y + 4.4 + n1 * 0.5 + 1.4 * stufe(10, 13, z)) * stufe(-6, -1, z), stufe(1.5, 1.28, q0(x - 5.6, y - 3.2) / 3.6 + n1 * 0.04) * stufe(3, 6, z) * 0.85); c = misch(c, H, w); return misch(c, C('#e88f6a'), 0.5 * stufe(1, 0.2, q0((x - 8.2) / 2.8, (y + 2.4) / 2.2)) * stufe(3, 6, z))
    s.kopf(f, male, lambda P, x, y, z: 0.5 + 0.35 * stufe(-7, -12, y) + 0.14 * stufe(10, 15, y), (-8.6, 4.8), (10.5, 14))
    s.ohr('ohr', [(0, -3, 0), (0, 2.0, 0), (0.4, 6.6, 0.2), (1.4, 11.4, 0.8)], [2.3, 3.7, 3.2, 0.5], [(0, 0.8, 0), (0.1, 3, 0), (0.5, 6.4, 0.2), (1.0, 9.0, 0.5)], [1.4, 2.4, 1.9, 0.4], (A, B), (C('#eab59c'), H, 3.0), [([(-1.0, -1, 0.5), (-0.6, 2.6, 2.0), (0.0, 5.0, 2.2)], 1.1), ([(1.0, -1, 0.5), (0.8, 2.2, 2.0), (0.8, 4.4, 2.2)], 1.1)], (1.5, 1.8), 2.4, L=0.4)
    f = Feld((-20, 6, -9), (20, 32, 8), 0.27); st = [[(3.4, 9.5, -2), (5.2, 15, -3), (9.4, 18.6, -2.4), (12.4, 23, -0.6), (12.0, 27.6, 0.6)], [(4.6, 13.4, -2.6), (4.2, 16.8, 0.4), (4.8, 19.4, 2.2)], [(8.6, 18.0, -2.6), (7.8, 21.6, -2.4), (8.2, 25, -1.6)], [(11.4, 20.8, -1.6), (14.4, 21.6, -0.6), (16.6, 24, 0.4)]]
    for i, p in enumerate(st): s.spiegel(f, p, [1.35, 1.35, 1.25, 1.1, 0.75] if i == 0 else [1.05, 0.95, 0.6], 1.1, 20 if i == 0 else 10)
    s.spiegel(f, [(3.2, 9, -2), (3.9, 11.6, -2.3)], [2.0, 1.75], 0.6, 4); P = f.punkte((slice(None),) * 3); f.d += (0.10 * np.sin(P[:, 1] * 3.1 + 3 * np.sin(P[:, 0] * 0.8)) + 0.12 * rausch(P, 0.9, 8)).reshape(f.d.shape)
    m = f.netz(5000, 0.8); m['c'] = misch(misch(C('#6b4427')[None], C('#a97b50'), stufe(0.4, 1, m['ao'])), C('#d9b98c'), stufe(20, 28, m['p'][:, 1]) * 0.7); s.teile['geweih'] = m; s.extra['ranken'] = st
    s.pfote('#4a2c18', '#7d4d2b', '#b98a6c'); s.fertig()
for n in sys.argv[1:] or ['baer', 'hase', 'katze', 'rentier']: globals()[n]()
