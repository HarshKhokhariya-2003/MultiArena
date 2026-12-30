"""Post-processing for thumbnail set 2. usage: python thumbs2_post.py <id>   (reads thumbs2_out/<id>.png -> assets/thumbs/<id>.png 640x480)"""
import sys, os, random, math
import numpy as np
from PIL import Image, ImageFilter, ImageDraw, ImageChops
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
SRC = os.path.join(HERE, 'thumbs2_out')
DST = os.path.join(ROOT, 'multiarena-godot', 'assets', 'thumbs')

def vignette(im, strength=0.45, tint=(16, 24, 39)):
    w, h = im.size
    y, x = np.ogrid[:h, :w]
    d = np.sqrt(((x - w / 2) / (w / 2)) ** 2 + ((y - h * 0.46) / (h / 2)) ** 2)
    m = np.clip((d - 0.55) / 0.85, 0, 1) ** 1.6 * strength
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    t = np.array(tint, np.float32)
    a = a * (1 - m[..., None]) + t * m[..., None]
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))

def grain(im, amt=5, seed=1):
    rng = np.random.default_rng(seed)
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    a += rng.normal(0, amt, a.shape[:2])[..., None]
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))

def bloom(im, thresh=215, radius=14, amt=0.55):
    g = im.convert('RGB')
    a = np.asarray(g).astype(np.float32)
    l = a.max(axis=2)
    m = np.clip((l - thresh) / (255 - thresh), 0, 1)
    glow = Image.fromarray((a * m[..., None]).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius))
    return ImageChops.add(g, glow.point(lambda v: int(v * amt)))

def soft_blob(size, cx, cy, rx, ry, col, alpha, blur):
    layer = Image.new('RGBA', size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=(*col, int(255 * alpha)))
    return layer.filter(ImageFilter.GaussianBlur(blur))

def finish(im, name):
    im = im.convert('RGB').resize((640, 480), Image.LANCZOS)
    im.save(os.path.join(DST, name + '.png'), optimize=True)
    im.save(os.path.join(SRC, name + '_final.png'))

def load(name):
    return Image.open(os.path.join(SRC, name + '.png')).convert('RGBA')

def flat(im, bg=(16, 24, 39)):
    b = Image.new('RGBA', im.size, (*bg, 255)); b.alpha_composite(im); return b.convert('RGB')

def tugOfWar():
    im = flat(load('tugOfWar'))
    W, H = im.size; s = W / 640
    rng = random.Random(3)
    base = im.convert('RGBA')
    for (x, y, n) in ((120, 296, 5), (520, 296, 5), (320, 318, 2)):
        for i in range(n):
            px = (x + rng.uniform(-60, 60)) * s; py = (y + rng.uniform(-14, 14)) * s
            r = rng.uniform(14, 34) * s
            base.alpha_composite(soft_blob(base.size, px, py, r * 1.3, r * 0.6, (236, 208, 164), rng.uniform(0.10, 0.2), 12 * s))
    im = base.convert('RGB')
    im = bloom(im, 225, 10 * s, 0.35)
    im = vignette(im, 0.4)
    im = grain(im, 3)
    finish(im, 'tugOfWar')

def swordDuel():
    im = flat(load('swordDuel'))
    W, H = im.size; s = W / 640
    cx, cy = W * 0.497, H * 0.318
    rng = random.Random(5)
    glow = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(glow)
    for i in range(60):
        ang = rng.uniform(0, 2 * math.pi)
        if abs(math.sin(ang)) < 0.42: continue
        L = rng.uniform(40, 120 if i % 3 else 170) * s
        w = rng.uniform(3, 7) * s
        p1 = (cx + math.cos(ang + .03) * w, cy + math.sin(ang + .03) * w); p2 = (cx + math.cos(ang - .03) * w, cy + math.sin(ang - .03) * w)
        tip = (cx + math.cos(ang) * L, cy + math.sin(ang) * L * 0.85)
        d.polygon([p1, tip, p2], fill=(255, 236, 170, 235))
    for i in range(30):
        ang = rng.uniform(0, 2 * math.pi)
        if abs(math.sin(ang)) < 0.5: continue
        r = rng.uniform(30, 95) * s
        x, y = cx + math.cos(ang) * r, cy + math.sin(ang) * r * 0.85; q = rng.uniform(1.2, 3.2) * s
        d.ellipse([x - q, y - q, x + q, y + q], fill=(255, 226, 140, 255))
    big = glow.filter(ImageFilter.GaussianBlur(10 * s)); big = big.point(lambda v: min(255, int(v * 1.5)))
    out = im.convert('RGBA'); out.alpha_composite(soft_blob(im.size, cx, cy, 70 * s, 70 * s, (255, 200, 110), 0.55, 30 * s))
    out.alpha_composite(big); out.alpha_composite(glow.filter(ImageFilter.GaussianBlur(0.8 * s)))
    out.alpha_composite(soft_blob(im.size, cx, cy, 16 * s, 16 * s, (255, 255, 240), 1.0, 5 * s))
    im = out.convert('RGB')
    im = bloom(im, 225, 12 * s, 0.4); im = vignette(im, 0.45); im = grain(im, 3)
    finish(im, 'swordDuel')

def racingCars():
    A = load('racingCars_A'); B = load('racingCars_B'); C = load('racingCars_C')
    W, H = A.size; s = W / 640
    A = flat(A, (80, 140, 90)); Bf = flat(B, (80, 140, 90))
    # directional blur of track-only render along the travel direction (approx. horizontal, slight tilt)
    tmp = os.path.join(SRC, '_blur.png'); Bf.save(tmp)
    os.system("magick '%s' -distort SRT -4 -motion-blur %dx%d+0 -distort SRT 4 '%s'" % (tmp, int(14 * s), int(7 * s), tmp))
    Bb = Image.open(tmp).convert('RGB')
    # keep sharpness toward the cars' band; blur grows toward top and bottom
    yy = np.linspace(-1, 1, H)[:, None]
    wgt = np.clip(np.abs(yy) * 0.9, 0, 0.85) * np.ones((1, W))
    soft = Image.fromarray((np.asarray(Bf).astype(np.float32) * (1 - wgt[..., None]) + np.asarray(Bb).astype(np.float32) * wgt[..., None]).astype(np.uint8))
    # car mask: alpha of cars, dilated a bit to keep contact shadows, feathered
    al = C.split()[3].filter(ImageFilter.MaxFilter(int(9 * s) | 1)).filter(ImageFilter.GaussianBlur(6 * s))
    al = al.point(lambda v: min(255, int(v * 1.6)))
    out = Image.composite(A.convert('RGB'), soft, al)
    # speed streaks behind cars
    rng = random.Random(9)
    lay = Image.new('RGBA', out.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    ca = np.asarray(C.split()[3]); ys, xs = np.nonzero(ca > 128)
    for (x0, y0) in ((float(xs.min()), None),):
        pass
    for k in range(34):
        i = rng.randrange(len(xs)); x, y = xs[i], ys[i]
        if x > np.percentile(xs, 40): continue
        L = rng.uniform(60, 190) * s
        d.line([(x - L, y - L * 0.06 + rng.uniform(-3, 3)), (x - 4, y)], fill=(255, 255, 255, rng.randint(30, 70)), width=max(1, int(rng.uniform(1, 3) * s)))
    out = Image.alpha_composite(out.convert('RGBA'), lay.filter(ImageFilter.GaussianBlur(1.0 * s))).convert('RGB')
    out = bloom(out, 235, 8 * s, 0.25); out = vignette(out, 0.4); out = grain(out, 3)
    finish(out, 'racingCars')

def penaltyShootout():
    im = flat(load('penaltyShootout')); W, H = im.size; s = W / 640
    out = bloom(im, 250, 22 * s, 1.0)
    out = bloom(out, 252, 6 * s, 0.5)
    # slight warm light haze above the stands
    lay = Image.new('RGBA', im.size, (0, 0, 0, 0))
    for fx in (0.235, 0.805):
        lay.alpha_composite(soft_blob(im.size, fx * W, 0.07 * H, 120 * s, 70 * s, (255, 238, 200), 0.28, 40 * s))
    out = Image.alpha_composite(out.convert('RGBA'), lay).convert('RGB')
    out = vignette(out, 0.5); out = grain(out, 3)
    finish(out, 'penaltyShootout')

def rockPaperScissors():
    hands = load('rockPaperScissors'); W, H = hands.size; s = W / 640
    y, x = np.ogrid[:H, :W]
    d = np.sqrt(((x - W / 2) / (W * 0.62)) ** 2 + ((y - H * 0.4) / (H * 0.75)) ** 2)
    t = np.clip(d, 0, 1)[..., None]
    c0 = np.array([58, 74, 128], np.float32); c1 = np.array([14, 21, 38], np.float32)
    bg = Image.fromarray((c0 * (1 - t) ** 1.4 + c1 * (1 - (1 - t) ** 1.4)).astype(np.uint8)).convert('RGBA')
    rays = Image.new('RGBA', bg.size, (0, 0, 0, 0)); dr = ImageDraw.Draw(rays)
    cx, cy = W / 2, H * 0.52; n = 22
    for i in range(n):
        a0 = 2 * math.pi * i / n; a1 = a0 + math.pi / n
        col = (241, 106, 85, 24) if math.cos((a0 + a1) / 2) < 0 else (84, 142, 255, 26)
        dr.polygon([(cx, cy), (cx + math.cos(a0) * W, cy + math.sin(a0) * W), (cx + math.cos(a1) * W, cy + math.sin(a1) * W)], fill=col)
    rays = rays.filter(ImageFilter.GaussianBlur(3 * s))
    bg.alpha_composite(rays)
    bg.alpha_composite(soft_blob(bg.size, cx, cy, 180 * s, 140 * s, (255, 226, 180), 0.22, 60 * s))
    # soft contact shadows under the hands (floor-less: faint dark halo for separation)
    sh = hands.split()[3].filter(ImageFilter.GaussianBlur(14 * s)).point(lambda v: int(v * 0.55))
    dark = Image.new('RGBA', bg.size, (6, 10, 20, 255)); dark.putalpha(sh)
    bg.alpha_composite(dark, (int(6 * s), int(10 * s)))
    bg.alpha_composite(hands)
    out = bg.convert('RGB'); out = bloom(out, 240, 8 * s, 0.3); out = vignette(out, 0.45); out = grain(out, 3)
    finish(out, 'rockPaperScissors')

def sumoBattle():
    im = flat(load('sumoBattle')); W, H = im.size; s = W / 640
    base = im.convert('RGBA'); rng = random.Random(4)
    for (x, y, n) in ((250, 330, 6), (400, 330, 6), (320, 345, 5)):
        for i in range(n):
            px = (x + rng.uniform(-45, 45)) * s; py = (y + rng.uniform(-10, 12)) * s; r = rng.uniform(12, 26) * s
            base.alpha_composite(soft_blob(base.size, px, py, r * 1.4, r * 0.55, (240, 214, 170), rng.uniform(0.08, 0.16), 10 * s))
    out = bloom(base.convert('RGB'), 235, 12 * s, 0.4); out = vignette(out, 0.45); out = grain(out, 3)
    finish(out, 'sumoBattle')

if __name__ == '__main__':
    globals()[sys.argv[1]]()
