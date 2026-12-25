"""Formen aus weich verschmolzenen Körpern (Abstandsfelder): rechnen, vernetzen, färben, als JS-Modul ablegen."""
import numpy as np, base64, json
from skimage.measure import marching_cubes
from scipy.ndimage import map_coordinates, gaussian_filter
import fast_simplification as fs
F = np.float32
def v(*a): return np.array(a, F)
def kurve(pts, n):
    """Catmull-Rom durch pts, n Punkte; funktioniert für Orte und für Radien."""
    p = np.asarray(pts, F); p = p[:, None] if p.ndim == 1 else p
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); t = np.linspace(0, len(p) - 1, n); i = np.minimum(t.astype(int), len(p) - 2); f = (t - i)[:, None]
    a, b, c, d = q[i], q[i + 1], q[i + 2], q[i + 3]
    r = 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3)
    return r.astype(F) if np.asarray(pts).ndim > 1 else r[:, 0].astype(F)
def dreh(rx=0, ry=0, rz=0):
    cx, sx, cy, sy, cz, sz = np.cos(rx), np.sin(rx), np.cos(ry), np.sin(ry), np.cos(rz), np.sin(rz)
    return (np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])).astype(F)
def ell(P, c, r, R=None):
    q = P - v(*c)
    if R is not None: q = q @ R
    r = v(*r); a = np.linalg.norm(q / r, axis=1); b = np.linalg.norm(q / (r * r), axis=1); return a * (a - 1) / np.maximum(b, 1e-6)
def kegel(P, a, b, ra, rb):
    pa, ba = P - a, b - a; h = np.clip(pa @ ba / max(1e-6, ba @ ba), 0, 1); return np.linalg.norm(pa - h[:, None] * ba, axis=1) - (ra + (rb - ra) * h)
def smin(a, b, k):
    if k <= 0: return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * 0.25
class Feld:
    def __init__(s, lo, hi, h):
        s.lo, s.h = v(*lo), h; s.n = np.ceil((v(*hi) - s.lo) / h).astype(int) + 1; s.d = np.full(s.n, 50, F)
        s.ax = [s.lo[i] + h * np.arange(s.n[i], dtype=F) for i in range(3)]
    def box(s, lo, hi):
        a = np.clip(np.floor((np.asarray(lo) - s.lo) / s.h).astype(int), 0, s.n - 1); b = np.clip(np.ceil((np.asarray(hi) - s.lo) / s.h).astype(int) + 1, 1, s.n); return tuple(slice(i, max(j, i + 1)) for i, j in zip(a, b))
    def punkte(s, b): g = np.meshgrid(*[s.ax[i][b[i]] for i in range(3)], indexing='ij'); return np.stack([q.ravel() for q in g], 1)
    def tu(s, f, lo, hi, k=0, minus=False):
        m = 2.5 + k; b = s.box(np.asarray(lo) - m, np.asarray(hi) + m); P = s.punkte(b); q = f(P).reshape(s.d[b].shape)
        s.d[b] = -smin(-s.d[b], q, k) if minus else smin(s.d[b], q, k)
    def ell(s, c, r, k=0, R=None, minus=False): m = max(r); s.tu(lambda P: ell(P, c, r, R), v(*c) - m, v(*c) + m, k, minus)
    def strang(s, pts, rad, k=0, n=12, minus=False, flach=None):
        """Schlauch mit wechselnder Dicke entlang einer Kurve. flach: (Achse, Faktor) drückt ihn zusammen."""
        p = kurve(pts, n); r = np.maximum(kurve(rad, n), 0.05); M = r.max()
        def f(P):
            d = None
            for i in range(n - 1):
                q = kegel(P, p[i], p[i + 1], r[i], r[i + 1]); d = q if d is None else np.minimum(d, q)
            return d
        s.tu(f, p.min(0) - M, p.max(0) + M, k, minus)
    def ecke(s, P, feld=None): return map_coordinates(s.d if feld is None else feld, ((P - s.lo) / s.h).T, order=1, mode='nearest')
    def netz(s, ziel, glatt=0.7, iso=0.0):
        d = gaussian_filter(s.d, glatt) if glatt else s.d; V, T, _, _ = marching_cubes(d, iso); V = V.astype(F); T = T[:, ::-1].astype(np.int32)
        for a in (4, 4, 6, 7, 8):
            if len(T) > ziel * 1.03: V, T = fs.simplify(np.ascontiguousarray(V), np.ascontiguousarray(T).astype(np.uint32), target_count=ziel, agg=a)
        G = [map_coordinates(g, V.T, order=1) for g in np.gradient(d)]; N = np.stack(G, 1); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6)
        V = (V * s.h + s.lo).astype(F); T = T.astype(np.int64); a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
        if (np.cross(b - a, c - a) * N[T[:, 0]]).sum(1).mean() < 0: T = T[:, ::-1]
        ao = np.zeros(len(V), F)
        for i, h in enumerate([0.5, 1.1, 2.0, 3.4]): ao += np.maximum(0, h - s.ecke(V + N * h, d)) / h * [0.3, 0.3, 0.25, 0.2][i]
        return dict(p=V, n=N.astype(F), t=T, ao=np.clip(1 - ao, 0, 1))
def stufe(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def farbe(h): c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; return np.array(c, F)
def misch(a, b, t): return a + (b - a) * t[:, None]
def rausch(P, s, seed=0):
    r = np.random.default_rng(seed); o = 0
    for i in range(4): k = r.normal(size=3) * s * (1 + 0.6 * i); o = o + np.sin(P @ k.astype(F) + r.random() * 6.28) / 4
    return o
def kaemme(m, k):
    """Kämmrichtung k je Punkt, in die Fläche gelegt."""
    N = m['n']; k = k - N * (k * N).sum(1, keepdims=True); m['kamm'] = k / np.maximum(np.linalg.norm(k, axis=1, keepdims=True), 1e-3)
def zweimal(teile, name, f, fein, grob, glatt, male):
    """Feines Netz für die Haut, grobes für die Fellschalen darüber, beide gleich bemalt."""
    for n, z in ((name, fein), (name + 'F', grob)): m = f.netz(z, glatt); male(m); teile[n] = m
def pack(m):
    """p int16, n int8, farbe uint8 (sRGB, AO im 4. Kanal), Fell: Länge und Kämmrichtung int8; Dreiecke uint16"""
    p = m['p']; lo, hi = p.min(0), p.max(0); q = np.round((p - lo) / (hi - lo) * 65535).astype('<u2'); e = lambda a: base64.b64encode(a.tobytes()).decode()
    o = dict(lo=lo.round(4).tolist(), hi=hi.round(4).tolist(), v=len(p), p=e(q), n=e(np.round(m['n'] * 127).astype('i1')), c=e(np.round(np.clip(np.column_stack([m['c'], m['ao']]), 0, 1) * 255).astype('u1')), t=e(m['t'].astype('<u2')))
    assert len(p) < 65536, len(p)
    if 'fell' in m: o['f'] = e(np.round(np.clip(np.column_stack([m['kamm'], m['fell']]), -1, 1) * 127).astype('i1'))
    if 'si' in m: o['si'] = e(m['si'].astype('u1')); o['sw'] = e(np.round(m['sw'] * 255).astype('u1'))
    return o
def schreibe(pfad, teile, extra):
    d = {k: pack(m) for k, m in teile.items()}
    with open(pfad, 'w') as f: f.write('/* Von werkstatt/figuren erzeugt, nicht von Hand ändern. */\nexport default ' + json.dumps(dict(teile=d, **extra), separators=(',', ':')) + ';\n')
    for k, m in teile.items(): print(k, len(m['p']), 'Punkte', len(m['t']), 'Dreiecke')
def hoehen(f, x, y, z0=-4, z1=24):
    """Vorderste Fläche über einem Raster: worauf Mund und Brauen liegen."""
    zs = np.arange(z1, z0, -0.12, dtype=F); out = np.full((len(y), len(x)), z0, F)
    X, Y = np.meshgrid(x, y); offen = np.ones(X.shape, bool)
    for z in zs:
        d = f.ecke(np.stack([X.ravel(), Y.ravel(), np.full(X.size, z)], 1).astype(F)).reshape(X.shape); t = offen & (d <= 0); out[t] = z; offen &= ~t
    return out
