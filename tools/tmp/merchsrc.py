import json, os, re, io, sys, urllib.request, hashlib, time
from PIL import Image
UA={"User-Agent":"Mozilla/5.0 (compatible; GoldCupApp/1.0)"}
def get(u,t=40):
    for i in range(2):
        try:
            with urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=t) as r: return r.read(), r.headers.get("content-type")
        except Exception as e: err=e; time.sleep(1)
    print("fail",u,err); return None,None
os.makedirs("out/st",exist_ok=True); os.makedirs("out/tm",exist_ok=True)
rep={"store":[],"team":{},"media":{}}
P=[];pg=1
while pg<20:
    b,_=get(f"https://shop.sslgoldcup.com/wp-json/wc/store/v1/products?per_page=100&page={pg}")
    if not b: break
    L=json.loads(b)
    if not L: break
    P+=L; pg+=1
    if len(L)<100: break
json.dump(P,open("out/store_raw.json","w"))
def info(b):
    im=Image.open(io.BytesIO(b)); im.load()
    w,h=im.size; hasA="A" in im.getbands() or im.mode=="P" and "transparency" in im.info
    r=im.convert("RGBA"); cs=[r.getpixel(c) for c in [(0,0),(w-1,0),(0,h-1),(w-1,h-1)]]
    return im,{"fmt":im.format,"mode":im.mode,"wh":[w,h],"alpha":hasA,"corners":cs}
def store(im,path):
    if im.mode in ("RGBA","LA","P"): im.convert("RGBA").save(path+".webp","WEBP",lossless=True,quality=90,method=4)
    else: im.convert("RGB").save(path+".jpg","JPEG",quality=95)
for p in P:
    for n,i in enumerate((p.get("images") or [])[:3]):
        u=i.get("src"); b,ct=get(u)
        if not b: continue
        try: im,inf=info(b)
        except Exception as e: print("bad",u,e); continue
        fn=f"out/st/{p['id']}-{n}"; store(im,fn)
        rep["store"].append({"id":p["id"],"n":p.get("name"),"i":n,"u":u,**inf})
T=json.load(open("ts.json"))["t"]
for c,t in T.items():
    code=c.lower()
    b,_=get(f"https://{code}.sslgoldcup.com/wp-json/wp/v2/media?per_page=100")
    if b:
        try: rep["media"][c]=[m.get("source_url") for m in json.loads(b)]
        except Exception: rep["media"][c]="err"
    seen=set()
    for s in t.get("shop",[]):
        u=re.sub(r"-\d+x\d+(\.\w+)$",r"\1",s["img"])
        if u in seen: continue
        seen.add(u); b,_=get(u)
        if not b: continue
        try: im,inf=info(b)
        except Exception: continue
        nm=os.path.basename(u).rsplit(".",1)[0]
        fn=f"out/tm/{c}-{nm}"; store(im,fn)
        rep["team"].setdefault(c,[]).append({"u":u,"t":s["t"],"shopu":s["u"],**inf})
json.dump(rep,open("out/report.json","w"),indent=1)
print(len(rep["store"]),"store imgs", sum(len(v) for v in rep["team"].values()),"team imgs")
