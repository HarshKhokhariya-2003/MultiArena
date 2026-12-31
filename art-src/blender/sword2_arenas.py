"""Sword Duel arena floors (1024x1024 top-down) + effect sprites. Run: ~/.venvs/multiarena/bin/python sword2_arenas.py
Original procedural art (NumPy/Pillow). Outputs to multiarena-godot/assets/sprites/sword2/."""
import os, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
OUT = '/Users/harshkhokhariya/Desktop/MultiArena/multiarena-godot/assets/sprites/sword2'
os.makedirs(OUT, exist_ok=True)
N = 1024
BORDER = 40   # outer trim band width in px; playable floor = image minus this band on every side
rs = np.random.RandomState(7)

def hexc(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32)
def noise(scale, seed=0):
    r = np.random.RandomState(seed); s = max(2, N // scale)
    a = Image.fromarray((r.rand(s, s) * 255).astype(np.uint8)).resize((N, N), Image.BICUBIC)
    return np.asarray(a, np.float32) / 255.0
def fbm(seed=0, scales=(256, 96, 32, 12, 4), w=(1, .6, .4, .3, .2)):
    t = sum(noise(s, seed + i) * wi for i, (s, wi) in enumerate(zip(scales, w)))
    t = t / sum(w); return t
def grain(a, amt, seed=1):
    g = np.random.RandomState(seed).normal(0, amt, (N, N, 1)).astype(np.float32); return a + g
def to_img(a): return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGB')
def vignette(a, k=0.22):
    yy, xx = np.mgrid[0:N, 0:N]; d = np.hypot(xx - N / 2, yy - N / 2) / (N * 0.72)
    return a * (1 - k * np.clip(d, 0, 1.2) ** 2)[..., None]
def edge_shade(a, inner=BORDER, width=26, strength=0.38):
    yy, xx = np.mgrid[0:N, 0:N]; d = np.minimum(np.minimum(xx, N - 1 - xx), np.minimum(yy, N - 1 - yy)).astype(np.float32)
    s = np.clip(1 - (d - inner) / width, 0, 1) ** 1.8 * strength
    return a * (1 - s)[..., None]
def tile_pattern(kind, base, alt, rows, cols, seed, mortar, jitter=0.08, stagger=False):
    """returns colour field with per-tile tint + mortar mask; also bevel highlights"""
    r = random.Random(seed); col = np.zeros((N, N, 3), np.float32); mask = np.zeros((N, N), np.float32)
    hi = np.zeros((N, N), np.float32)
    th = N / rows
    for ri in range(rows):
        off = (th * 1.0 * (0.5 if (stagger and ri % 2) else 0))
        tw = N / cols
        for ci in range(-1, cols + 1):
            x0 = int(ci * tw + off); x1 = int((ci + 1) * tw + off); y0 = int(ri * th); y1 = int((ri + 1) * th)
            k = r.random(); c = base * (1 - k) + alt * k; c = c * (1 + r.uniform(-jitter, jitter))
            xa, xb, ya, yb = max(0, x0), min(N, x1), max(0, y0), min(N, y1)
            if xb <= xa or yb <= ya: continue
            gy = np.linspace(1 + r.uniform(0, .09), 1 - r.uniform(0, .09), yb - ya)[:, None, None]; gx = np.linspace(1 + r.uniform(0, .07), 1 - r.uniform(0, .07), xb - xa)[None, :, None]
            col[ya:yb, xa:xb] = c * gy * gx
            col[max(ya, yb - 6):yb, xa:xb] *= 0.80; col[ya:yb, max(xa, xb - 6):xb] *= 0.84
            m = 3
            mask[ya:min(N, ya + m), xa:xb] = 1; mask[ya:yb, xa:min(N, xa + m)] = 1
            hi[min(N - 1, ya + m):min(N, ya + m + 2), xa:xb] = 1; hi[ya:yb, min(N - 1, xa + m):min(N, xa + m + 2)] = 1
    return col, mask, hi
def frame_border(img, trim, accent, deco=None, inner_line=True, stud=True, bevel=True):
    d = ImageDraw.Draw(img, 'RGBA'); tc = tuple(int(v) for v in hexc(trim)); ac = tuple(int(v) for v in hexc(accent))
    d.rectangle([0, 0, N - 1, N - 1], outline=tc, width=BORDER)
    if bevel:
        d.rectangle([0, 0, N - 1, N - 1], outline=tuple(min(255, v + 40) for v in tc) + (255,), width=4)
        d.rectangle([BORDER - 4, BORDER - 4, N - BORDER + 3, N - BORDER + 3], outline=tuple(int(v * 0.55) for v in tc) + (255,), width=4)
    if inner_line:
        d.rectangle([BORDER + 8, BORDER + 8, N - BORDER - 9, N - BORDER - 9], outline=ac + (255,), width=5)
        d.rectangle([BORDER + 15, BORDER + 15, N - BORDER - 16, N - BORDER - 16], outline=ac + (90,), width=2)
    if stud:
        for cx, cy in ((22, 22), (N - 23, 22), (22, N - 23), (N - 23, N - 23)):
            d.ellipse([cx - 11, cy - 11, cx + 11, cy + 11], fill=tuple(int(v * 0.5) for v in tc) + (255,))
            d.ellipse([cx - 8, cy - 8, cx + 8, cy + 8], fill=ac + (255,)); d.ellipse([cx - 4, cy - 6, cx, cy - 2], fill=(255, 255, 255, 150))
    return img
def center_emblem(img, color, rings=(150, 118, 64), alpha=70):
    d = ImageDraw.Draw(img, 'RGBA'); c = tuple(int(v) for v in hexc(color))
    for i, r in enumerate(rings):
        d.ellipse([N / 2 - r, N / 2 - r, N / 2 + r, N / 2 + r], outline=c + (alpha,), width=5 if i == 0 else 3)
    for k in range(8):
        a = k * math.pi / 4
        d.line([N / 2 + math.cos(a) * rings[2], N / 2 + math.sin(a) * rings[2], N / 2 + math.cos(a) * rings[1], N / 2 + math.sin(a) * rings[1]], fill=c + (alpha,), width=3)
    return img
def paste_overlay(img, ov): return Image.alpha_composite(img.convert('RGBA'), ov).convert('RGB')
def scuff(seed, color, n=60, alpha=40):
    r = random.Random(seed); ov = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    for _ in range(n):
        x, y = r.uniform(BORDER + 20, N - BORDER - 20), r.uniform(BORDER + 20, N - BORDER - 20); a = r.uniform(0, math.pi); L = r.uniform(20, 90)
        d.line([x, y, x + math.cos(a) * L, y + math.sin(a) * L], fill=color + (r.randint(alpha // 2, alpha),), width=r.randint(1, 3))
    return ov.filter(ImageFilter.GaussianBlur(1.2))
def cracks(seed, n, color=(30, 28, 26), alpha=120):
    r = random.Random(seed); ov = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    for _ in range(n):
        x, y = r.uniform(BORDER + 40, N - BORDER - 40), r.uniform(BORDER + 40, N - BORDER - 40); a = r.uniform(0, 6.28)
        pts = [(x, y)]
        for _ in range(r.randint(5, 12)):
            a += r.uniform(-0.6, 0.6); L = r.uniform(10, 26); x += math.cos(a) * L; y += math.sin(a) * L; pts.append((x, y))
        d.line(pts, fill=color + (alpha,), width=2)
    return ov.filter(ImageFilter.GaussianBlur(0.7))

# ---- courtyard: grey flagstone ----------------------------------------------------
def courtyard():
    base, alt = hexc('#8C8A82'), hexc('#7B7970')
    col, mask, hi = tile_pattern('flag', base, alt, 7, 7, 11, None, 0.10, stagger=True)
    f = fbm(3); col = col * (0.78 + 0.42 * f)[..., None]
    col = col * (1 - 0.55 * mask[..., None]) + hexc('#2A2A2E') * 0.55 * mask[..., None]
    col = col + 22 * hi[..., None]
    col = grain(col, 4.5, 2); col = vignette(col, 0.18); col = edge_shade(col)
    img = to_img(col)
    img = paste_overlay(img, cracks(5, 14)); img = paste_overlay(img, scuff(6, (60, 58, 56), 70, 50))
    # moss tufts in joints near edges
    ov = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(ov); r = random.Random(9)
    for _ in range(70):
        x = r.choice([r.uniform(BORDER, 140), r.uniform(N - 140, N - BORDER)]); y = r.uniform(BORDER, N - BORDER)
        if r.random() < .5: x, y = y, x
        d.ellipse([x - 9, y - 5, x + 9, y + 5], fill=(70, 110, 62, 70))
    img = paste_overlay(img, ov.filter(ImageFilter.GaussianBlur(3)))
    img = center_emblem(img.convert('RGBA'), '#D8D2BE', alpha=55).convert('RGB')
    img = frame_border(img, '#D8D2BE', '#C0392B')
    return img
# ---- bamboo temple: wooden planks -------------------------------------------------
def bamboo():
    base, alt = hexc('#B8935A'), hexc('#A67F49')
    rows = 12; ph = N / rows; col = np.zeros((N, N, 3), np.float32); r = random.Random(21)
    f = fbm(8, scales=(512, 128, 48, 10, 3), w=(.5, .5, .6, .4, .3))
    yy, xx = np.mgrid[0:N, 0:N]
    for i in range(rows):
        y0, y1 = int(i * ph), int((i + 1) * ph); k = r.random(); c = base * (1 - k) + alt * k
        col[y0:y1] = c
        # butt joints
        x = r.uniform(120, 420)
        while x < N:
            col[y0:y1, int(x):int(x) + 3] *= 0.45; x += r.uniform(300, 520)
        col[y0:y0 + 3] *= 0.4; col[y1 - 2:y1] *= 1.1
    # wood grain: stretched noise along x
    gr = np.asarray(Image.fromarray((np.random.RandomState(4).rand(N, 40) * 255).astype(np.uint8)).resize((N, N), Image.BICUBIC), np.float32) / 255
    gr2 = np.asarray(Image.fromarray((np.random.RandomState(5).rand(N // 3, 6) * 255).astype(np.uint8)).resize((N, N), Image.BICUBIC), np.float32) / 255
    col = col * (0.82 + 0.2 * gr[..., None] + 0.12 * gr2[..., None] + 0.12 * f[..., None])
    # nail heads
    img = to_img(grain(col, 3.5, 3)); d = ImageDraw.Draw(img, 'RGBA')
    for i in range(rows):
        for nx in (70, N - 70):
            cy = int(i * ph + ph / 2); d.ellipse([nx - 4, cy - 4, nx + 4, cy + 4], fill=(60, 40, 22, 200)); d.ellipse([nx - 2, cy - 3, nx, cy - 1], fill=(240, 220, 170, 160))
    a = np.asarray(img, np.float32); a = vignette(a, 0.16); a = edge_shade(a); img = to_img(a)
    img = paste_overlay(img, scuff(31, (70, 46, 22), 80, 45))
    # scattered bamboo leaves
    ov = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(ov); r = random.Random(12)
    for _ in range(26):
        x, y, a = r.uniform(BORDER + 30, N - BORDER - 30), r.uniform(BORDER + 30, N - BORDER - 30), r.uniform(0, 6.28)
        L, W = r.uniform(40, 64), r.uniform(7, 10)
        pts = [(x + math.cos(a) * L * t / 8 - math.sin(a) * W * math.sin(math.pi * t / 8) * s_, y + math.sin(a) * L * t / 8 + math.cos(a) * W * math.sin(math.pi * t / 8) * s_) for s_ in (1, -1) for t in (range(0, 9) if s_ == 1 else range(8, -1, -1))]
        d.polygon(pts, fill=(r.randint(70, 100), r.randint(130, 160), r.randint(70, 90), 215))
        d.line([x, y, x + math.cos(a) * L, y + math.sin(a) * L], fill=(40, 90, 50, 200), width=1)
    sh = ov.filter(ImageFilter.GaussianBlur(3)); sh_a = np.asarray(sh, np.uint8).copy(); sh_a[..., :3] = 20; sh_a[..., 3] = (sh_a[..., 3] * 0.35).astype(np.uint8)
    base_i = img.convert('RGBA'); base_i.alpha_composite(Image.fromarray(sh_a, 'RGBA'), (3, 4)); base_i.alpha_composite(ov); img = base_i.convert('RGB')
    img = center_emblem(img.convert('RGBA'), '#5A3C1E', rings=(150, 118, 64), alpha=80).convert('RGB')
    img = frame_border(img, '#5A3C1E', '#E8F0D0')
    return img
# ---- desert fortress: sandstone tiles + drifted sand ---------------------------------
def desert():
    base, alt = hexc('#D8B77A'), hexc('#C9A566')
    col, mask, hi = tile_pattern('sand', base, alt, 5, 5, 41, None, 0.08)
    f = fbm(13); col = col * (0.8 + 0.4 * f)[..., None]
    col = col * (1 - 0.5 * mask[..., None]) + hexc('#6A4522') * 0.5 * mask[..., None]; col = col + 18 * hi[..., None]
    # ripples of drifting sand
    yy, xx = np.mgrid[0:N, 0:N]; rip = np.sin((xx * 0.5 + yy * 0.9) / 11 + 6 * fbm(17)) * 0.5 + 0.5
    drift = np.clip((fbm(19) - 0.52) * 3.2, 0, 1) * 0.8
    sandc = hexc('#E8CB92') * (0.94 + 0.08 * rip[..., None])
    col = col * (1 - drift[..., None]) + sandc * drift[..., None]
    col = grain(col, 5, 5); col = vignette(col, 0.16); col = edge_shade(col)
    img = to_img(col); img = paste_overlay(img, cracks(43, 8, (90, 58, 30), 110))
    # carved border glyph band (inner)
    ov = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    for side in range(4):
        for k in range(14):
            t = BORDER + 70 + k * (N - 2 * BORDER - 140) / 13
            p = [(t, BORDER + 34), (t, BORDER + 34), (BORDER + 34, t), (BORDER + 34, t)]
            for (cx, cy) in ((t, BORDER + 36), (t, N - BORDER - 36), (BORDER + 36, t), (N - BORDER - 36, t)):
                d.polygon([(cx - 8, cy), (cx, cy - 9), (cx + 8, cy), (cx, cy + 9)], outline=(122, 78, 38, 150))
        break
    img = paste_overlay(img, ov)
    img = center_emblem(img.convert('RGBA'), '#7A4E26', alpha=70).convert('RGB')
    img = frame_border(img, '#7A4E26', '#FFE2A0')
    return img
# ---- moonlight: blue slate with moonbeams --------------------------------------------
def moonlight():
    base, alt = hexc('#5E6B8F'), hexc('#52607F')
    col, mask, hi = tile_pattern('slate', base, alt, 8, 8, 61, None, 0.07)
    f = fbm(23); col = col * (0.74 + 0.46 * f)[..., None]
    col = col * (1 - 0.6 * mask[..., None]) + hexc('#141B33') * 0.6 * mask[..., None]; col = col + 20 * hi[..., None]
    yy, xx = np.mgrid[0:N, 0:N]
    # moonbeam pools: soft elongated light patches
    beams = np.zeros((N, N), np.float32)
    for (cx, cy, sx, sy) in ((330, 300, 220, 120), (700, 640, 260, 140), (500, 860, 160, 90)):
        beams += np.exp(-(((xx - cx) / sx) ** 2 + ((yy - cy) / sy) ** 2))
    col = col + (beams * 34)[..., None] * np.array([0.8, 0.95, 1.2], np.float32)
    col = grain(col, 4, 6); col = vignette(col, 0.26); col = edge_shade(col, strength=0.45)
    img = to_img(col); img = paste_overlay(img, cracks(63, 10, (14, 18, 36), 140))
    img = center_emblem(img.convert('RGBA'), '#9FC3FF', rings=(150, 118, 64), alpha=120).convert('RGB')
    # glow on emblem
    g = Image.new('RGBA', (N, N), (0, 0, 0, 0)); gd = ImageDraw.Draw(g)
    for r_ in (150, 118):
        gd.ellipse([N / 2 - r_, N / 2 - r_, N / 2 + r_, N / 2 + r_], outline=(159, 195, 255, 90), width=9)
    img = paste_overlay(img, g.filter(ImageFilter.GaussianBlur(7)))
    img = frame_border(img, '#C9D4F5', '#9FC3FF')
    ov = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    d.rectangle([BORDER + 8, BORDER + 8, N - BORDER - 9, N - BORDER - 9], outline=(159, 195, 255, 120), width=9)
    img = paste_overlay(img, ov.filter(ImageFilter.GaussianBlur(5)))
    return img

for name, fn in (('courtyard', courtyard), ('bamboo', bamboo), ('desert', desert), ('moonlight', moonlight)):
    fn().save('%s/arena_%s.png' % (OUT, name), optimize=True); print('arena', name)

# ---- effects --------------------------------------------------------------------------
yy, xx = np.mgrid[0:128, 0:128]
sh = np.exp(-(((xx - 64) / 44.0) ** 2 + ((yy - 32) / 17.0) ** 2) * 1.5)
sh = np.clip(sh * 1.05 - 0.02, 0, 1)
im = Image.new('RGBA', (128, 64), (15, 10, 20, 255)); im.putalpha(Image.fromarray((sh[:64] * 200).astype(np.uint8), 'L'))
im.save(OUT + '/shadow.png')
# sword trail crescent 256x256 (white, soft). Outer arc faces +x (swing direction); tail fades toward the -y end.
S = 256; yy, xx = np.mgrid[0:S, 0:S].astype(np.float32); cx, cy = 128 - 56, 128
dx, dy = xx - cx, yy - cy; r = np.hypot(dx, dy); ang = np.arctan2(dy, dx)
inner, outer = 118, 178
t = np.clip((r - inner) / (outer - inner), 0, 1)
prof = np.clip(np.sin(np.pi * t), 0, 1) ** 0.8                      # thick in the middle of the band
span = np.clip(1 - np.abs(ang) / math.radians(78), 0, 1) ** 0.9
lead = np.clip(0.35 + 0.65 * (0.5 + 0.5 * np.sin(ang * 1.0 + 1.2)), 0, 1)   # brighter toward the leading (+y) end
a = prof * span * lead
core = np.exp(-((r - (inner + (outer - inner) * 0.62)) ** 2) / (2 * 4.0 ** 2)) * span * lead
a = np.clip(a * 0.75 + core * 0.55, 0, 1)
tr = Image.new('RGBA', (S, S), (255, 255, 255, 255)); tr.putalpha(Image.fromarray((a * 255).astype(np.uint8), 'L').filter(ImageFilter.GaussianBlur(2.2)))
tr.save(OUT + '/sword_trail.png')
# block sparks: 4 frames of 96x96 horizontal strip
fr = []
for k in range(4):
    S2 = 96; im = Image.new('RGBA', (S2, S2), (0, 0, 0, 0)); d = ImageDraw.Draw(im); rr = random.Random(100 + k)
    prog = k / 3.0; L0 = 8 + 30 * prog; L1 = 18 + 24 * prog
    for i in range(10):
        a = i * math.tau / 10 + rr.uniform(-.2, .2); l0 = L0 * rr.uniform(.6, 1); l1 = l0 + L1 * rr.uniform(.5, 1) * (1 - 0.5 * prog)
        w = max(1, int(4 - 2.5 * prog)); col = (255, 236, 160, int(255 * (1 - 0.55 * prog)))
        d.line([48 + math.cos(a) * l0, 48 + math.sin(a) * l0, 48 + math.cos(a) * l1, 48 + math.sin(a) * l1], fill=col, width=w)
    glow = Image.new('RGBA', (S2, S2), (0, 0, 0, 0)); gd = ImageDraw.Draw(glow); gr = int(20 * (1 - 0.75 * prog)) + 4
    gd.ellipse([48 - gr, 48 - gr, 48 + gr, 48 + gr], fill=(255, 245, 210, int(230 * (1 - prog))))
    im = Image.alpha_composite(glow.filter(ImageFilter.GaussianBlur(4)), im.filter(ImageFilter.GaussianBlur(0.6)))
    d2 = ImageDraw.Draw(im); d2.ellipse([48 - 4 + 0, 48 - 4, 48 + 4, 48 + 4], fill=(255, 255, 255, int(255 * (1 - prog))))
    fr.append(im)
strip = Image.new('RGBA', (96 * 4, 96)); [strip.paste(f, (i * 96, 0)) for i, f in enumerate(fr)]; strip.save(OUT + '/block_spark.png')
# dust puffs 96x96 (4 frames, individual files like sumo2)
for k in range(4):
    S3 = 96; n = np.zeros((S3, S3), np.float32); rng = random.Random(10 + k)
    blobs = [(48 + rng.uniform(-10, 10), 48 + rng.uniform(-10, 10), rng.uniform(14, 24)) for _ in range(6 + k)]
    y2, x2 = np.mgrid[0:S3, 0:S3]
    for bx, by, br in blobs: n = np.maximum(n, np.clip(1 - np.hypot(x2 - bx, y2 - by) / br, 0, 1))
    n = n ** 0.8 * (0.55 + 0.4 * (k / 3)) * (1 - 0.25 * k / 3)
    im = Image.new('RGBA', (S3, S3), (232, 226, 214, 255)); im.putalpha(Image.fromarray((np.clip(n, 0, 1) * 150).astype(np.uint8), 'L').filter(ImageFilter.GaussianBlur(3)))
    im.save(OUT + '/dust_puff_%02d.png' % k)
print('effects done')
