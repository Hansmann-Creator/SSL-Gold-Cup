"""App icon 'Matchboard' (Hansi's pick, 30 Nov; replaces 'Sunburst'): Rio logo from
brand/lockup.webp, ~25 % larger than the original icon, on the app's blue-green Matchboard
gradient with a diagonal light sweep and a soft drop shadow. Writes icons/icon-512, icon-192,
apple-touch-icon (180), favicon-32 and maskable-512 (logo scaled into the 80 % safe zone).
Run from the repo root: python3 tools/icon/make_icon.py"""
from PIL import Image, ImageDraw, ImageFilter
import math
S = 1024  # draw at 2x, downscale at the end
lock = Image.open('brand/lockup.webp').convert('RGBA').crop((225, 0, 575, 337))
LOGO = lock.crop(lock.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox())
# same stops as the app's Matchboard background (app.css, 160deg)
STOPS = [(0, (26, 68, 134)), (.3, (10, 85, 144)), (.55, (9, 93, 136)), (.8, (11, 97, 102)), (1, (37, 92, 44))]

def gradient(ang=160):
    a = math.radians(ang - 90); dx, dy = math.cos(a), math.sin(a); n = abs(dx) + abs(dy)
    ramp = Image.new('RGB', (256, 1))
    for i in range(256):
        t = i / 255
        for (p0, c0), (p1, c1) in zip(STOPS, STOPS[1:]):
            if t <= p1:
                u = (t - p0) / (p1 - p0); ramp.putpixel((i, 0), tuple(round(c0[k] + (c1[k] - c0[k]) * u) for k in range(3))); break
    idx = Image.new('L', (S, S)); px = idx.load()
    for y in range(S):
        for x in range(S):
            px[x, y] = round(255 * max(0, min(1, ((x/S - .5)*dx + (y/S - .5)*dy) / n + .5)))
    return Image.merge('RGB', [idx.point(lambda v, c=c: ramp.getpixel((v, 0))[c]) for c in range(3)])

def icon(k=1.0):
    """k = scale of the logo (1 = regular icon, ~0.8 = maskable)."""
    c = gradient().convert('RGBA')
    sw = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(sw).polygon([(-100, 340), (S+100, -120), (S+100, 80), (-100, 540)], fill=(255, 255, 255, 40))
    c = Image.alpha_composite(c, sw.filter(ImageFilter.GaussianBlur(60)))
    h = round(880*k); lg = LOGO.resize((round(LOGO.width*h/LOGO.height), h), Image.LANCZOS)
    x, y = (S-lg.width)//2, (S-lg.height)//2 + round(8*k)
    sh = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    sh.paste((0, 10, 30, 255), (x, y+round(20*k)), lg.getchannel('A').point(lambda v: v*200//255))
    c = Image.alpha_composite(c, sh.filter(ImageFilter.GaussianBlur(28)))
    c.alpha_composite(lg, (x, y))
    return c.convert('RGB')

reg, mask = icon(1.0), icon(0.8)
for name, im, px in [('icon-512', reg, 512), ('icon-192', reg, 192), ('apple-touch-icon', reg, 180),
                     ('favicon-32', reg, 32), ('maskable-512', mask, 512)]:
    im.resize((px, px), Image.LANCZOS).save(f'icons/{name}.png', optimize=True)
print('ok')
