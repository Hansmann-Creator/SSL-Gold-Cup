#!/usr/bin/env python3
"""Official race articles from sslgoldcup.worldofsailors.com → art.json + img/art/.

The site has no RSS feed and its WordPress REST API answers 403, so the news listing (/news/) is read and every
new article page is fetched once. Per article: publish time, author, title, body (cleaned, images mirrored),
and the race keys it covers – a per-race post ('Group A, Race 4 – …') maps to one race, a day post is cut into
sections at its 'Group X, Race N' headings. Quotes (“…” in <em>, speaker in the <strong> before) are extracted
per section. Summaries/translations are NOT written here: Claude writes them into artsum.json (see CLAUDE.md).

Prints 'changed' when art.json changed. Usage: python3 scripts/articles.py [--all] [--html DIR]
  --all   re-read every article in the listing (default: only new ones + the 3 newest, which may still be edited)
  --html  read pages from a local folder instead of the web (testing)"""
import json, os, re, sys, io, html as H, hashlib, time, urllib.request, urllib.parse
BASE = "https://sslgoldcup.worldofsailors.com"
UA = {"User-Agent": "Mozilla/5.0 (compatible; GoldCupApp/1.0; +https://hansmann-creator.github.io/SSL-Gold-Cup/)"}
OUT, IMGD = "art.json", "img/art"
ROUNDS = {"1-32": "r32", "1-16": "r16", "1-8": "r8", "1-4": "r4", "1-2": "sf", "semi": "sf", "petit": "pf", "final": "f"}

def get(u, binary=False, t=25):
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t) as r:
            b = r.read()
            return b if binary else b.decode("utf-8", "replace")
    except Exception as e:
        print("fetch failed", u, e, file=sys.stderr)
        return None

def txt(s):
    s = re.sub(r"<br\s*/?>", " ", s or "")
    s = re.sub(r"<[^>]+>", "", s)
    return re.sub(r"\s+", " ", H.unescape(s)).strip()

def round_of(cls, title):
    c = (cls or "") + " " + (title or "").lower()
    for k, v in ROUNDS.items():
        if re.search(r"(?<![0-9])" + re.escape(k) + r"(?:-finals|\s*finals)", c): return v
    if "semi" in c: return "sf"
    if "petit" in c: return "pf"
    if re.search(r"category-[^ ]*-finals?(?:\s|$)", c) and "1-" not in c: return "f"
    return None

GR = re.compile(r"group\s+([a-d])\s*,?\s*race\s+(\d)", re.I)
FR = re.compile(r"(?:^|\W)(final|petit final|semi[- ]?final\s*\d?)\s*,?\s*race\s+(\d)", re.I)

def key_of(head, rnd):
    h = head or ""
    # 12 Dec: semi-finals and the Grand Final have one race per group – accept 'Grand Final …', 'Semi-final A/1 …', 'SF B …' too
    # 13 Dec: the Petit Final (race for 3rd place) is a race of its own
    if re.search(r"petit[- ]?final|small\s*final|race\s+for\s+(?:3rd|third)|3rd[- ]place\s+(?:race|final)", h, re.I): return "pf|A|1"
    if re.search(r"grand\s*final", h, re.I) and not re.search(r"semi", h, re.I): return "f|A|1"
    m = GR.search(h)
    if m and rnd: return f"{'f' if rnd == 'f' else rnd}|{'A' if rnd == 'f' else m.group(1).upper()}|{m.group(2)}"
    if rnd == "sf":
        m = re.search(r"(?:semi[- ]?finals?|\bsf)\s*(?:group\s*)?([ab12])\b", h, re.I)
        if m: return "sf|" + {"1": "A", "2": "B"}.get(m.group(1), m.group(1).upper()) + "|1"
    if rnd == "f" and re.search(r"\bfinal\b", h, re.I) and not re.search(r"semi|petit", h, re.I): return "f|A|1"
    return None

def body_of(page):
    i = page.find('class="entry-content')
    if i < 0: return ""
    i = page.find(">", i) + 1
    depth, j = 1, i
    for m in re.finditer(r"<(/?)div\b", page[i:]):
        depth += -1 if m.group(1) else 1
        if depth == 0:
            j = i + m.start(); break
    return page[i:j]

def credit(u, alt=""):
    if re.search(r"/ssl-gold-cup-mart-\d+", u): return "Martina Orsini"     # her watermark is on these (checked 30 Nov)
    m = re.search(r"©[-_ ]*([A-Za-zÀ-ÿ]+(?:[-_ ][A-Za-zÀ-ÿ]+)?)", urllib.parse.unquote(u + " " + alt))
    return m.group(1).replace("-", " ").replace("_", " ") if m else ""

def mirror(u, slug, n, cache):
    """download an article picture once → img/art/<slug>-<n>.webp (max 1200 px wide)"""
    if u in cache: return cache[u]
    from PIL import Image
    os.makedirs(IMGD, exist_ok=True)
    name = f"{slug[:60]}-{n}-{hashlib.md5(u.encode()).hexdigest()[:6]}.webp"
    p = f"{IMGD}/{name}"
    if not os.path.exists(p):
        b = get(u, True, 40)
        if not b: return None
        try:
            im = Image.open(io.BytesIO(b)); im = im.convert("RGB")
            if im.width > 1200: im = im.resize((1200, round(im.height * 1200 / im.width)), Image.LANCZOS)
            im.save(p, "WEBP", quality=78, method=5)
        except Exception as e:
            print("image failed", u, e, file=sys.stderr); return None
    try:
        from PIL import Image
        with Image.open(p) as im: wh = [im.width, im.height]
    except Exception: wh = None
    cache[u] = {"s": p, "wh": wh}
    return cache[u]

def clean_html(frag, imgs):
    """keep p/strong/em/a-text/img; image src replaced by the mirrored copy"""
    out = []
    for m in re.finditer(r"<p\b[^>]*>(.*?)</p>|<h[2-4][^>]*>(.*?)</h[2-4]>|<figure.*?</figure>", frag, re.S):
        blk = m.group(0)
        im = re.search(r'<img[^>]+src="([^"]+)"', blk)
        if im:
            loc = imgs.get(H.unescape(im.group(1)))
            if loc: out.append(f'<figure><img src="{loc["s"]}" alt="" loading="lazy"></figure>')
            continue
        inner = m.group(1) if m.group(1) is not None else (m.group(2) or "")
        inner = re.sub(r"<a\b[^>]*>(.*?)</a>", r"\1", inner, flags=re.S)
        inner = re.sub(r"<(?!/?(?:strong|em|b|i)\b)[^>]+>", "", inner)
        inner = re.sub(r"\s+", " ", inner).strip()
        if inner: out.append(f"<p>{inner}</p>" if m.group(1) is not None else f"<h4>{inner}</h4>")
    return "\n".join(out)

def quotes(frag):
    """“…” quotes inside <em>, attributed to the last <strong> name in the same paragraph"""
    res = []
    for p in re.findall(r"<p\b[^>]*>(.*?)</p>", frag, re.S):
        for q in re.findall(r"<em>\s*[“\"](.+?)[”\"]\s*</em>", p, re.S):
            q = txt(q)
            if len(q) < 25: continue
            pre = p[:p.find(q[:20])] if q[:20] in p else p
            who = re.findall(r"<strong>(.*?)</strong>", pre, re.S)
            ctx = txt(re.sub(r"<em>.*?</em>", "", pre, flags=re.S))[-160:]
            by = txt(who[-1]) if who else (res[-1]["by"] if res else "")
            res.append({"q": q, "by": by, "ctx": ctx})
    return res

def parse_article(u, page, cache):
    slug = u.rstrip("/").split("/")[-1]
    t = txt((re.search(r'<h1[^>]*class="[^"]*entry-title[^"]*"[^>]*>(.*?)</h1>', page, re.S) or re.search(r"<title>(.*?)</title>", page, re.S) or [None, ""])[1])
    t = re.sub(r"\s*[–|-]\s*SSL Gold Cup\s*$", "", t)
    d = (re.search(r'<time class="entry-date[^"]*" datetime="([^"]+)"', page) or [None, ""])[1]
    au = txt((re.search(r'<span class="author vcard">(.*?)</span>', page, re.S) or [None, ""])[1])
    cls = (re.search(r'<article id="post-\d+" class="([^"]+)"', page) or [None, ""])[1]
    rnd = round_of(cls, t)
    body = body_of(page)
    feat = (re.search(r'class="post-thumbnail".*?<img[^>]+src="([^"]+)"', page, re.S) or [None, ""])[1]
    # pictures, in order
    srcs = [H.unescape(s) for s in re.findall(r'<img[^>]+src="([^"]+)"', body)]
    if feat: srcs = [H.unescape(feat)] + [s for s in srcs if s != H.unescape(feat)]
    imgs, il = {}, []
    for n, s in enumerate(srcs):
        if not re.search(r"\.(webp|jpe?g|png)(\?|$)", s, re.I): continue
        loc = mirror(s, slug, n, cache)
        if loc:
            imgs[s] = loc
            il.append({"s": loc["s"], "wh": loc["wh"], "by": credit(s), "o": s, "feat": n == 0 and bool(feat)})
    # sections at 'Group X, Race N' headings (a paragraph that is only <strong>…</strong>)
    parts = re.split(r'(<p[^>]*>\s*<strong>[^<]*?Group\s+[A-D]\s*,?\s*Race\s+\d[^<]*?</strong>\s*</p>)', body, flags=re.I)
    sec = {}
    key1 = key_of(t, rnd)
    # 13 Dec: the Grand Final post was titled 'La Armada's moment, Ambers' anguish' (no 'final' in the title) –
    # a single-race post of the finals category whose text speaks of 'the final' and not of the petit/semi final = f|A|1
    if not key1 and rnd == "f" and len(parts) == 1:
        bt = txt(body)
        if re.search(r"\bfinal\b", bt, re.I) and not re.search(r"petit|small\s*final|semi", bt, re.I): key1 = "f|A|1"
    if len(parts) > 1:
        for k in range(1, len(parts), 2):
            head = txt(parts[k]); frag = parts[k + 1] if k + 1 < len(parts) else ""
            frag = re.split(r"<p[^>]*>\s*<strong>\s*How to follow", frag, flags=re.I)[0]
            kk = key_of(head, rnd)
            if not kk: continue
            fs = [H.unescape(s) for s in re.findall(r'<img[^>]+src="([^"]+)"', frag)]
            sec[kk] = {"h": re.sub(r"^.*?Race\s+\d\s*[–-]?\s*", "", head).strip(" –-"), "html": clean_html(frag, imgs),
                       "img": [imgs[s]["s"] for s in fs if s in imgs], "qt": quotes(frag), "w": len(txt(frag).split())}
    elif key1:
        frag = re.split(r"<p[^>]*>\s*<strong>\s*How to follow", body, flags=re.I)[0]
        sec[key1] = {"h": re.sub(r"^.*?Race\s+\d\s*[–-]?\s*", "", t).strip(" –-"), "html": clean_html(frag, imgs),
                     "img": [x["s"] for x in il], "qt": quotes(frag), "w": len(txt(frag).split())}
    main = re.split(r"<p[^>]*>\s*<strong>\s*How to follow", body, flags=re.I)[0]
    return {"u": u, "t": t, "d": d, "au": au, "r": rnd, "cat": re.findall(r"category-([a-z0-9-]+)", cls),
            "img": il, "html": clean_html(main, imgs), "sec": sec, "k": sorted(sec), "w": len(txt(main).split())}

def listing(local=None):
    s = open(os.path.join(local, "_news_"), encoding="utf-8", errors="replace").read() if local else get(BASE + "/news/")
    if not s: return []
    out = []
    for m in re.finditer(r'<article id="post-(\d+)" class="([^"]+)".*?<h3[^>]*>\s*<a href="([^"]+)"[^>]*>(.*?)</a>', s, re.S):
        out.append({"id": int(m.group(1)), "cls": m.group(2), "u": m.group(3), "t": txt(m.group(4))})
    seen, res = set(), []
    for x in out:
        if x["u"] not in seen: seen.add(x["u"]); res.append(x)
    return res

def main():
    allm = "--all" in sys.argv
    local = sys.argv[sys.argv.index("--html") + 1] if "--html" in sys.argv else None
    try: A = json.load(open(OUT, encoding="utf-8"))
    except Exception: A = {"v": 1, "a": {}, "k": {}, "seen": {}}
    old = json.dumps(A, sort_keys=True, ensure_ascii=False)
    L = listing(local)
    if not L:
        print("listing empty"); return
    cache = {}
    for a in A["a"].values():
        for x in a.get("img", []): cache[x["o"]] = {"s": x["s"], "wh": x.get("wh")}
    now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    t0 = time.time()
    for i, x in enumerate(L):
        if time.time() - t0 > 420:                              # stay inside the job timeout; the next run continues
            print("time budget reached at", i); break
        slug = x["u"].rstrip("/").split("/")[-1]
        # only articles of the Rio Final Series
        if "ssl-gold-cup-finals-2026" not in x["cls"] and "sslgoldcup2026" not in x["cls"]: continue
        A.setdefault("seen", {}).setdefault(slug, now)          # first time this job saw it (publish → app delay)
        if slug in A["a"] and not allm and i >= 3: continue
        page = open(os.path.join(local, slug + ".html"), encoding="utf-8", errors="replace").read() if local and os.path.exists(os.path.join(local, slug + ".html")) else (None if local else get(x["u"]))
        if not page: continue
        try:
            a = parse_article(x["u"], page, cache)
        except Exception as e:
            print("parse failed", x["u"], e, file=sys.stderr); continue
        if not a["r"]: a["r"] = round_of(x["cls"], a["t"])
        A["a"][slug] = a
        time.sleep(0.3)
    # race key → articles: per-race posts first, then day posts
    K = {}
    for slug, a in sorted(A["a"].items(), key=lambda kv: kv[1].get("d", "")):
        for k in a.get("k", []):
            K.setdefault(k, [])
            if slug not in K[k]: K[k].append(slug)
    for k in K: K[k].sort(key=lambda s: (len(A["a"][s]["k"]) > 1, A["a"][s].get("d", "")))
    A["k"] = K
    new = json.dumps(A, sort_keys=True, ensure_ascii=False)
    if new != old:
        json.dump(A, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        print("changed", len(A["a"]), "articles,", len(K), "races")
    else:
        print("unchanged", len(A["a"]))

if __name__ == "__main__":
    main()
