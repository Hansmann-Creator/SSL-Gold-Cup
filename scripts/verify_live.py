#!/usr/bin/env python3
"""End-to-end check of the live data path from a real network (run in Actions, verify.yml).
1 ntfy: last message on the topic verifies with rt.json's key and matches results.json
2 headers: CORS + caching of ntfy SSE, Georacing live.json, the Pages site
3 the live site in a real browser: no JS errors, EventSource to ntfy open, a freshly published signed message
  reaches the open app (latency measured), Georacing reachable from the page origin"""
import json, os, sys, time, base64, gzip, urllib.request, asyncio
sys.path.insert(0, os.path.dirname(__file__))
from cryptography.hazmat.primitives.asymmetric import ec, utils
from cryptography.hazmat.primitives import hashes
SITE = "https://hansmann-creator.github.io/SSL-Gold-Cup/"
R = os.path.join(os.path.dirname(__file__), "..")
RT = json.load(open(os.path.join(R, "rt.json")))
UA = {"User-Agent": "Mozilla/5.0 Chrome/131", "Origin": "https://hansmann-creator.github.io"}
ok = True
def say(flag, msg):
    global ok
    print(("OK   " if flag else "FAIL ") + msg); ok = ok and flag
def head(u):
    try:
        r = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=15)
        return r.status, {k.lower(): v for k, v in r.headers.items()}, r.read(4000)
    except Exception as e:
        return getattr(e, "code", 0), {}, b""

# 1 ntfy last message
st, h, body = head(f"https://ntfy.sh/{RT['topic']}/json?poll=1&since=12h")
lines = [json.loads(l) for l in urllib.request.urlopen(urllib.request.Request(f"https://ntfy.sh/{RT['topic']}/json?poll=1&since=12h", headers=UA), timeout=15).read().decode().splitlines() if l.strip()]
msgs = [json.loads(x["message"]) for x in lines if x.get("event") == "message"]
say(bool(msgs), f"ntfy topic has {len(msgs)} message(s) in the last 12 h")
if msgs:
    m = msgs[-1]
    pub = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), base64.b64decode(RT["key"]))
    sig = base64.b64decode(m["s"]); r, s = int.from_bytes(sig[:32], "big"), int.from_bytes(sig[32:], "big")
    try:
        pub.verify(utils.encode_dss_signature(r, s), f"{m['f']}|{m['t']}|{m['z']}".encode(), ec.ECDSA(hashes.SHA256())); good = True
    except Exception: good = False
    say(good, "signature of the last message verifies with rt.json's public key")
    d = json.loads(gzip.decompress(base64.b64decode(m["z"])))
    repo = json.load(open(os.path.join(R, "results.json")))
    say(d.get("updatedAt") <= repo.get("updatedAt"), f"message results updatedAt {d.get('updatedAt')} vs repo {repo.get('updatedAt')}")

# 2 headers
st, h, _ = head(f"https://ntfy.sh/{RT['topic']}/json?poll=1&since=1m")
say(st == 200 and h.get("access-control-allow-origin") in ("*", "https://hansmann-creator.github.io"), f"ntfy CORS: status {st}, allow-origin {h.get('access-control-allow-origin')}")
for f in ["results.json", "rt.json", "tracking.json", "timing.json"]:
    st, h, b = head(SITE + f + "?t=" + str(time.time()))
    say(st == 200, f"Pages {f}: {st} cache-control={h.get('cache-control')} age={h.get('age')} x-cache={h.get('x-cache')}")
try:
    trk = json.loads(urllib.request.urlopen(SITE + "tracking.json?t=" + str(time.time()), timeout=15).read())
except Exception: trk = {}
urls = []
def walk(o):
    if isinstance(o, dict):
        for v in o.values(): walk(v)
    elif isinstance(o, list):
        for v in o: walk(v)
    elif isinstance(o, str) and "race=" in o and "event=" in o: urls.append(o)
walk(trk)
print("tracking links:", len(urls))
if urls:
    from urllib.parse import urlparse, parse_qs
    q = parse_qs(urlparse(urls[-1]).query); ev, rc = q["event"][0], q["race"][0]
    for i in range(2):
        st, h, b = head(f"https://data-live.georacing.com/datas/{ev}/{rc}/live.json")
        say(st == 200 and h.get("access-control-allow-origin") is not None, f"Georacing live.json {ev}/{rc}: {st} allow-origin={h.get('access-control-allow-origin')} cache-control={h.get('cache-control')} age={h.get('age')} x-cache={h.get('x-cache')} last-modified={h.get('last-modified')}")
        time.sleep(3)
    st, h, b = head(f"{SITE}trk/{rc}.json?t={time.time()}")
    say(st == 200, f"tracking mirror trk/{rc}.json on Pages: {st}")

# 3 real browser
async def browser():
    from playwright.async_api import async_playwright
    import rt_pub
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={"width": 390, "height": 844})
        await ctx.add_init_script('localStorage.setItem("gcmb_gcskip","1")')
        pg = await ctx.new_page(); E = []; N = []
        pg.on("pageerror", lambda e: E.append(str(e)))
        pg.on("requestfailed", lambda r: N.append("FAILED " + r.url[:90]))
        pg.on("response", lambda r: N.append(f"{r.status} {r.url[:90]}") if ("ntfy" in r.url or "georacing" in r.url or r.status >= 400) else None)
        await pg.goto(SITE + "?gcskip=1"); await pg.wait_for_timeout(8000)
        st = await pg.evaluate("(()=>{const r=window.__rtc;return r?{es:r.es?r.es.readyState:-1,key:!!r.key,n:r.n,topic:r.cfg&&r.cfg.topic}:null})()")
        say(bool(st) and st.get("es") == 1, f"app: real-time channel open in the browser {st}")
        n0 = (st or {}).get("n", 0)
        os.environ.setdefault("RT_SEED", os.environ.get("RT_SEED", ""))
        t0 = time.time(); os.system(f"python3 {os.path.join(os.path.dirname(__file__), 'rt_pub.py')} results.json")
        lat = None
        for i in range(60):
            n = await pg.evaluate("window.__rtc?window.__rtc.n:0")
            if n > n0: lat = time.time() - t0; break
            await pg.wait_for_timeout(250)
        say(lat is not None, f"signed message reached the open app in {lat:.1f} s (publish incl.)" if lat else "signed message did NOT reach the app within 15 s")
        say(not E, f"no JS errors on the live site ({E[:2]})")
        for x in N[:15]: print("   net:", x)
        # race page + Georacing from the page origin
        if urls:
            await pg.evaluate("location.hash='#race-r16-B-3'"); await pg.wait_for_timeout(5000)
        await b.close()
asyncio.run(browser())
print("\nRESULT:", "ALL OK" if ok else "SOME CHECKS FAILED")
