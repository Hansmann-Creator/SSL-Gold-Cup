"""Temporary probe (runs in Actions): Georacing data of one finished race + header facts, for the in-app live map rebuild."""
import json, urllib.request, os, sys, time, gzip
sys.path.insert(0, "scripts")
from ticker import race_key
H = {"User-Agent": "Mozilla/5.0 Chrome/131", "Referer": "https://player.georacing.com/"}
GEOD = "https://player.georacing.com/datas/"; GEOL = "https://data-live.georacing.com/datas/"
OUT = "geo_out"; os.makedirs(OUT, exist_ok=True)
info = {"now": time.time(), "races": {}, "heads": {}}
def raw(u, head=None):
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=40) as r:
            b = r.read()
            if head is not None: info["heads"][head] = {"status": r.status, "len": len(b), "h": dict(r.headers), "at": time.time()}
            return b
    except Exception as ex:
        if head is not None: info["heads"][head] = {"err": str(ex)}
        return None
app = json.loads(raw(GEOD + "applications/app_46.json"))
want = {"r4|A|3": 1, "r4|B|3": 0, "r4|D|3": 0}
for e in app.get("events", []):
    if "2026" not in e.get("name", "") or "Qualif" in e.get("name", ""): continue
    rs = json.loads(raw(f"{GEOD}{e['id']}/races.json") or b"[]")
    for x in rs:
        k = race_key(e["name"], x.get("name"))
        info["races"][f"{e['id']}/{x['id']}"] = {"k": k, "ev": e["name"], "name": x.get("name"), "start": x.get("start_time"), "end": x.get("end_time"), "keys": sorted(x.keys())}
        if k not in want: continue
        tag = k.replace("|", "_"); base = f"{GEOD}{e['id']}/{x['id']}/"
        a = raw(base + "all.json", tag + "_all")
        if a: open(f"{OUT}/{tag}_all.json", "wb").write(a)
        for nm, u in (("live", f"{GEOL}{e['id']}/{x['id']}/live.json"), ("live_player", base + "live.json")):
            b = raw(u, f"{tag}_{nm}")
            if b: open(f"{OUT}/{tag}_{nm}.json", "wb").write(b)
        if want[k]:
            day = (x.get("start_time") or "")[:10].replace("-", "_")
            for i in range(0, 60):
                b = raw(f"{base}positions/{day}__r{i}__positions.bin", f"{tag}_bin{i}")
                if b is None:
                    if i > 6: break
                    continue
                open(f"{OUT}/{tag}_{day}__r{i}.bin", "wb").write(b)
json.dump(info, open(f"{OUT}/info.json", "w"), indent=1)
print(json.dumps({k: v for k, v in info["heads"].items() if "bin" not in k}, indent=1)[:6000])
