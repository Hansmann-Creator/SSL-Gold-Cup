"""Temporary (Actions): fetch athlete pages of the official team sites for sailors without a photo.
Input tools/photos/qf_targets.json {CODE:[names]}; output ap/<CODE>|<name>.<ext> originals + ap/index.json"""
import json, os, re, sys, html, unicodedata, urllib.request
sys.path.insert(0, "scripts")
from profiles import fetch
UA = {"User-Agent": "Mozilla/5.0 (compatible; GoldCupApp/1.0)"}
def tok(s):
    s = "".join(ch for ch in unicodedata.normalize("NFD", s) if unicodedata.category(ch) != "Mn").lower()
    return [w for w in re.split(r"[^a-z]+", s) if len(w) > 1]
T = json.load(open("tools/photos/qf_targets.json", encoding="utf-8"))
os.makedirs("ap", exist_ok=True); idx = {}
for c, names in T.items():
    s = fetch(f"https://{c.lower()}.sslgoldcup.com/") or ""
    links = {}
    for u, t in re.findall(r'<a[^>]+href="(https?://[^"]+/athlete/[^"]+)"[^>]*>(.*?)</a>', s, re.S):
        t = re.sub(r"<[^>]+>", " ", html.unescape(t)).strip()
        if t: links.setdefault(u, t)
    for nm in names:
        nt = set(tok(nm)); best = None; bs = 0
        for u, t in links.items():
            sc = len(nt & set(tok(t)))
            if sc > bs: bs, best = sc, u
        e = {"page": best, "score": bs}
        if best and bs >= 2:
            p = fetch(best) or ""
            m = re.search(r'<meta[^>]+property="og:image"[^>]+content="([^"]+)"', p)
            imgs = re.findall(r'<img[^>]+src="([^"]+/wp-content/uploads/[^"]+)"', p)
            e["og"] = m.group(1) if m else None; e["imgs"] = imgs[:8]
            for i, u in enumerate(([e["og"]] if e["og"] else []) + imgs[:6]):
                try:
                    b = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read()
                    fn = f"ap/{c}__{re.sub('[^A-Za-z]+','-',nm)}__{i}" + os.path.splitext(u.split('?')[0])[1][:5]
                    open(fn, "wb").write(b); e.setdefault("files", []).append([fn, u])
                except Exception as x: pass
        idx[f"{c}|{nm}"] = e
json.dump(idx, open("ap/index.json", "w"), ensure_ascii=False, indent=1)
print(sum(1 for v in idx.values() if v.get("files")), "of", len(idx))
