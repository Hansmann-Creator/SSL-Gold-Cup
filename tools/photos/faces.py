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
# checked by eye 10 Dec: the detector picks something that is not the face → no entry (CSS placement)
DROP = {"img/pf/POR-serpa-vasco.webp"}
for f in sorted(glob.glob("img/hd/*.webp") + glob.glob("img/hd/pf/*.webp")):
    try: im = Image.open(f).convert("RGBA")
    except Exception: miss.append(f); continue
    W, H = im.size
    bg = Image.new("RGBA", im.size, (128, 128, 128, 255)); bg.alpha_composite(im)
    g = cv2.cvtColor(np.array(bg.convert("RGB")), cv2.COLOR_RGB2GRAY)
    # 10 Dec: the largest box was sometimes a false hit on the chest (LTU Volkovicki, MAS, OMA, EST) and the
    # banner then zoomed onto the jersey. Now: every box from both cascades, only plausible ones (RAID cut-out =
    # half-body shot → face in the upper part, 8–40 % wide; pf = head shot → looser), the most confident wins.
    pf = "/pf/" in f
    cand = []
    for c in (casc, alt):
        r = c.detectMultiScale3(g, scaleFactor=1.06, minNeighbors=4, minSize=(int(W * .06), int(W * .06)), outputRejectLevels=True)
        for (x, y, w, h), wt in zip(r[0], r[2]):
            cx, cy, rw = (x + w / 2) / W, (y + h / 2) / H, w / W
            ok = (.15 <= rw <= .62 and cy <= .62) if pf else (.13 <= rw <= .40 and cy <= .45 and .2 <= cx <= .8)
            if ok: cand.append((float(wt), (x, y, w, h)))
    best = max(cand)[1] if cand else None
    key = f.replace("img/hd/", "img/")
    if best is None or key in DROP: miss.append(key); continue
    x, y, w, h = best
    out[key] = [round((x + w / 2) / W, 3), round((y + h / 2) / H, 3), round(w / W, 3)]
json.dump(out, open("img/faces.json", "w"), separators=(",", ":"))
print(len(out), "faces;", len(miss), "without:", miss[:20])
