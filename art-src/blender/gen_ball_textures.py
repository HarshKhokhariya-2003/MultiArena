"""Pool ball equirectangular textures (run with ~/.venvs/multiarena/bin/python)."""
import os
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'tex')
FONT = os.path.join(HERE, '..', '..', 'multiarena-godot', 'assets', 'fonts', 'BarlowCondensed-Bold.ttf')
W, H = 2048, 1024
COL = {1: '#F2B90F', 2: '#1D4DA6', 3: '#D3262B', 4: '#5A2A86', 5: '#EE6A1A', 6: '#13803C', 7: '#7B1E2A', 8: '#111111'}
os.makedirs(OUT, exist_ok=True)

def make(n):
    base = COL[n if n <= 8 else n - 8] if n > 0 else '#F4F0E4'
    img = Image.new('RGB', (W, H), '#F6F2E6')
    d = ImageDraw.Draw(img)
    if n >= 1:
        if n <= 8:
            d.rectangle([0, 0, W, H], fill=base)
        else:
            lo, hi = int(H * 0.5 - H * 0.2), int(H * 0.5 + H * 0.2)
            d.rectangle([0, lo, W, hi], fill=base)
        f = ImageFont.truetype(FONT, 150)
        for cx in (W * 0.25, W * 0.75):
            cy = H / 2
            r = 100
            d.ellipse([cx - r, cy - r, cx + r, cy + r], fill='#FBF8EE')
            t = str(n)
            bb = d.textbbox((0, 0), t, font=f)
            d.text((cx - (bb[0] + bb[2]) / 2, cy - (bb[1] + bb[3]) / 2), t, font=f, fill='#101010')
    else:
        # cue ball: two tiny red-ish dots as orientation marks
        for cx in (W * 0.25, W * 0.75):
            r = 16
            d.ellipse([cx - r, H / 2 - r, cx + r, H / 2 + r], fill='#D9453A')
    name = 'cue' if n == 0 else 'ball%02d' % n
    img.save(os.path.join(OUT, name + '.png'))

for n in range(0, 16):
    make(n)
