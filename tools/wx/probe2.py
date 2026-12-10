import json, urllib.request, sys, os, traceback, datetime
OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True)
H={"User-Agent":"Mozilla/5.0 Chrome/131"}
def get(u,js=True):
    r=urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=90).read()
    return json.loads(r) if js else r.decode("utf-8","replace")
def save(n,o):
    json.dump(o,open(os.path.join(OUT,n),"w"))
def tryget(u,js=True):
    try: return get(u,js),None
    except urllib.error.HTTPError as ex: return None,f"{ex.code} {ex.read()[:300]!r}"
    except Exception as ex: return None,str(ex)[:300]
log={}
t=datetime.datetime.utcnow()
q=f"station=SBRJ&station=SBGL&station=SBAF&data=drct&data=sknt&data=gust&data=tmpf&year1=2026&month1=11&day1=10&year2={t.year}&month2={t.month}&day2={t.day+1}&tz=Etc%2FUTC&format=onlycomma&latlon=no&missing=M&trace=T&direct=no&report_type=3&report_type=4"
d,e=tryget("https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?"+q,False); save("metar.json",d); log["metar"]=e or len(d)
for nm,u in {"avwx":"https://aviationweather.gov/api/data/metar?ids=SBRJ,SBGL&format=json&hours=8","avwx_taf":"https://aviationweather.gov/api/data/taf?ids=SBRJ,SBGL&format=json","iem_cur":"https://mesonet.agron.iastate.edu/json/current.py?station=SBRJ&network=BR__ASOS"}.items():
    d,e=tryget(u); save(nm+".json",d); log[nm]=e or "ok"
la,lo=-22.9196,-43.17
MODELS=["best_match","ecmwf_ifs025","ecmwf_ifs","ecmwf_aifs025_single","gfs_seamless","gfs_graphcast025","icon_seamless","meteofrance_seamless","ukmo_seamless","gem_seamless","jma_seamless","cma_grapes_global","bom_access_global","kma_seamless"]
end=(t+datetime.timedelta(days=1)).strftime("%Y-%m-%d")
res={}
for cs in ["sea","land"]:
    for mo in MODELS:
        hv="wind_speed_10m,wind_speed_10m_previous_day1,wind_speed_10m_previous_day2,wind_direction_10m,wind_direction_10m_previous_day1,wind_gusts_10m,temperature_2m,cloud_cover,shortwave_radiation,pressure_msl"
        u=f"https://previous-runs-api.open-meteo.com/v1/forecast?latitude={la}&longitude={lo}&start_date=2026-11-10&end_date={end}&hourly={hv}&wind_speed_unit=kn&timezone=UTC&models={mo}&cell_selection={cs}"
        d,e=tryget(u)
        if d: res[f"{cs}|{mo}"]={"lat":d.get("latitude"),"lon":d.get("longitude"),"el":d.get("elevation"),"h":d["hourly"]}
        else: log[f"pr {cs} {mo}"]=e
save("pr.json",res); log["pr_n"]=len(res)
# live multi-model call as the production script would do it
u=f"https://api.open-meteo.com/v1/forecast?latitude={la}&longitude={lo}&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m&wind_speed_unit=kn&timezone=UTC&forecast_days=4&past_days=1&cell_selection=sea&models="+",".join(MODELS)
d,e=tryget(u); save("fc.json",d); log["fc"]=e or "ok"
m,e=tryget(f"https://marine-api.open-meteo.com/v1/marine?latitude=-22.94&longitude=-43.14&hourly=sea_surface_temperature&start_date=2026-11-10&end_date={end}&timezone=UTC"); save("sst.json",m); log["sst"]=e or "ok"
save("log.json",log); print(json.dumps(log,indent=1)[:4000])
