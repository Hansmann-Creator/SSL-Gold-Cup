"""Face boxes for every sailor portrait (img/hd/*.webp, img/hd/pf/*.webp) → img/faces.json
{ "img/CODE-NO-name.webp": [cx, cy, w] }  (face centre + width, relative to the square picture).
The sailor page uses it to scale/place the portrait so the face is always fully visible and never
under the name. Run again after new portraits:  python3 tools/photos/faces.py
Needs: pip install opencv-python-headless"""
import cv2, glob, json, os, numpy as np
from PIL import Image
casc = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
alt = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_alt2.xml")
out, miss = {}, []
for f in sorted(glob.glob("img/hd/*.webp") + glob.glob("img/hd/pf/*.webp")):
    try: im = Image.open(f).convert("RGBA")
    except Exception: miss.append(f); continue
    W, H = im.size
    bg = Image.new("RGBA", im.size, (128, 128, 128, 255)); bg.alpha_composite(im)
    g = cv2.cvtColor(np.array(bg.convert("RGB")), cv2.COLOR_RGB2GRAY)
    best = None
    for c in (casc, alt):
        fs = c.detectMultiScale(g, scaleFactor=1.08, minNeighbors=6, minSize=(int(W * .06), int(W * .06)))
        for (x, y, w, h) in fs:
            if best is None or w * h > best[2] * best[3]: best = (x, y, w, h)
        if best is not None: break
    key = f.replace("img/hd/", "img/")
    if best is None: miss.append(key); continue
    x, y, w, h = best
    out[key] = [round((x + w / 2) / W, 3), round((y + h / 2) / H, 3), round(w / W, 3)]
json.dump(out, open("img/faces.json", "w"), separators=(",", ":"))
print(len(out), "faces;", len(miss), "without:", miss[:20])
