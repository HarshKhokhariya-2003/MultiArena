"""Racing Cars post: pack car renders, shadows, brake overlays, wheel, effects.
Run with ~/.venvs/multiarena/bin/python racing2_post.py RAW_DIR"""
import os, sys, math
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
sys.path.insert(0, os.path.dirname(__file__))
ROOT = '/Users/harshkhokhariya/Desktop/MultiArena'
OUT = ROOT + '/multiarena-godot/assets/sprites/racing2'
RAW = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
CW, CH, PXU = 256, 144, 6.0
CARS = [("rookie", 30, 16, False), ("roadster", 31, 16, False), ("rally", 30, 17, True), ("turbo", 32, 16, True),
        ("muscle", 34, 18, False), ("drift", 31, 16, True), ("falcon", 33, 15, True), ("vortex", 34, 15, True),
        ("thunder", 33, 17, True), ("apex", 35, 16, True)]
rng = np.random.default_rng(7)

def save(im, name):
    im.save(os.path.join(OUT, name), optimize=True)

def blobs(size, n, rmin, rmax, seed):
    r = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    a = np.zeros((size, size), np.float32)
    for _ in range(n):
        cx, cy = r.uniform(.2, .8, 2) * size
        rad = r.uniform(rmin, rmax) * size
        a = np.maximum(a, np.exp(-(((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * (rad * .5) ** 2))) * r.uniform(.6, 1))
    return a

for cid, L, W, sp in CARS:
    for tag in ('p1', 'p2'):
        im = Image.open(f"{RAW}/car_{cid}_{tag}.png").convert('RGBA')
        # premultiply-safe downscale
        a = np.array(im).astype(np.float32)
        a[..., :3] *= a[..., 3:] / 255.
        pm = Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA').resize((CW, CH), Image.LANCZOS)
        b = np.array(pm).astype(np.float32)
        al = np.maximum(b[..., 3:], 1e-3)
        b[..., :3] = np.where(b[..., 3:] > 0, b[..., :3] / al * 255., 0)
        save(Image.fromarray(b.clip(0, 255).astype(np.uint8), 'RGBA'), f"car_{cid}_{tag}.png")
    # contact shadow (soft, centred; the game offsets it)
    al = np.array(Image.open(f"{OUT}/car_{cid}_p1.png"))[..., 3]
    sh = Image.fromarray(al).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(5))
    sa = (np.array(sh).astype(np.float32) * .55).clip(0, 255).astype(np.uint8)
    out = np.zeros((CH, CW, 4), np.uint8); out[..., 3] = sa
    save(Image.fromarray(out, 'RGBA'), f"shadow_{cid}.png")
    # brake-light overlay: bright red lamps + halo behind the car (draw additive or normal)
    S = 3
    big = Image.new('RGBA', (CW * S, CH * S), (0, 0, 0, 0))
    halo = Image.new('RGBA', big.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(big); dh = ImageDraw.Draw(halo)
    xc = 128 + (-L / 2 + (3.3 if sp else 1.3)) * PXU
    for sy in (-1, 1):
        yc = 72 + sy * W * .31 * PXU
        dh.ellipse([(xc - 26 * 0 - 14) * S, (yc - 11) * S, (xc + 8) * S, (yc + 11) * S], fill=(255, 40, 30, 235))
        d.rounded_rectangle([(xc - 4) * S, (yc - 7) * S, (xc + 5) * S, (yc + 7) * S], radius=3 * S, fill=(255, 70, 55, 255))
        d.rounded_rectangle([(xc - 2) * S, (yc - 5) * S, (xc + 3) * S, (yc + 5) * S], radius=2 * S, fill=(255, 190, 170, 255))
    halo = halo.filter(ImageFilter.GaussianBlur(5 * S))
    comp = Image.alpha_composite(halo, big).resize((CW, CH), Image.LANCZOS)
    save(comp, f"brake_{cid}.png")

# --- wheel (top view, outer edge toward +Y of the image; flip vertically for the other side) 44x32 px = 7.33 x 5.33 units
S = 6
w, h = 44 * S, 32 * S
im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
d.rounded_rectangle([2 * S, 2 * S, w - 2 * S, h - 2 * S], radius=8 * S, fill=(22, 23, 27, 255))
for k in range(9):
    x = (6 + k * 4.0) * S
    d.rectangle([x, 4 * S, x + 1.6 * S, h - 9 * S], fill=(12, 12, 15, 255))
d.rounded_rectangle([4 * S, 3 * S, w - 4 * S, 7 * S], radius=3 * S, fill=(52, 54, 62, 255))
d.rounded_rectangle([4 * S, h - 9 * S, w - 4 * S, h - 3.5 * S], radius=3 * S, fill=(34, 35, 41, 255))
d.rounded_rectangle([10 * S, h - 8 * S, w - 10 * S, h - 4.5 * S], radius=2 * S, fill=(170, 176, 190, 255))   # rim sliver
save(im.resize((44, 32), Image.LANCZOS), "wheel.png")

# --- effects
def fbm(n, seed, oct=4):
    r = np.random.default_rng(seed); a = np.zeros((n, n), np.float32)
    for o in range(oct):
        k = 4 * 2 ** o
        g = r.random((k, k)).astype(np.float32)
        a += np.array(Image.fromarray((g * 255).astype(np.uint8)).resize((n, n), Image.BICUBIC)).astype(np.float32) / 255 / 2 ** o
    return a / a.max()

def puff_strip(name, rgb, frames=4, n=96, grow=(.5, 1.0), opac=(1.0, .0), seed=1, shade=.22):
    strip = Image.new('RGBA', (n * frames, n))
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    for f in range(frames):
        t = f / (frames - 1)
        r = n * .5 * (grow[0] + (grow[1] - grow[0]) * t)
        nz = fbm(n, seed + f * 3)
        rr = np.sqrt((xx - n / 2) ** 2 + (yy - n / 2) ** 2)
        warp = r * (.82 + .3 * nz)
        al = np.clip(1 - rr / warp, 0, 1) ** .8
        al = al * (opac[0] + (opac[1] - opac[0]) * t ** 1.3 + .12 * (1 - t)) * (1 if f < frames - 1 else 1)
        sh = 1 - shade * (nz - .5) * 2 - .1 * ((xx - n / 2) + (yy - n / 2)) / n
        col = np.clip(np.array(rgb, np.float32)[None, None] * sh[..., None], 0, 255)
        a = np.dstack([col, al.clip(0, 1) * 255]).astype(np.uint8)
        strip.paste(Image.fromarray(a, 'RGBA'), (f * n, 0))
    save(strip, name)

puff_strip("fx_smoke_strip.png", (232, 232, 236), seed=11)
puff_strip("fx_dust_strip.png", (214, 190, 150), seed=31, opac=(.7, 0.0), shade=.3)

# skid-mark stamp: 48x8, tile along its length; two soft ends. Alpha only black rubber with grain
n = 256
g = fbm(n, 5)[:8 * 6, :48 * 4]
st = np.zeros((8, 48), np.float32)
r = np.random.default_rng(2)
yy, xx = np.mgrid[0:8, 0:48].astype(np.float32)
across = np.clip(1 - np.abs(yy - 3.5) / 3.6, 0, 1) ** .6
along = np.clip(np.minimum(xx, 47 - xx) / 5, 0, 1)
grain = .72 + .28 * r.random((8, 48))
al = across * along * grain * .85
save(Image.fromarray(np.dstack([np.full((8, 48, 3), 14), (al * 255)]).astype(np.uint8), 'RGBA'), "fx_skid_stamp.png")

# sparks: 4 frames 32x32, a bright star that contracts
strip = Image.new('RGBA', (128, 32))
for f in range(4):
    S = 8; im = Image.new('RGBA', (32 * S, 32 * S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    t = f / 3; ln = (13 - 7 * t) * S; wd = (2.2 - 1.4 * t) * S; c = 16 * S
    for k, ang in enumerate((0, 45, 90, 135, 20, 160)):
        a = math.radians(ang); L2 = ln * (1 if k < 4 else .55)
        for sgn in (-1, 1):
            ex, ey = c + math.cos(a) * L2 * sgn, c + math.sin(a) * L2 * sgn
            d.polygon([(c + math.sin(a) * wd, c - math.cos(a) * wd), (ex, ey), (c - math.sin(a) * wd, c + math.cos(a) * wd)], fill=(255, 214, 110, int(255 * (1 - .55 * t))))
    d.ellipse([c - 3.2 * S * (1 - t * .5), c - 3.2 * S * (1 - t * .5), c + 3.2 * S * (1 - t * .5), c + 3.2 * S * (1 - t * .5)], fill=(255, 255, 240, 255))
    im = im.filter(ImageFilter.GaussianBlur(.6 * S))
    glow = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(glow).ellipse([c - 9 * S, c - 9 * S, c + 9 * S, c + 9 * S], fill=(255, 160, 40, int(90 * (1 - t))))
    glow = glow.filter(ImageFilter.GaussianBlur(5 * S))
    strip.paste(Image.alpha_composite(glow, im).resize((32, 32), Image.LANCZOS), (f * 32, 0))
save(strip, "fx_spark_strip.png")

# boost flame: 4 frames 96x48, flame points to -X; the rear anchor is the right-centre (95,24)
strip = Image.new('RGBA', (384, 48))
yy, xx = np.mgrid[0:48, 0:96].astype(np.float32)
for f in range(4):
    r = np.random.default_rng(40 + f)
    ln = 78 + [0, 14, -6, 8][f]
    tx = (95 - xx) / ln          # 0 at nozzle .. 1 at the tip
    wob = np.sin(xx * .35 + f * 1.7) * 1.2 * tx
    wid = np.clip(1 - tx, 0, 1) ** .7 * (15 + 2 * np.sin(f * 2.1))
    dy = np.abs(yy - 24 - wob)
    outer = np.clip(1 - dy / np.maximum(wid, .1), 0, 1) * (tx >= 0) * (tx <= 1)
    inner = np.clip(1 - dy / np.maximum(wid * .45, .1), 0, 1) * (tx >= 0) * (tx <= .62)
    core = np.clip(1 - dy / np.maximum(wid * .2, .1), 0, 1) * (tx >= 0) * (tx <= .35)
    col = np.zeros((48, 96, 3), np.float32)
    col += outer[..., None] * np.array([40, 150, 255.]) * 1.0
    col = col * (1 - inner[..., None]) + inner[..., None] * np.array([120, 225, 255.])
    col = col * (1 - core[..., None]) + core[..., None] * np.array([255, 255, 255.])
    al = np.clip(outer * 1.4, 0, 1) * (1 - np.clip((tx - .75) / .25, 0, 1) * .6)
    fl = Image.fromarray(np.dstack([col, al * 255]).clip(0, 255).astype(np.uint8), 'RGBA').filter(ImageFilter.GaussianBlur(.8))
    strip.paste(fl, (f * 96, 0))
save(strip, "fx_boost_strip.png")
# generic headlight pool (additive hint), pointing +X from the left-centre: 160x96
yy, xx = np.mgrid[0:96, 0:160].astype(np.float32)
tx = xx / 160; wd = 10 + tx * 38
al = np.clip(1 - np.abs(yy - 48) / wd, 0, 1) ** 1.4 * (1 - tx) ** 1.5 * .55
save(Image.fromarray(np.dstack([np.full((96, 160, 3), (255, 244, 205)), al * 255]).astype(np.uint8), 'RGBA'), "fx_headlight_beam.png")
print("post ok")
