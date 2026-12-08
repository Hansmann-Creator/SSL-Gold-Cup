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
MODELS = ["best_match","ecmwf_ifs025","ecmwf_ifs","ecmwf_aifs025_single","gfs_seamless","gfs_global","icon_seamless","icon_global","meteofrance_seamless","meteofrance_arpege_world","ukmo_seamless","ukmo_global_deterministic_10km","gem_seamless","jma_seamless","cma_grf_global","kma_seamless","bom_access_global"]
HV = "wind_speed_10m,wind_direction_10m,wind_gusts_10m"
def tryget(u):
    try: return get(u), None
    except urllib.error.HTTPError as ex: return None, f"{ex.code} {ex.read()[:200]!r}"
    except Exception as ex: return None, str(ex)[:200]
res = {}
for cs in ["land", "sea", "nearest"]:
    for nm, (la, lo) in PTS.items():
        for mo in MODELS:
            if cs != "sea" and nm not in ("app",): continue
            u = f"https://historical-forecast-api.open-meteo.com/v1/forecast?latitude={la}&longitude={lo}&start_date=2026-11-17&end_date=2026-12-08&hourly={HV}&wind_speed_unit=kn&timezone=UTC&models={mo}&cell_selection={cs}"
            d, e = tryget(u)
            if d: res[f"{cs}|{nm}|{mo}"] = {"lat": d.get("latitude"), "lon": d.get("longitude"), "el": d.get("elevation"), "h": d["hourly"]}
            else: log[f"hf {cs} {nm} {mo}"] = e
save("hf.json", res); log["hf_n"] = len(res)
for cs in ["land", "sea"]:
    la, lo = PTS["app"]
    hv = "wind_speed_10m,wind_speed_10m_previous_day1,wind_direction_10m,wind_direction_10m_previous_day1,wind_gusts_10m"
    u = f"https://previous-runs-api.open-meteo.com/v1/forecast?latitude={la}&longitude={lo}&start_date=2026-11-17&end_date=2026-12-08&hourly={hv}&wind_speed_unit=kn&timezone=UTC&models=best_match,ecmwf_ifs025,gfs_seamless,icon_seamless,meteofrance_seamless,ukmo_seamless&cell_selection={cs}"
    d, e = tryget(u); save(f"pr_{cs}.json", d) if d else log.__setitem__("pr_" + cs, e)
for cs in ["land", "sea"]:
    la, lo = PTS["app"]
    u = f"https://api.open-meteo.com/v1/forecast?latitude={la}&longitude={lo}&hourly={HV}&wind_speed_unit=kn&timezone=America%2FSao_Paulo&forecast_days=4&models=best_match,meteofrance_seamless,ukmo_seamless,ecmwf_ifs025,gfs_seamless,icon_seamless&cell_selection={cs}"
    d, e = tryget(u); save(f"fc_{cs}.json", d) if d else log.__setitem__("fc_" + cs, e)
save("log.json", log); print(json.dumps(log, indent=1)[:3000])
