"""App icon 'Sunburst' (Hansi's pick, 29 Nov): Rio logo from brand/lockup.webp,
gold rays + gold ring on navy. Writes icons/icon-512, icon-192, apple-touch-icon (180),
favicon-32 and maskable-512 (logo + ring scaled into the 80 % safe zone).
Run from the repo root: python3 tools/icon/make_icon.py"""
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import math
S = 1024  # draw at 2x, downscale at the end
lock = Image.open('brand/lockup.webp').convert('RGBA').crop((225, 0, 575, 337))
LOGO = lock.crop(lock.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox())

def radial(c_in, c_out, r=.7):
    g = Image.radial_gradient('L').resize((S, S))  # 0 centre .. 255 edge (r≈0.5*S)
    g = g.point(lambda v: min(255, round(v * .5 / r)))
    return Image.composite(Image.new('RGB', (S, S), c_out), Image.new('RGB', (S, S), c_in), g)

def glow(color, rad, blur, alpha):
    g = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(g).ellipse((S/2-rad, S/2-rad, S/2+rad, S/2+rad), fill=color+(alpha,))
    return g.filter(ImageFilter.GaussianBlur(blur))

def icon(k=1.0):
    """k = scale of logo, ring and glow (1 = regular icon, ~0.8 = maskable)."""
    c = radial((30, 48, 108), (10, 16, 42)).convert('RGBA')
    rays = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(rays)
    for i in range(24):
        t, t2 = math.radians(i*15), math.radians(i*15+6)
        d.polygon([(S/2, S/2), (S/2+1200*math.cos(t), S/2+1200*math.sin(t)),
                   (S/2+1200*math.cos(t2), S/2+1200*math.sin(t2))], fill=(255, 210, 31, 34))
    m = Image.new('L', (S, S), 0); ImageDraw.Draw(m).ellipse((-80, -80, S+80, S+80), fill=255)
    rays.putalpha(ImageChops.multiply(rays.getchannel('A'), m.filter(ImageFilter.GaussianBlur(120))))
    c = Image.alpha_composite(c, rays)
    c = Image.alpha_composite(c, glow((255, 220, 90), 340*k, 100*k, 70))
    ring = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(ring).ellipse((S/2-424*k, S/2-416*k, S/2+424*k, S/2+432*k), outline=(255, 210, 31, 255), width=round(12*k))
    c = Image.alpha_composite(c, ring)
    h = round(860*k); lg = LOGO.resize((round(LOGO.width*h/LOGO.height), h), Image.LANCZOS)
    x, y = (S-lg.width)//2, (S-lg.height)//2 + round(8*k)
    sh = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    sh.paste((0, 10, 30, 255), (x, y+12), lg.getchannel('A').point(lambda v: v*180//255))
    c = Image.alpha_composite(c, sh.filter(ImageFilter.GaussianBlur(28)))
    c.alpha_composite(lg, (x, y))
    return c.convert('RGB')

reg, mask = icon(1.0), icon(0.8)
for name, im, px in [('icon-512', reg, 512), ('icon-192', reg, 192), ('apple-touch-icon', reg, 180),
                     ('favicon-32', reg, 32), ('maskable-512', mask, 512)]:
    im.resize((px, px), Image.LANCZOS).save(f'icons/{name}.png', optimize=True)
print('ok')
