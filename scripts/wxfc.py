#!/usr/bin/env python3
"""SSL race-area wind forecast (Hansi 10 Dec: 'werde selbst zum Meteorologen der SSL').

Blends ten global models with local knowledge of the Guanabara Bay race area and writes wx.json for the app.
  fit : statistical post-processing trained on what was measured at Santos Dumont (METAR SBRJ, on the bay shore
        1.5 km from Marina da Gloria) since 10 Nov against what each model had forecast one day ahead.
        Ridge regression on: wind speed of 10 models (sea grid cell), u/v wind of GFS/ECMWF/ICON (the southerly
        component feeds the sea breeze), cloud, radiation, land temperature, pressure, the day's forecast maximum
        temperature / cloud / mean wind, and the hour-of-day climatology. Leave-one-day-out scores are stored.
  run : applies the model to the latest runs, then nudges the next six hours towards the latest METAR
        (nowcast, gain fading with lead time) and writes wx.json (Rio local hours 08-19, today + 3 days).
Runs in Actions only (the Claude container cannot reach the APIs).  python scripts/wxfc.py [fit|run]
"""
import json, sys, os, csv, io, math, datetime as dt, urllib.request
import numpy as np

LAT, LON = -22.9196, -43.17
START = "2026-11-10"
MODS = ["ecmwf_ifs", "ecmwf_ifs025", "ecmwf_aifs025_single", "gfs_seamless", "icon_seamless", "meteofrance_seamless",
        "ukmo_seamless", "gem_seamless", "jma_seamless", "cma_grapes_global"]
UVM = ["gfs_seamless", "ecmwf_ifs", "icon_seamless"]      # u/v predictors and direction blend
THM = ["gfs_seamless", "ecmwf_ifs"]                         # cloud / radiation / temperature / pressure
H0, H1 = 8, 19                                              # Rio local hours covered
LAM = 300.0
GAIN = [0.7, 0.55, 0.45, 0.4, 0.3, 0.2]                     # nowcast gain for +1 … +6 h (measured 10 Dec, issue 11-14 h; backtest 11 Dec: best of 5 variants)
DCW = 1.0                                                   # weight of the hour-of-day direction (was 2; backtest 11 Dec)
MODEL, OUT = "tools/wx/model.json", "wx.json"
UA = {"User-Agent": "Mozilla/5.0 (SSL Gold Cup app; wxfc)"}


def get(u, js=True, tries=3):
    err = None
    for _ in range(tries):
        try:
            r = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read()
            return json.loads(r) if js else r.decode("utf-8", "replace")
        except Exception as e:  # noqa
            err = e
    raise err


def rio(t):
    return t - dt.timedelta(hours=3)


def fa(a):
    return np.array([np.nan if v is None else v for v in a], float)


# ---------------------------------------------------------------- features
def features(F, times):
    """F: dict name -> array aligned with times (UTC datetimes). Returns (names, matrix without climatology)."""
    hr = np.array([rio(t).hour for t in times])
    day = np.array([rio(t).strftime("%Y-%m-%d") for t in times])
    cols, names = [], []
    for m in MODS:
        names.append("ws_" + m); cols.append(F["ws_" + m])
    for m in UVM:
        s, d = F["ws_" + m], np.radians(F["wd_" + m])
        names += ["u_" + m, "v_" + m]; cols += [-s * np.sin(d), -s * np.cos(d)]
    for m in THM:
        tl = F["tl_" + m]
        names += ["cc_" + m, "sw_" + m, "tl_" + m, "p_" + m]
        cols += [F["cc_" + m] / 100, F["sw_" + m] / 100, tl, F["p_" + m] - 1013]

        def agg(a, fn, a0, a1):
            o = np.full(len(a), np.nan)
            for d_ in set(day):
                k = (day == d_) & (hr >= a0) & (hr <= a1) & np.isfinite(a)
                if k.any():
                    o[day == d_] = fn(a[k])
            return o
        names += ["tmax_" + m, "ccd_" + m, "wsd_" + m]
        cols += [agg(tl, np.max, 9, 17), agg(F["cc_" + m] / 100, np.mean, 8, 15), agg(F["ws_" + m], np.mean, 10, 18)]
    return names, np.array(cols).T, hr, day


def cerr(a, b):
    return np.abs((a - b + 180) % 360 - 180)


# ---------------------------------------------------------------- fit
def load_obs():
    t = dt.datetime.utcnow() + dt.timedelta(days=1)
    q = (f"station=SBRJ&data=drct&data=sknt&data=gust&year1=2026&month1=11&day1=10&year2={t.year}&month2={t.month}&day2={t.day}"
         "&tz=Etc%2FUTC&format=onlycomma&latlon=no&missing=M&trace=T&direct=no&report_type=3&report_type=4")
    txt = get("https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?" + q, js=False)
    obs = {}
    for r in csv.DictReader(io.StringIO(txt)):
        if r["sknt"] == "M":
            continue
        tt = dt.datetime.strptime(r["valid"], "%Y-%m-%d %H:%M")
        if tt.minute:
            continue
        obs[tt] = (float(r["sknt"]), None if r["drct"] == "M" else float(r["drct"]))
    return obs


def load_train():
    end = (dt.datetime.utcnow() + dt.timedelta(days=1)).strftime("%Y-%m-%d")
    base = f"https://previous-runs-api.open-meteo.com/v1/forecast?latitude={LAT}&longitude={LON}&start_date={START}&end_date={end}&wind_speed_unit=kn&timezone=UTC"
    F, times = {}, None
    for m in MODS:
        hv = "wind_speed_10m_previous_day1,wind_direction_10m_previous_day1" + (",cloud_cover_previous_day1,pressure_msl_previous_day1" if m in THM else "")
        h = get(f"{base}&hourly={hv}&models={m}&cell_selection=sea")["hourly"]
        times = times or [dt.datetime.strptime(x, "%Y-%m-%dT%H:%M") for x in h["time"]]
        F["ws_" + m] = fa(h["wind_speed_10m_previous_day1"]); F["wd_" + m] = fa(h["wind_direction_10m_previous_day1"])
        if m in THM:
            F["cc_" + m] = fa(h["cloud_cover_previous_day1"]); F["p_" + m] = fa(h["pressure_msl_previous_day1"])
    for m in THM:
        h = get(f"{base}&hourly=shortwave_radiation_previous_day1,temperature_2m_previous_day1&models={m}&cell_selection=land")["hourly"]
        F["sw_" + m] = fa(h["shortwave_radiation_previous_day1"]); F["tl_" + m] = fa(h["temperature_2m_previous_day1"])
    return F, times


def fit():
    obs = load_obs(); F, times = load_train()
    names, A, hr, day = features(F, times)
    y = np.array([obs[t][0] if t in obs else np.nan for t in times])
    yd = np.array([obs[t][1] if t in obs and obs[t][1] is not None else np.nan for t in times])
    ok = np.isfinite(y) & (hr >= H0) & (hr <= H1) & np.all(np.isfinite(A), axis=1)
    days = sorted(set(day[ok]))
    if ok.sum() < 150 or len(days) < 15:
        raise SystemExit(f"too little training data: {ok.sum()} hours, {len(days)} days")

    def clim(tr):
        c = {h: float(y[tr & (hr == h)].mean()) for h in range(H0, H1 + 1) if (tr & (hr == h)).any()}
        return c

    def solve(tr):
        c = clim(tr); X = np.c_[A[tr], [c[h] for h in hr[tr]]]
        mu, sd = X.mean(0), X.std(0) + 1e-9
        Z = np.c_[(X - mu) / sd, np.ones(len(X))]
        R = LAM * np.eye(Z.shape[1]); R[-1, -1] = 0
        w = np.linalg.solve(Z.T @ Z + R, Z.T @ y[tr])
        return c, mu, sd, w

    def pred(mo, k):
        c, mu, sd, w = mo
        X = np.c_[A[k], [c.get(h, np.nan) for h in hr[k]]]
        return np.c_[(X - mu) / sd, np.ones(len(X))] @ w
    p = np.full(len(y), np.nan)
    for d_ in days:                                   # leave one day out
        p[(day == d_) & ok] = pred(solve(ok & (day != d_)), (day == d_) & ok)
    ev = ok & (hr >= 10) & (hr <= 18)
    e = p[ev] - y[ev]; old = F["ws_gfs_seamless"][ev] + 1.5 - y[ev]

    def dayr(a):
        dm = np.array([(a[ev & (day == d_)].mean(), y[ev & (day == d_)].mean()) for d_ in days if (ev & (day == d_)).any()])
        return float(np.corrcoef(dm[:, 0], dm[:, 1])[0, 1])
    sc = {"n": int(ev.sum()), "days": len(days), "mae": round(float(abs(e).mean()), 2), "bias": round(float(e.mean()), 2),
          "in3": round(float((abs(e) <= 3).mean()), 2), "r": round(float(np.corrcoef(p[ev], y[ev])[0, 1]), 2), "dayr": round(dayr(p), 2),
          "old_mae": round(float(abs(old).mean()), 2), "old_in3": round(float((abs(old) <= 3).mean()), 2),
          "old_dayr": round(dayr(F["ws_gfs_seamless"] + 1.5), 2)}
    c, mu, sd, w = solve(ok)
    cd = {}
    for h in range(H0, H1 + 1):
        k = ok & (hr == h) & np.isfinite(yd) & (y >= 4)
        cd[h] = [round(float(np.sin(np.radians(yd[k])).mean()), 3), round(float(np.cos(np.radians(yd[k])).mean()), 3)] if k.sum() > 3 else [0, 0]
    M = {"at": dt.datetime.utcnow().strftime("%Y-%m-%dT%H:%MZ"), "names": names + ["clim"], "mu": mu.round(4).tolist(), "sd": sd.round(4).tolist(),
         "w": w.round(4).tolist(), "clim": {str(k): round(v, 2) for k, v in c.items()}, "cdir": {str(k): v for k, v in cd.items()},
         "q": [round(float(v), 1) for v in np.percentile(e, [10, 25, 75, 90])], "score": sc, "lam": LAM,
         "last_obs": max(t for t in obs).strftime("%Y-%m-%dT%H:%MZ")}
    os.makedirs(os.path.dirname(MODEL), exist_ok=True)
    json.dump(M, open(MODEL, "w"), indent=0)
    print("fit", json.dumps(sc))
    return M


# ---------------------------------------------------------------- run
def live_fields():
    base = f"https://api.open-meteo.com/v1/forecast?latitude={LAT}&longitude={LON}&wind_speed_unit=kn&timezone=UTC&forecast_days=4&past_days=1"
    h = get(f"{base}&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m,cloud_cover,pressure_msl&cell_selection=sea&models=" + ",".join(MODS))["hourly"]
    times = [dt.datetime.strptime(x, "%Y-%m-%dT%H:%M") for x in h["time"]]
    n = len(times); nanv = np.full(n, np.nan)
    F = {}
    for m in MODS:
        F["ws_" + m] = fa(h.get("wind_speed_10m_" + m) or nanv); F["wd_" + m] = fa(h.get("wind_direction_10m_" + m) or nanv)
        if m in THM:
            F["cc_" + m] = fa(h.get("cloud_cover_" + m) or nanv); F["p_" + m] = fa(h.get("pressure_msl_" + m) or nanv)
    F["gust"] = fa(h.get("wind_gusts_10m_gfs_seamless") or nanv)
    h2 = get(f"{base}&hourly=shortwave_radiation,temperature_2m&cell_selection=land&models=" + ",".join(THM))["hourly"]
    for m in THM:
        F["sw_" + m] = fa(h2.get("shortwave_radiation_" + m) or nanv); F["tl_" + m] = fa(h2.get("temperature_2m_" + m) or nanv)
    return F, times


def latest_obs():
    try:
        r = get("https://aviationweather.gov/api/data/metar?ids=SBRJ&format=json&hours=3")
        r = [x for x in r if x.get("wspd") is not None and x.get("reportTime")]
        r.sort(key=lambda x: x["reportTime"])
        x = r[-1]
        t = dt.datetime.strptime(x["reportTime"][:16], "%Y-%m-%dT%H:%M")
        wd = x.get("wdir"); wd = float(wd) if isinstance(wd, (int, float)) else None
        return {"t": t, "ws": float(x["wspd"]), "wd": wd, "g": x.get("wgst"), "raw": x.get("rawOb", "")}
    except Exception as e:  # noqa
        print("obs failed", repr(e)[:200])
        return None


def run(M):
    F, times = live_fields()
    names, A, hr, day = features(F, times)
    assert names + ["clim"] == M["names"], "feature mismatch – refit"
    mu, sd, w = np.array(M["mu"]), np.array(M["sd"]), np.array(M["w"])
    X = np.c_[A, [M["clim"].get(str(h), np.nan) for h in hr]]
    Z = (X - mu) / sd
    miss = ~np.isfinite(Z); Z[miss] = 0.0                       # a missing model counts as 'average'
    p = np.c_[Z, np.ones(len(Z))] @ w
    inwin = (hr >= H0) & (hr <= H1)
    p[~inwin] = np.nan
    # too many models missing in an hour → no forecast for it
    p[miss[:, :len(MODS)].sum(1) > 4] = np.nan
    base = p.copy()
    ob = latest_obs(); nc = False
    now = dt.datetime.utcnow()
    if ob and (now - ob["t"]).total_seconds() < 80 * 60 and ob["t"] in times:
        i = times.index(ob["t"])
        if 10 <= hr[i] <= 18 and np.isfinite(base[i]):
            a = ob["ws"] - base[i]; nc = True
            p[i] = ob["ws"]
            for k, g in enumerate(GAIN, 1):
                if i + k < len(p) and np.isfinite(p[i + k]):
                    p[i + k] = base[i + k] + g * a
    p = np.clip(p, 1.0, 35.0)
    q = M["q"]; H = {}
    today = rio(now).strftime("%Y-%m-%d")
    for i, t in enumerate(times):
        if not np.isfinite(p[i]) or day[i] < today:
            continue
        cu, cv = M["cdir"].get(str(hr[i]), [0, 0])
        u = np.nanmean([np.sin(np.radians(F["wd_" + m][i])) for m in UVM]) if any(np.isfinite(F["wd_" + m][i]) for m in UVM) else 0.0
        v = np.nanmean([np.cos(np.radians(F["wd_" + m][i])) for m in UVM]) if any(np.isfinite(F["wd_" + m][i]) for m in UVM) else 0.0
        # 11 Dec (backtest tools/wx/backtest.py, 30 days): 1× hour-of-day direction instead of 2× and the measured
        # direction carried on with weight 3·e^(−lead/3) (was: only ≤2 h and only ≥4 kn). Mean error 25.6° → 24.9°,
        # on the one day without sea breeze (10 Dec, N wind all day while 2× climatology said SSE) 114° → 77°.
        u, v = u + DCW * cu, v + DCW * cv
        if ob and ob["wd"] is not None and ob["ws"] >= 3 and (now - ob["t"]).total_seconds() < 80 * 60:
            L = (t - ob["t"]).total_seconds() / 3600
            if 0 <= L <= 8:
                wgt = 3 * math.exp(-L / 3)
                u += wgt * math.sin(math.radians(ob["wd"])); v += wgt * math.cos(math.radians(ob["wd"]))
        d = round(math.degrees(math.atan2(u, v)) % 360)
        ws = float(p[i]); g = F["gust"][i]
        gust = min(max(1.3 * ws, g if np.isfinite(g) else 0), 1.8 * ws)
        sp = [m_ for m_ in (F["ws_" + m][i] for m in MODS) if np.isfinite(m_)]
        H[rio(t).strftime("%Y-%m-%dT%H:00")] = [round(ws, 1), round(gust, 1), d, round(max(0.5, ws - q[2]), 1), round(ws - q[1], 1),   # 11 Dec: q are percentiles of forecast − measured → measured = ws − q (sign was flipped)
                                                 round(min(sp), 1) if sp else None, round(max(sp), 1) if sp else None]
    out = {"v": 1, "at": now.strftime("%Y-%m-%dT%H:%MZ"), "nc": nc, "score": M["score"], "fit": M["at"], "q": M["q"], "h": H,
           "obs": ({"t": ob["t"].strftime("%Y-%m-%dT%H:%MZ"), "ws": ob["ws"], "wd": ob["wd"], "g": ob["g"], "raw": ob["raw"][:120]} if ob else None)}
    if len(H) < 6:
        print("too few hours – wx.json kept"); return
    old = None
    try:
        old = json.load(open(OUT))
    except Exception:  # noqa
        pass
    if old and old.get("h") == H and (old.get("obs") or {}).get("t") == (out["obs"] or {}).get("t"):
        print("same"); return
    json.dump(out, open(OUT, "w"), separators=(",", ":"))
    print("changed", len(H), "hours, nowcast", nc, "| today:", " ".join(f"{k[11:13]}h {v[0]:.0f}/{v[2]}°" for k, v in H.items() if k[:10] == today))


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "run"
    M = None
    try:
        M = json.load(open(MODEL))
    except Exception:  # noqa
        pass
    stale = not M or (dt.datetime.utcnow() - dt.datetime.strptime(M["at"], "%Y-%m-%dT%H:%MZ")).total_seconds() > 20 * 3600
    if mode == "fit" or stale:
        try:
            M = fit()
        except BaseException as e:  # noqa – keep yesterday's model if today's fit fails
            print("fit failed:", repr(e)[:300])
            if not M:
                raise
    if mode != "fit":
        run(M)
