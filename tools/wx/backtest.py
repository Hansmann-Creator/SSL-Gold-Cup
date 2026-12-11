#!/usr/bin/env python3
"""Backtest of the SSL wind forecast (scripts/wxfc.py) against METAR SBRJ – direction blend and nowcast variants.
Runs in Actions (needs the APIs). Every day since START is replayed with leave-one-day-out models: for each issue
hour 09–16 Rio the latest METAR is known and the next 1–6 hours (inside 10–18 Rio) are scored.
Written 11 Dec after 10 Dec: forecast said 8–9 kn SSE for 14–16 h, measured 2–5 kn N (no sea breeze, AP over A).
  python tools/wx/backtest.py > backtest.txt"""
import sys, math, json, datetime as dt
import numpy as np
sys.path.insert(0, "scripts")
import wxfc as W

obs = W.load_obs()
F, times = W.load_train()
names, A, hr, day = W.features(F, times)
N = len(times)
y = np.array([obs[t][0] if t in obs else np.nan for t in times])
yd = np.array([obs[t][1] if t in obs and obs[t][1] is not None else np.nan for t in times])
ok = np.isfinite(y) & (hr >= W.H0) & (hr <= W.H1) & np.all(np.isfinite(A), axis=1)
days = sorted(set(day[ok]))
print("hours", int(ok.sum()), "days", len(days), days[0], "…", days[-1])


def solve(tr):
    c = {h: float(y[tr & (hr == h)].mean()) for h in range(W.H0, W.H1 + 1) if (tr & (hr == h)).any()}
    X = np.c_[A[tr], [c[h] for h in hr[tr]]]
    mu, sd = X.mean(0), X.std(0) + 1e-9
    Z = np.c_[(X - mu) / sd, np.ones(len(X))]
    R = W.LAM * np.eye(Z.shape[1]); R[-1, -1] = 0
    return c, mu, sd, np.linalg.solve(Z.T @ Z + R, Z.T @ y[tr])


p = np.full(N, np.nan)          # leave-one-day-out day-ahead speed
cdir = {}                       # leave-one-day-out hour-of-day direction (unit-vector mean, wind >= 4 kn)
for d_ in days:
    tr = ok & (day != d_)
    c, mu, sd, w = solve(tr)
    k = (day == d_) & ok
    X = np.c_[A[k], [c.get(h, np.nan) for h in hr[k]]]
    p[k] = np.c_[(X - mu) / sd, np.ones(len(X))] @ w
    cd = {}
    for h in range(W.H0, W.H1 + 1):
        m = tr & (hr == h) & np.isfinite(yd) & (y >= 4)
        cd[h] = (float(np.sin(np.radians(yd[m])).mean()), float(np.cos(np.radians(yd[m])).mean())) if m.sum() > 3 else (0.0, 0.0)
    cdir[d_] = cd

# model direction vector (mean of unit vectors of GFS/ECMWF/ICON)
mu_ = np.zeros(N); mv_ = np.zeros(N)
for i in range(N):
    us = [math.sin(math.radians(F["wd_" + m][i])) for m in W.UVM if np.isfinite(F["wd_" + m][i])]
    vs = [math.cos(math.radians(F["wd_" + m][i])) for m in W.UVM if np.isfinite(F["wd_" + m][i])]
    mu_[i] = np.mean(us) if us else 0.0; mv_[i] = np.mean(vs) if vs else 0.0

idx = {t: i for i, t in enumerate(times)}
north = set()                    # days without sea breeze: measured 14–16 h mostly from the northern half
for d_ in days:
    k = (day == d_) & (hr >= 14) & (hr <= 16) & np.isfinite(yd)
    if k.sum() >= 2 and np.mean(np.cos(np.radians(yd[k]))) > 0.3:
        north.add(d_)
print("days without sea breeze (14–16 h from N):", sorted(north))


def dirv(i, d_, cw, ob=None, lead=0, pers=None):
    u, v = mu_[i], mv_[i]
    cu, cv = cdir[d_].get(int(hr[i]), (0, 0))
    u += cw * cu; v += cw * cv
    if ob is not None and pers:
        wgt = pers(lead)
        u += wgt * math.sin(math.radians(ob)); v += wgt * math.cos(math.radians(ob))
    return math.degrees(math.atan2(u, v)) % 360


cur = lambda L: 3 if L == 0 else (1.5 if L <= 2 else 0)          # current wxfc: only ≤2 h, only ob >= 4 kn
dec = lambda L: 3.0 * math.exp(-L / 3.0)                          # decaying persistence
dec2 = lambda L: 4.0 * math.exp(-L / 4.0)
DV = {  # name: (clim weight, persistence fn, min obs speed)
    "current 2×clim+pers≤2h(≥4kn)": (2, cur, 4),
    "models only": (0, None, 99),
    "models+1×clim": (1, None, 99),
    "models+2×clim (no obs)": (2, None, 99),
    "models+1×clim+pers e^-L/3 (≥3kn)": (1, dec, 3),
    "models+2×clim+pers e^-L/3 (≥3kn)": (2, dec, 3),
    "models+1×clim+pers 4e^-L/4 (≥3kn)": (1, dec2, 3),
    "models+0.5×clim+pers 4e^-L/4 (≥3kn)": (0.5, dec2, 3),
}
GV = {
    "no nowcast": [0] * 6,
    "current .7 .55 .45 .4 .3 .2": W.GAIN,
    ".85 .75 .65 .55 .5 .45": [.85, .75, .65, .55, .5, .45],
    ".9 .85 .8 .75 .7 .65": [.9, .85, .8, .75, .7, .65],
    "1 1 1 1 1 1 (pure shift)": [1] * 6,
}
se = {g: {L: [] for L in range(1, 7)} for g in GV}; se_n = {g: [] for g in GV}
de = {g: {L: [] for L in range(0, 7)} for g in DV}; de_n = {g: [] for g in DV}
dda = {g: [] for g in DV}   # day-ahead (no obs) direction error, all target hours 10–18
for i in range(N):
    if not (ok[i] and 10 <= hr[i] <= 18 and np.isfinite(yd[i]) and y[i] >= 3):
        continue
    for g, (cw, _, _) in DV.items():
        dda[g].append(W.cerr(dirv(i, day[i], cw), yd[i]))
for d_ in days:
    for h0 in range(9, 17):
        i0 = next((i for i in range(N) if day[i] == d_ and hr[i] == h0 and ok[i]), None)
        if i0 is None or not np.isfinite(p[i0]):
            continue
        a = y[i0] - p[i0]
        for L in range(1, 7):
            i = i0 + L
            if i >= N or day[i] != d_ or not (10 <= hr[i] <= 18) or not ok[i] or not np.isfinite(p[i]):
                continue
            for g, G in GV.items():
                e = abs(p[i] + G[L - 1] * a - y[i]); se[g][L].append(e)
                if d_ in north: se_n[g].append(e)
        ob = yd[i0] if np.isfinite(yd[i0]) else None
        for L in range(0, 7):
            i = i0 + L
            if i >= N or day[i] != d_ or not (10 <= hr[i] <= 18) or not np.isfinite(yd[i]) or y[i] < 3:
                continue
            for g, (cw, pf, mn) in DV.items():
                o = ob if (ob is not None and y[i0] >= mn) else None
                e = W.cerr(dirv(i, d_, cw, o, L, pf), yd[i]); de[g][L].append(e)
                if d_ in north: de_n[g].append(e)

print("\n== SPEED: nowcast gain variants – MAE kn by lead (issue 09–16 h, targets 10–18 h) ==")
print(f"{'variant':34s}" + "".join(f" +{L}h  " for L in range(1, 7)) + "  all   noSB")
for g in GV:
    allv = sum((se[g][L] for L in range(1, 7)), [])
    print(f"{g:34s}" + "".join(f"{np.mean(se[g][L]):5.2f} " for L in range(1, 7)) + f" {np.mean(allv):5.2f} {np.mean(se_n[g]) if se_n[g] else float('nan'):5.2f}")
print("n per lead:", [len(se['no nowcast'][L]) for L in range(1, 7)])

print("\n== DIRECTION day-ahead (no obs): median / mean / within 45° (targets 10–18 h, wind >= 3 kn) ==")
for g, v in dda.items():
    v = np.array(v); print(f"{g:40s} med {np.median(v):5.1f}  mean {v.mean():5.1f}  ≤45° {np.mean(v <= 45):.2f}  n {len(v)}")
print("\n== DIRECTION with latest METAR – median error by lead 0–6 h, plus mean, ≤45° and days without sea breeze ==")
for g in DV:
    allv = np.array(sum((de[g][L] for L in range(0, 7)), []))
    print(f"{g:40s}" + "".join(f"{np.median(de[g][L]):5.0f}" for L in range(0, 7)) + f" | mean {allv.mean():5.1f} ≤45° {np.mean(allv <= 45):.2f} | noSB mean {np.mean(de_n[g]) if de_n[g] else float('nan'):5.1f}")

print("\n== 10 Dec replay (issue 11/13/14 h) ==")
for h0 in (11, 13, 14):
    i0 = next((i for i in range(N) if day[i] == "2026-12-10" and hr[i] == h0), None)
    if i0 is None or not np.isfinite(p[i0]):
        print(h0, "no data"); continue
    a = y[i0] - p[i0]
    row = []
    for L in range(1, 6):
        i = i0 + L
        if hr[i] > 18: break
        ob = yd[i0] if np.isfinite(yd[i0]) else None
        row.append(f"{hr[i]}h obs {y[i]:.0f}kn/{yd[i] if np.isfinite(yd[i]) else -1:.0f}° | cur {p[i]+W.GAIN[L-1]*a:.1f} {dirv(i,'2026-12-10',2,ob if y[i0]>=4 else None,L,cur):.0f}° | "
                   f"new {p[i]+[.85,.75,.65,.55,.5,.45][L-1]*a:.1f} {dirv(i,'2026-12-10',1,ob if y[i0]>=3 else None,L,dec2):.0f}°")
    print(f"issue {h0}h (obs {y[i0]:.0f} kn {yd[i0] if np.isfinite(yd[i0]) else -1:.0f}°, day-ahead {p[i0]:.1f}):"); print("   " + "\n   ".join(row))
