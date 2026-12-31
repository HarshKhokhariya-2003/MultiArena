"""Spinner Battle FX (procedural, Pillow/NumPy; not Blender): contact shadow, spark strip, impact flash.
~/.venvs/multiarena/bin/python spinner_fx.py"""
import os, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'multiarena-godot', 'assets', 'sprites', 'spinner')

# contact shadow 256: disc of radius 100 px blurred, centred (alpha only, black)
a = Image.new('L', (256, 256), 0)
ImageDraw.Draw(a).ellipse((128 - 96, 128 - 96, 128 + 96, 128 + 96), fill=200)
a = a.filter(ImageFilter.GaussianBlur(14))
sh = Image.new('RGBA', (256, 256), (0, 0, 0, 0)); sh.putalpha(a)
sh.save(os.path.join(OUT, 'shadow.png'), optimize=True)

# sparks 4 frames of 128: streaks fly out from centre, shrinking/fading; hot white-yellow core
random.seed(7)
rays = [(random.uniform(0, math.tau), random.uniform(0.7, 1.0), random.uniform(0.6, 1.0)) for _ in range(11)]
S = 4
strip = Image.new('RGBA', (512, 128), (0, 0, 0, 0))
for f in range(4):
    im = Image.new('RGBA', (128 * S, 128 * S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    t = f / 3.0
    for ang, ln, w in rays:
        r0 = (8 + 34 * t) * ln; r1 = r0 + (30 - 14 * t) * ln
        al = int(255 * (1 - t * 0.75))
        for k, (col, wd) in enumerate((((255, 150, 40), 4.5), ((255, 220, 120), 2.8), ((255, 255, 240), 1.2))):
            p0 = (64 + r0 * math.cos(ang), 64 + r0 * math.sin(ang)); p1 = (64 + r1 * math.cos(ang), 64 + r1 * math.sin(ang))
            d.line([(p0[0] * S, p0[1] * S), (p1[0] * S, p1[1] * S)], fill=col + (al,), width=int(wd * w * S * (1 - 0.4 * t)))
        px, py = 64 + (r1 + 5) * math.cos(ang), 64 + (r1 + 5) * math.sin(ang)
        d.ellipse(((px - 1.6) * S, (py - 1.6) * S, (px + 1.6) * S, (py + 1.6) * S), fill=(255, 240, 190, al))
    im = im.resize((128, 128), Image.LANCZOS)
    glow = im.filter(ImageFilter.GaussianBlur(3))
    im = Image.alpha_composite(glow, im)
    strip.paste(im, (128 * f, 0))
strip.save(os.path.join(OUT, 'sparks_strip.png'), optimize=True)

# impact flash 128: radial hot-core + soft halo + 6-point star
y, x = np.mgrid[0:128, 0:128].astype(np.float32); x -= 63.5; y -= 63.5
r = np.hypot(x, y); th = np.arctan2(y, x)
halo = np.exp(-(r / 30) ** 2)
core = np.exp(-(r / 11) ** 2)
star = np.exp(-(r / 52) ** 2) * (np.abs(np.cos(3 * th)) ** 28)
al = np.clip(halo * 0.7 + core + star * 0.9, 0, 1)
rgb = np.zeros((128, 128, 4), np.float32)
rgb[..., 0] = 1.0; rgb[..., 1] = 0.82 + 0.18 * core; rgb[..., 2] = 0.45 + 0.55 * core; rgb[..., 3] = al
Image.fromarray((rgb * 255).astype(np.uint8)).save(os.path.join(OUT, 'impact_flash.png'), optimize=True)
