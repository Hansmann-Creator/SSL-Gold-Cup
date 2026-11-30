"""Probe: team sites (fresh HTML + images), shop, article feed. Writes /tmp/out."""
import json, os, re, time, urllib.request, urllib.parse
UA={"User-Agent":"Mozilla/5.0 (compatible; GoldCupApp/1.0)"}
O="/tmp/out"; [os.makedirs(O+"/"+d,exist_ok=True) for d in ("team","img","wp","shop")]
log={}
def getb(u,t=30):
    try:
        with urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=t) as r: return r.read(), r.headers.get("Content-Type",""), r.geturl()
    except Exception as e: return None, str(e), u
def put(p,b): open(p,"wb").write(b)
codes=json.load(open("teaminfo.json")).keys()
imgs=set()
for c in list(codes)+["BEL"]:
    b,ct,u=getb(f"https://{c.lower()}.sslgoldcup.com/")
    log[c]=bool(b)
    if not b: continue
    s=b.decode("utf-8","replace"); put(f"{O}/team/{c}.html",b)
    for m in re.findall(r'https://[a-z]+\.sslgoldcup\.com/wp-content/uploads/[^"\')\s]+\.(?:png|jpe?g|webp|svg)',s):
        if re.search(r'-\d+x\d+\.',m) and "819x1024" not in m: continue
        imgs.add(m)
    time.sleep(.2)
# download only logo / jersey / product / boat images (not news photos)
want=[u for u in imgs if re.search(r'/sites/\d+/20\d\d/\d\d/[^/]+$',u) or "the-boat" in u or "dots/" in u]
for u in sorted(want):
    n=re.sub(r'[^A-Za-z0-9._-]','_',u.split("://")[1])
    if len(n)>180: n=n[-180:]
    b,ct,_=getb(u)
    if b and len(b)<6e6: put(f"{O}/img/{n}",b)
# shop
for u in ["https://shop.sslgoldcup.com/","https://shop.sslgoldcup.com/wp-json/wc/store/v1/products?per_page=100","https://shop.sslgoldcup.com/wp-json/wc/store/products?per_page=100","https://shop.sslgoldcup.com/product/hungary-jersey/"]:
    b,ct,fu=getb(u); log["shop "+u]=[bool(b),ct[:80],fu]
    if b: put(f"{O}/shop/{re.sub(r'[^a-z0-9]','_',u[8:])[:80]}",b)
# article site
W="https://sslgoldcup.worldofsailors.com"
for u in ["/feed/","/news/feed/","/wp-json/","/wp-json/wp/v2/posts?per_page=50&_fields=id,date,date_gmt,modified_gmt,link,title,categories,featured_media","/wp-json/wp/v2/categories?per_page=100","/news/","/wp-json/wp/v2/posts?per_page=6"]:
    t0=time.time(); b,ct,fu=getb(W+u); log["wp "+u]=[bool(b),ct[:60],fu,round(time.time()-t0,2), len(b) if b else 0]
    if b: put(f"{O}/wp/{re.sub(r'[^a-z0-9]','_',u)[:70]}",b)
b,ct,fu=getb(W+"/no-sun-but-golden-racing-as-1-16-finals-conclude/")
if b: put(f"{O}/wp/article.html",b)
# headers for caching
try:
    r=urllib.request.urlopen(urllib.request.Request(W+"/feed/",headers=UA),timeout=20); log["feedhdr"]=dict(r.headers)
except Exception as e: log["feedhdr"]=str(e)
json.dump(log,open(O+"/log.json","w"),indent=1)
print(json.dumps(log,indent=1)[:3000])
