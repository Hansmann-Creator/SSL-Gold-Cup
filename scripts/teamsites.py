#!/usr/bin/env python3
"""Official team sites (xxx.sslgoldcup.com) + SSL store catalogue → ts.json, merch.json, img/ts/, img/merch/.

Per team (homepage): team logo, the team jersey without number (shop slider 'men jersey') and the captain's jersey
with number 10 – the difference of the two gives where and in which colour the number sits, so the app can print
any sailor's number on the official jersey. 'Theoretical Team Position' table (position 1–11 + names, matched to
roster.json). Store: every product of the WooCommerce Store API (shop.sslgoldcup.com, public; the shop itself is
'coming soon'), images mirrored.
Prints 'changed' when something changed. Runs in Actions (daily.yml + teamsites.yml); the Claude container can't
reach these hosts. Usage: python3 scripts/teamsites.py [--html DIR] (DIR = saved homepages <CODE>.html, testing)"""
import json, os, re, sys, io, html as H, hashlib, time, unicodedata, urllib.request
UA = {"User-Agent": "Mozilla/5.0 (compatible; GoldCupApp/1.0; +https://hansmann-creator.github.io/SSL-Gold-Cup/)"}
TI = json.load(open("teaminfo.json", encoding="utf-8"))
RO = json.load(open("roster.json", encoding="utf-8"))
FIX = json.load(open("tools/teamsites/num_fix.json", encoding="utf-8"))
os.makedirs("img/ts", exist_ok=True); os.makedirs("img/merch", exist_ok=True)

def get(u, binary=False, t=30):
    for i in range(2):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t) as r:
                b = r.read(); return b if binary else b.decode("utf-8", "replace")
        except Exception as e:
            err = e; time.sleep(1)
    print("fetch failed", u, err, file=sys.stderr); return None

def txt(s): return re.sub(r"\s+", " ", H.unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()
def fold(s): return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn")
def full(u): return re.sub(r"-\d+x\d+(\.\w+)$", r"\1", u)

from PIL import Image, ImageChops

def img_open(u):
    b = get(u, True, 40)
    if not b: return None
    try:
        im = Image.open(io.BytesIO(b)); im.load(); return im
    except Exception: return None

def knock_mask(im, thr=26):
    """mask of everything NOT connected to the four corners through near-white pixels (None when the corners aren't white)"""
    from PIL import ImageDraw
    im = im.convert("RGBA"); w, h = im.size
    cs = [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]
    if not all(min(im.getpixel(c)[:3]) >= 238 and im.getpixel(c)[3] > 200 for c in cs): return None
    rgb = im.convert("RGB")
    for c in cs: ImageDraw.floodfill(rgb, c, (255, 0, 254), thresh=thr)
    return Image.eval(ImageChops.difference(rgb, Image.new("RGB", im.size, (255, 0, 254))).convert("L"), lambda v: 0 if v == 0 else 255)

def knock(im, thr=26):
    """store photos shot on white: corner flood fill (fallback without rembg)"""
    m = knock_mask(im, thr); im = im.convert("RGBA")
    if m is None: return im
    im.putalpha(ImageChops.multiply(im.getchannel("A"), m)); return im

def is_cut(im):
    """(2.31) the picture already comes cut out (transparent PNG) – 502 of 545 store pictures do. These are used AS THEY ARE:
    in 2.30 they went through rembg as RGB (transparent area turned black), which broke edges and ate parts (ARG 'LANGE' jersey)."""
    if not ("A" in im.getbands() or (im.mode == "P" and "transparency" in im.info)): return False
    a = im.convert("RGBA").getchannel("A"); return sum(a.histogram()[:16]) > 0.02 * a.width * a.height

_RB = None
def cutout(im):
    """only for pictures shot on white: AI background removal (rembg, isnet-general-use) united with the corner flood fill –
    rembg alone cut a notch into the SSL white cap, the flood fill alone eats white parts touching the background."""
    global _RB
    if is_cut(im): return im.convert("RGBA")
    try:
        if _RB is None:
            from rembg import new_session
            _RB = new_session("isnet-general-use")
        from rembg import remove
        src = im.convert("RGB")
        if max(src.size) < 600:  # tiny store pictures: upscale first so the mask follows the edges
            f = 600 / max(src.size); src = src.resize((round(src.width * f), round(src.height * f)), Image.LANCZOS)
        out = remove(src, session=_RB, post_process_mask=True)
        a = out.getchannel("A")
        if a.getbbox() is None or sum(a.histogram()[200:]) < 0.05 * a.width * a.height: return knock(im)
        km = knock_mask(src)
        if km is not None: a = ImageChops.lighter(a, km)
        out = src.convert("RGBA"); out.putalpha(a); return out
    except Exception as e:
        print("rembg failed, flood fill:", e); return knock(im)

def save(im, path, h=None, w=None, q=84, kn=False):
    im = im.convert("RGBA")
    if kn: im = cutout(im)
    bb = im.getchannel("A").getbbox()
    if bb: im = im.crop(bb)
    # (2.31) scale with premultiplied alpha – a plain RGBA resize pulls the colour of the invisible pixels into the edge (dark/light fringe)
    f = min(1, (h / im.height) if h else 1, (w / im.width) if w else 1)
    if f < 1: im = im.convert("RGBa").resize((round(im.width * f), round(im.height * f)), Image.LANCZOS).convert("RGBA")
    im.save(path, "WEBP", quality=q, method=6, alpha_quality=100, exact=False)
    return [im.width, im.height]

def num_box(plain, cpt):
    """where the captain's '10' sits on the jersey: bbox (relative to the cropped plain jersey) + colour"""
    a = plain.convert("RGBA"); b = cpt.convert("RGBA").resize(a.size)
    bb = a.getchannel("A").getbbox()
    if not bb: return None
    a = a.crop(bb); b = b.crop(bb)
    d = ImageChops.difference(a.convert("RGB"), b.convert("RGB")).convert("L").point(lambda v: 255 if v > 60 else 0)
    W, Hh = d.size
    # numbers sit on the chest: ignore the outer 20 % (sleeves) and the bottom third
    m = Image.new("L", d.size, 0); m.paste(255, (int(W * .2), int(Hh * .12), int(W * .8), int(Hh * .7)))
    d = ImageChops.multiply(d, m)
    box = d.getbbox()
    if not box: return None
    x0, y0, x1, y1 = box
    if (y1 - y0) < Hh * .04 or (x1 - x0) > W * .5: return None
    px = [b.getpixel((x, y))[:3] for x in range(x0, x1, 2) for y in range(y0, y1, 2) if d.getpixel((x, y))]
    px.sort(key=lambda c: sum(c)); c = px[len(px) // 2] if px else (0, 0, 0)
    return {"cx": round((x0 + x1) / 2 / W, 4), "cy": round((y0 + y1) / 2 / Hh, 4), "h": round((y1 - y0) / Hh, 4), "w2": round((x1 - x0) / W, 4), "col": "#%02x%02x%02x" % c}

def match_names(raw, code):
    """names on the team site → roster names of the same team (accent/case-insensitive, all tokens of a roster name present)"""
    raw = re.sub(r"\s+", " ", raw.replace("|", " ")).strip()
    if not raw: return []
    f = fold(raw); toks = set(re.findall(r"[a-z]+", f)); out = []
    for s in (RO.get(code) or {}).get("s", []):
        nm = s[0]; t = re.findall(r"[a-z]+", fold(nm))
        if len(t) >= 2 and t[0] in toks and t[-1] in toks: out.append(nm)
    if out: return out
    return [raw.title() if raw.isupper() else raw]

POS = {"bow": "bow", "mid-bow": "midbow", "midbow": "midbow", "mid bow": "midbow", "pit": "pit", "grinder": "grinder", "trimmer": "trimmer",
       "main trimmer": "main", "helm": "helm", "helms": "helm", "tactician": "tactician", "captain": "captain", "floater": "floater", "tbd": "floater"}

def team(code, local):
    s = open(f"{local}/{code}.html", encoding="utf-8").read() if local else get(f"https://{code.lower()}.sslgoldcup.com/")
    if not s: return None
    T = {"url": f"https://{code.lower()}.sslgoldcup.com/"}
    # team emblem = first picture of the 'The Captain' block (images-infos); the header 'custom-logo' is the SSL47 sail graphic
    ib = re.search(r'images-infos[^>]*>\s*<img[^>]+src="([^"]+)"', s)
    lg = ib if ib and "front" not in ib.group(1) else None
    if lg and not local:
        im = img_open(full(lg.group(1))) or img_open(lg.group(1))
        if im:
            T["logo"] = "img/ts/" + code + "-logo.webp"; T["logo_wh"] = save(im, T["logo"], h=420)
    # shop slider of the team site
    prods = []
    for m in re.finditer(r'ssl-shop-product.*?url\(([^)]+)\).*?ssl-product-title[^>]*>([^<]*)<.*?ssl-product-price[^>]*>([^<]*)<.*?href="([^"]*)"', s, re.S):
        prods.append({"img": H.unescape(m.group(1)).strip("'\""), "t": txt(m.group(2)), "p": txt(m.group(3)), "u": m.group(4)})
    T["shop"] = prods
    jm = next((p for p in prods if re.search(r"\bmen'?s? (?:jersey|shirt)", p["t"], re.I) and "women" not in p["t"].lower()), None) \
        or next((p for p in prods if re.search(r"women'?s? (?:jersey|shirt)", p["t"], re.I)), None) \
        or next((p for p in prods if re.search(r"jersey|shirt", p["t"], re.I) and not re.search(r"captain", p["t"], re.I)), None)
    jc = next((p for p in prods if re.search(r"captain", p["t"], re.I) and re.search(r"jersey|shirt", p["t"], re.I)), None)
    info = re.findall(r'class="d-block img-info img-sm" src="([^"]+)"', s)
    cpt_u = full(jc["img"]) if jc else next((u for u in info if "cpt" in u.lower()), None)
    if jm and not local:
        pl = img_open(full(jm["img"])) or img_open(jm["img"])
        if pl:
            T["jer"] = "img/ts/" + code + "-jersey.webp"; T["jer_wh"] = save(pl, T["jer"], h=640)
            cp = img_open(cpt_u) if cpt_u else None
            if cp:
                T["cap"] = "img/ts/" + code + "-jersey-c.webp"; save(cp, T["cap"], h=640)
                nb = num_box(pl, cp)
                if nb: T["num"] = nb
            fx = FIX.get(code)
            if fx == "svg":
                for k in ("jer", "jer_wh", "cap", "num"): T.pop(k, None)
            elif fx == "none": T.pop("num", None)
            elif isinstance(fx, dict): T["num"] = {**FIX["STD"], **(T.get("num") or {}), **fx}
    # theoretical team position table (mobile table: one cell per position)
    i = s.find("tableteam-mob"); i = i if i >= 0 else s.find("ssl-table-theo-team")
    pos = []
    if i >= 0:
        tb = s[i:s.find("</table>", i)]
        for td in re.findall(r'<td class="ssl-name">(.*?)</td>', tb, re.S):
            n = re.search(r"ssl-circle[^>]*>\s*([^<]*)<", td); p = re.search(r"ssl-position[^>]*>\s*([^<]*)<", td)
            nm = re.search(r"ssl-name-info[^>]*>(.*?)</div>", td, re.S)
            if not n or not n.group(1).strip().isdigit(): continue
            lab = txt(p.group(1)) if p else ""
            raw = txt(nm.group(1).replace("<", " <")) if nm else ""
            pos.append({"n": int(n.group(1)), "p": POS.get(lab.lower(), lab.lower()), "lab": lab, "raw": raw, "nm": match_names(raw, code)})
    T["pos"] = pos
    return T

def merch():
    out, page = [], 1
    while page < 20:
        s = get(f"https://shop.sslgoldcup.com/wp-json/wc/store/v1/products?per_page=100&page={page}")
        if not s: break
        try: L = json.loads(s)
        except Exception: break
        if not L: break
        out += L; page += 1
        if len(L) < 100: break
    return out

def main():
    local = sys.argv[sys.argv.index("--html") + 1] if "--html" in sys.argv else None
    try: old = json.load(open("ts.json", encoding="utf-8"))
    except Exception: old = {}
    TS = {"t": {}}
    for c in TI:
        try: t = team(c, local)
        except Exception as e:
            print("team failed", c, e, file=sys.stderr); t = None
        if t is None and c in old.get("t", {}): t = old["t"][c]      # keep yesterday's data when a site is down
        if t: TS["t"][c] = t
        time.sleep(.2)
    changed = json.dumps(TS, sort_keys=True) != json.dumps({"t": old.get("t", {})}, sort_keys=True)
    json.dump(TS, open("ts.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    if local: print("local test", len(TS["t"])); return
    # store catalogue
    P = merch()
    names = {fold(v["name"]): k for k, v in TI.items()}
    names.update({"czechia": "CZE", "south korea": "KOR", "great britain": "GBR", "antigua": "ANT", "usa": "USA"})
    try: oldm = json.load(open("merch.json", encoding="utf-8"))
    except Exception: oldm = {"p": []}
    prev = {p["id"]: p for p in oldm.get("p", [])}
    try: DROP = set(json.load(open("tools/teamsites/merch_drop.json", encoding="utf-8"))["ids"])
    except Exception: DROP = set()
    M = []
    for p in P:
        pid = p.get("id"); nm = txt(p.get("name", ""))
        if pid in DROP: continue
        pr = p.get("prices") or {}
        try: price = int(pr.get("price") or 0) / (10 ** int(pr.get("currency_minor_unit") or 0))
        except Exception: price = None
        cats = [txt(c.get("name", "")) for c in p.get("categories", [])]
        team_c = None
        for c in cats + [nm.split(" Captain")[0].split(" women")[0].split(" men")[0]]:
            if fold(c) in names: team_c = names[fold(c)]; break
        imgs = []
        for n, im in enumerate((p.get("images") or [])[:3]):
            u = im.get("src");
            if not u: continue
            fn = f"img/merch/{pid}-{n}-{hashlib.md5(u.encode()).hexdigest()[:6]}v.webp"  # v (2.31) = cut-out originals kept as they are, white-background photos cut out (u = 2.30 rembg on everything, t = flood fill)
            if not os.path.exists(fn):
                x = img_open(u)
                if not x: continue
                try: save(x, fn, h=900, w=900, q=80, kn=True)
                except Exception: continue
            imgs.append(fn)
        if not imgs and pid in prev: imgs = prev[pid].get("img", [])
        kind = "cap" if re.search(r"captain", nm, re.I) else "women" if re.search(r"women", nm, re.I) else "jersey" if re.search(r"jersey", nm, re.I) else \
               "bricks" if any("brick" in c.lower() for c in cats) else "head" if any(c in ("Caps", "Headwear") for c in cats) else \
               "pants" if re.search(r"pant", nm, re.I) else "wear"
        M.append({"id": pid, "n": nm, "pr": price, "cur": pr.get("currency_code", "USD"), "sym": (pr.get("currency_symbol") or "$"),
                  "c": team_c, "k": kind, "cat": cats, "img": imgs, "sd": txt(p.get("short_description", ""))[:600],
                  "d": txt(p.get("description", ""))[:1500], "stock": bool(p.get("is_in_stock", True))})
    if M or not oldm.get("p"):
        newm = {"p": M}
        if json.dumps(newm, sort_keys=True) != json.dumps({"p": oldm.get("p", [])}, sort_keys=True): changed = True
        json.dump(newm, open("merch.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        keep = {f for p in newm.get("p", []) for f in p.get("img", [])}
        for f in (os.listdir("img/merch") if len(newm.get("p", [])) >= 100 else []):
            if "img/merch/" + f not in keep: os.remove("img/merch/" + f)
    print(("changed" if changed else "unchanged"), len(TS["t"]), "teams,", len(M), "products")

if __name__ == "__main__":
    main()
