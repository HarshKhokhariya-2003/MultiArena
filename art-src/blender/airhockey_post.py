"""Finishes the Air Hockey sprites with Pillow: air holes, markings, rail accent, sheen; copies mallets/pucks; soft shadows.
~/.venvs/multiarena/bin/python airhockey_post.py"""
import os, math, random
from PIL import Image, ImageDraw, ImageFilter
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
RAW = os.path.join(ROOT, 'art-src', 'render', 'airhockey')
OUT = os.path.join(ROOT, 'multiarena-godot', 'assets', 'sprites', 'airhockey')
os.makedirs(OUT, exist_ok=True)
K = 1024.0 / 356.0
W, H = 1024, 1714
THEMES = {
    'classic':      dict(line=(224, 178, 58), hi=(71, 86, 107), hole=(150, 175, 190), neon=False),
    'neon':         dict(line=(61, 75, 255), hi=(39, 240, 255), hole=(70, 90, 200), neon=True, tint=(14, 18, 52)),
    'galaxy':       dict(line=(120, 100, 220), hi=(169, 155, 255), hole=(110, 95, 215), neon=False, tint=(30, 20, 84)),
    'championship': dict(line=(201, 162, 74), hi=(243, 217, 139), hole=(95, 125, 175), neon=False, tint=(22, 36, 62)),
}
m = 34.5; c = 26 * K
field = [(m + c, m), (W - m - c, m), (W - m, m + c), (W - m, H - m - c), (W - m - c, H - m), (m + c, H - m), (m, H - m - c), (m, m + c)]
SS = 2
for tid, t in THEMES.items():
    im = Image.open(os.path.join(RAW, 'table_%s.png' % tid)).convert('RGBA')
    big = Image.new('RGBA', (W * SS, H * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(big)
    if 'tint' in t:   # dark tables: pull the surface toward the theme colour so it is not washed grey
        tl = Image.new('RGBA', (W * SS, H * SS), t['tint'] + (150,))
        tl.putalpha(Image.eval(Image.new('L', (W * SS, H * SS), 0), lambda v: 0))
        tm = Image.new('L', (W * SS, H * SS), 0)
        ImageDraw.Draw(tm).polygon([(x * SS, y * SS) for x, y in field], fill=150)
        tl.putalpha(tm)
        big = Image.alpha_composite(big, tl)
    # air holes (clipped to the field)
    mask = Image.new('L', (W * SS, H * SS), 0)
    ImageDraw.Draw(mask).polygon([(x * SS, y * SS) for x, y in field], fill=255)
    holes = Image.new('RGBA', big.size, (0, 0, 0, 0)); hd = ImageDraw.Draw(holes)
    gap = 11.0 * K
    row = 0; y = m + 14
    while y < H - m - 8:
        x = m + 14 + (gap * 0.5 if row % 2 else 0)
        while x < W - m - 8:
            r = 1.9 * SS
            hd.ellipse([x * SS - r, y * SS - r, x * SS + r, y * SS + r], fill=t['hole'] + (150,))
            hd.ellipse([x * SS - r * 0.55, y * SS - r * 0.55 + 1, x * SS + r * 0.55, y * SS + r * 0.55 + 1], fill=(0, 0, 0, 90))
            x += gap
        y += gap * 0.866; row += 1
    holes.putalpha(Image.composite(holes.getchannel('A'), Image.new('L', big.size, 0), mask))
    big = Image.alpha_composite(big, holes)
    d = ImageDraw.Draw(big)
    # markings
    lc = t['line'] + (235,)
    my = H / 2.0
    d.line([(m * SS + 8, my * SS), ((W - m) * SS - 8, my * SS)], fill=lc, width=int(6 * SS))
    rr = 46 * K * SS
    d.ellipse([W / 2 * SS - rr, my * SS - rr, W / 2 * SS + rr, my * SS + rr], outline=lc, width=int(5 * SS))
    d.ellipse([W / 2 * SS - 11 * SS, my * SS - 11 * SS, W / 2 * SS + 11 * SS, my * SS + 11 * SS], fill=lc)
    ga = (116 * 0.5 + 24) * K * SS
    d.arc([W / 2 * SS - ga, m * SS - ga, W / 2 * SS + ga, m * SS + ga], 0, 180, fill=t['line'] + (170,), width=int(5 * SS))
    d.arc([W / 2 * SS - ga, (H - m) * SS - ga, W / 2 * SS + ga, (H - m) * SS + ga], 180, 360, fill=t['line'] + (170,), width=int(5 * SS))
    # rail accent: thin bright inner lip along the chamfered field outline
    glow = Image.new('RGBA', big.size, (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    pts = [(x * SS, y * SS) for x, y in field] + [(field[0][0] * SS, field[0][1] * SS)]
    gd.line(pts, fill=t['hi'] + (255,), width=int((5 if not t['neon'] else 7) * SS), joint='curve')
    if t['neon']:
        g2 = glow.filter(ImageFilter.GaussianBlur(14 * SS))
        big = Image.alpha_composite(big, g2)
    big = Image.alpha_composite(big, glow)
    # soft diagonal sheen across the surface (glossy look)
    sheen = Image.new('RGBA', big.size, (0, 0, 0, 0)); sd = ImageDraw.Draw(sheen)
    for k in range(6):
        a = int(10 - k)
        off = k * 22 * SS
        sd.polygon([(-200 * SS + off, 0), (260 * SS + off, 0), (-380 * SS + off + 700 * SS, H * SS), (-860 * SS + off + 700 * SS, H * SS)], fill=(255, 255, 255, max(a, 2)))
    sheen = sheen.filter(ImageFilter.GaussianBlur(30 * SS))
    sheen.putalpha(Image.composite(sheen.getchannel('A'), Image.new('L', big.size, 0), mask))
    big = Image.alpha_composite(big, sheen)
    big = big.resize((W, H), Image.LANCZOS)
    out = Image.alpha_composite(im, big)
    out.save(os.path.join(OUT, 'table_%s.png' % tid), optimize=True)
for tid in THEMES:
    for who in ('p1', 'p2'):
        Image.open(os.path.join(RAW, 'mallet_%s_%s.png' % (tid, who))).save(os.path.join(OUT, 'mallet_%s_%s.png' % (tid, who)), optimize=True)
    Image.open(os.path.join(RAW, 'puck_%s.png' % tid)).save(os.path.join(OUT, 'puck_%s.png' % tid), optimize=True)
# soft contact shadow (radial)
S = 256
sh = Image.new('L', (S, S), 0)
ImageDraw.Draw(sh).ellipse([40, 40, S - 40, S - 40], fill=255)
sh = sh.filter(ImageFilter.GaussianBlur(14))
Image.merge('RGBA', (Image.new('L', (S, S), 0),) * 3 + (sh.point(lambda v: int(v * 0.55)),)).save(os.path.join(OUT, 'shadow.png'), optimize=True)
print('ok')
