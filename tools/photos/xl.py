"""img/xl/… = 1200 px versions of img/hd/… for the sailor banner (shown up to ~1050 device px).
Sources are only 600 px, so this is Lanczos 2x + light unsharp mask – visibly crisper than the browser's
bilinear upscale, but no real detail. Replace with real originals when bigger files exist (RAID / team sites).
Run after new portraits: python3 tools/photos/xl.py  (skips files that are up to date)."""
import os, glob
from PIL import Image, ImageFilter
n = 0
for src in glob.glob("img/hd/*.webp") + glob.glob("img/hd/pf/*.webp"):
    dst = "img/xl/" + src[len("img/hd/"):]
    if os.path.exists(dst) and os.path.getmtime(dst) >= os.path.getmtime(src): continue
    try:
        im = Image.open(src); im.load()
    except Exception as e:
        print("skip", src, e); continue
    if im.width < 300: continue
    f = 1200 / max(im.size); sz = (round(im.width * f), round(im.height * f))
    im = im.convert("RGBA"); big = im.resize(sz, Image.LANCZOS); a = big.getchannel("A")
    rgb = big.convert("RGB").filter(ImageFilter.UnsharpMask(radius=1.6, percent=70, threshold=2))
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    if a.getextrema()[0] < 250:
        rgb = rgb.convert("RGBA"); rgb.putalpha(a)
    rgb.save(dst, "WEBP", quality=80, method=6); n += 1
print(n, "written")
