"""Wind forecast check (8 Dec, Hansi: 'Wetter- und Windvorhersage mangelhaft'). Runs in Actions (container can't reach
the APIs). Collects observed wind (Georacing boat-park weather station per race, METAR SBRJ Santos Dumont ~1.5 km
from the marina) and Open-Meteo forecasts (several models, several grid points, day-0 and day-1 runs) for the event."""
import json, urllib.request, urllib.parse, datetime, sys, os, re, traceback
OUT = sys.argv[1] if len(sys.argv) > 1 else "wxprobe"; os.makedirs(OUT, exist_ok=True)
H = {"User-Agent": "Mozilla/5.0 Chrome/131", "Referer": "https://player.georacing.com/"}
def get(u, js=True):
    r = urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=60).read()
    return json.loads(r) if js else r.decode("utf-8", "replace")
def save(n, o):
    with open(os.path.join(OUT, n), "w") as f: json.dump(o, f)
log = {}
# 1) Georacing weathers per race
try:
    races = []
    for e in get("https://player.georacing.com/datas/applications/app_46.json").get("events", []):
        if "2026" not in e.get("name", "") or "Qualif" in e.get("name", ""): continue
        for x in get(f"https://player.georacing.com/datas/{e['id']}/races.json"):
            try: a = get(f"https://player.georacing.com/datas/{e['id']}/{x['id']}/all.json")
            except Exception as ex: races.append({"ev": e["name"], "name": x.get("name"), "err": str(ex)}); continue
            races.append({"ev": e["name"], "name": x.get("name"), "start": x.get("start_time"), "w": a.get("weathers") or [],
                          "wkeys": sorted({k for w in a.get("weathers") or [] for k in w})})
    save("georacing.json", races); log["georacing"] = len(races)
except Exception: log["georacing_err"] = traceback.format_exc()
# 2) METAR SBRJ (IEM archive)
try:
    q = "station=SBRJ&station=SBGL&data=drct&data=sknt&data=gust&year1=2026&month1=11&day1=17&year2=2026&month2=12&day2=9&tz=Etc%2FUTC&format=onlycomma&latlon=no&missing=M&trace=T&direct=no&report_type=3&report_type=4"
    save("metar.json", get("https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?" + q, js=False)); log["metar"] = 1
except Exception: log["metar_err"] = traceback.format_exc()
PTS = {"app": (-22.9196, -43.1700), "bay": (-22.905, -43.150), "inner": (-22.925, -43.160), "mouth": (-22.945, -43.145), "sea": (-22.99, -43.12)}
MODELS = "best_match,ecmwf_ifs025,ecmwf_aifs025_single,gfs_seamless,icon_seamless,meteofrance_seamless,ukmo_seamless,gem_seamless,jma_seamless,cma_grf_cn,kma_seamless,bom_access_global"
HV = "wind_speed_10m,wind_direction_10m,wind_gusts_10m"
for nm, (la, lo) in PTS.items():
    try:
        u = f"https://historical-forecast-api.open-meteo.com/v1/forecast?latitude={la}&longitude={lo}&start_date=2026-11-17&end_date=2026-12-08&hourly={HV}&wind_speed_unit=kn&timezone=UTC&models={MODELS}"
        save(f"hf_{nm}.json", get(u)); log["hf_" + nm] = 1
    except Exception as ex: log["hf_" + nm + "_err"] = str(ex)[:300]
# 3) day-1 runs (what the app showed the day before) at the app point
for nm in ["app", "bay"]:
    la, lo = PTS[nm]
    try:
        hv = "wind_speed_10m,wind_speed_10m_previous_day1,wind_direction_10m_previous_day1,wind_speed_10m_previous_day2"
        u = f"https://previous-runs-api.open-meteo.com/v1/forecast?latitude={la}&longitude={lo}&start_date=2026-11-17&end_date=2026-12-08&hourly={hv}&wind_speed_unit=kn&timezone=UTC&models=best_match,ecmwf_ifs025,gfs_seamless,icon_seamless,meteofrance_seamless,ukmo_seamless"
        save(f"pr_{nm}.json", get(u)); log["pr_" + nm] = 1
    except Exception as ex: log["pr_" + nm + "_err"] = str(ex)[:300]
# 4) today's forecast, all models
try:
    la, lo = PTS["app"]
    u = f"https://api.open-meteo.com/v1/forecast?latitude={la}&longitude={lo}&hourly={HV}&wind_speed_unit=kn&timezone=America%2FSao_Paulo&forecast_days=4&models={MODELS}"
    save("fc_now.json", get(u)); log["fc_now"] = 1
except Exception as ex: log["fc_now_err"] = str(ex)[:300]
save("log.json", log); print(json.dumps(log, indent=1)[:3000])
