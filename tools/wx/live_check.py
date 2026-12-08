"""8 Dec: check the live app's wind numbers against the API it calls and METAR SBRJ (runs in Actions)."""
import json, urllib.request, asyncio, sys
H={"User-Agent":"Mozilla/5.0"}
def get(u,js=True):
    r=urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=60).read();return json.loads(r) if js else r.decode()
out={}
B="https://api.open-meteo.com/v1/forecast?latitude=-22.9196&longitude=-43.1700&hourly=wind_speed_10m,wind_gusts_10m,wind_direction_10m&wind_speed_unit=kn&timezone=America%2FSao_Paulo&start_date=2026-12-08&end_date=2026-12-09"
for k,q in {"app_gfs_sea":"&models=gfs_seamless&cell_selection=sea","old_best_land":""}.items():
    try:
        d=get(B+q);h=d["hourly"];out[k]={"cell":[d["latitude"],d["longitude"]],"h":{t[5:16]:[h["wind_speed_10m"][i],h["wind_gusts_10m"][i],h["wind_direction_10m"][i]] for i,t in enumerate(h["time"]) if 9<=int(t[11:13])<=18}}
    except Exception as e: out[k]=str(e)
try: out["metar"]=get("https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?station=SBRJ&data=drct&data=sknt&data=gust&year1=2026&month1=12&day1=7&year2=2026&month2=12&day2=9&tz=America%2FSao_Paulo&format=onlycomma&latlon=no&missing=M&report_type=3&report_type=4",False).splitlines()[-30:]
except Exception as e: out["metar"]=str(e)
async def ui():
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b=await p.chromium.launch();ctx=await b.new_context(viewport={"width":390,"height":844},locale="en-US");pg=await ctx.new_page()
        await pg.add_init_script("localStorage.setItem('lang','en')")
        await pg.goto("https://hansmann-creator.github.io/SSL-Gold-Cup/?v=wx"+str(__import__('time').time()));await pg.wait_for_timeout(8000)
        r={}
        for key in ["race-r4-D-1","race-r4-A-2","race-r4-C-2"]:
            await pg.goto("https://hansmann-creator.github.io/SSL-Gold-Cup/#"+key);await pg.wait_for_timeout(5000)
            r[key]={"rhp":await pg.evaluate("[...document.querySelectorAll('#pg .rhp')].map(e=>e.innerText)")}
            try:
                await pg.click("#pg [data-wxo]",timeout=4000);await pg.wait_for_timeout(5000)
                r[key]["sheet"]=await pg.evaluate("(document.querySelector('#tmd .tb')||{}).innerText||''")
                await pg.keyboard.press("Escape");await pg.wait_for_timeout(500)
            except Exception as e: r[key]["sheet_err"]=str(e)[:200]
        await pg.screenshot(path=sys.argv[1]+"/shot.png")
        await b.close();return r
try: out["ui"]=asyncio.run(ui())
except Exception as e: out["ui"]=str(e)[:500]
json.dump(out,open(sys.argv[1]+"/wx_live.json","w"),indent=1,ensure_ascii=False)
