"""Pack sumo2 sprites (run with ~/.venvs/multiarena/bin/python). Reads art-src/render/sumo2/{p1,p2}/*.png (480px) and dohyo_raw.png."""
import os, json, math, random
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
ROOT = '/Users/harshkhokhariya/Desktop/MultiArena'
SRC = ROOT + '/art-src/render/sumo2'
OUT = ROOT + '/multiarena-godot/assets/sprites/sumo2'
os.makedirs(OUT, exist_ok=True)
ANIMS = {  # frames, fps, loop
 'idle': (4, 5, True), 'walk': (6, 12, True), 'run': (3, 12, True), 'push': (3, 10, True), 'guard': (2, 6, True),
 'knockback': (3, 12, False), 'stumble': (2, 8, True), 'fall': (3, 8, False), 'victory': (3, 7, True), 'defeat': (2, 4, False)}
DIRS = ['front', 'frontright', 'right', 'backright', 'back']
F = 160; PIV = (80, 104); PAD = 2
total_px = 0; strips = {}
sheet_cells = {}
for v in ('p1', 'p2'):
    for an, (n, fps, loop) in ANIMS.items():
        for d in DIRS:
            fr = []
            for i in range(n):
                im = Image.open('%s/%s/%s_%s_%s_%02d.png' % (SRC, v, v, an, d, i)).convert('RGBA')
                im = im.resize((F, F), Image.LANCZOS)
                fr.append(im)
            # union crop (shared by both variants so offsets match)
            if v == 'p1':
                bb = None
                for im in fr:
                    a = np.array(im)[:, :, 3]
                    ys, xs = np.where(a > 6)
                    b = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
                    bb = b if bb is None else (min(bb[0], b[0]), min(bb[1], b[1]), max(bb[2], b[2]), max(bb[3], b[3]))
                bb = (max(0, bb[0] - PAD), max(0, bb[1] - PAD), min(F, bb[2] + PAD), min(F, bb[3] + PAD))
                strips[(an, d)] = bb
            bb = strips[(an, d)]  # NOTE p2 uses p1 box; widen later if needed
            w, h = bb[2] - bb[0], bb[3] - bb[1]
            strip = Image.new('RGBA', (w * n, h))
            for i, im in enumerate(fr):
                strip.paste(im.crop(bb), (i * w, 0))
            strip.save('%s/%s_%s_%s.png' % (OUT, v, an, d), optimize=True)
            total_px += w * h * n
            sheet_cells[(v, an, d)] = fr
# frames.json
j = {'frame_size': [F, F], 'pivot': list(PIV), 'camera': 'orthographic, 52 deg pitch (38 deg tilt from vertical), ~33 px per world unit at frame scale',
     'directions': DIRS, 'mirror_rule': 'Render headings front, frontright, right, backright, back (screen-relative, facing: front=down-screen, back=up-screen). For left-side headings flip the sprite horizontally about the pivot x (x=80 of the 160 frame): draw with scale.x = -1 and region offset mirrored: off_x_mirrored = 160 - (off_x + w).',
     'strip_layout': 'Each PNG is a horizontal strip of N cropped frames of size crop.w x crop.h. crop.x/crop.y is the top-left of the crop inside the 160x160 frame; the pivot stays (80,104) in frame coordinates, so draw the strip frame at (-80 + crop.x, -104 + crop.y) relative to the ground contact point.',
     'variants': {'p1': 'coral belt #F16A55', 'p2': 'blue belt #548EFF'}, 'files': '{p1|p2}_{anim}_{dir}.png', 'animations': {}, 'crops': {},
     'baked_shadow': False}
for an, (n, fps, loop) in ANIMS.items():
    j['animations'][an] = {'frames': n, 'fps': fps, 'loop': loop}
for (an, d), bb in strips.items():
    j['crops'].setdefault(an, {})[d] = {'x': bb[0], 'y': bb[1], 'w': bb[2] - bb[0], 'h': bb[3] - bb[1]}
j['memory_bytes_uncompressed_rgba'] = total_px * 4
j['memory_mb'] = round(total_px * 4 / 1048576, 2)
j['memory_mb_uncropped_equivalent'] = round(2 * 5 * sum(n for n, _, _ in ANIMS.values()) * F * F * 4 / 1048576, 2)
json.dump(j, open(OUT + '/frames.json', 'w'), indent=1)
print('memory MB', j['memory_mb'], 'frames', 2 * 5 * sum(n for n, _, _ in ANIMS.values()))

# contact sheets
def sheet(v, path, cell=128):
    rows = list(ANIMS)
    W = 5 * 3 * cell; H = len(rows) * cell
    S = Image.new('RGBA', (W, H), (92, 74, 58, 255))
    dr = ImageDraw.Draw(S)
    for r, an in enumerate(rows):
        n = ANIMS[an][0]
        idx = sorted(set([0, n // 2, n - 1]))
        idx = (idx + [idx[-1]] * 3)[:3] if len(idx) < 3 else idx
        for c, d in enumerate(DIRS):
            for k, i in enumerate(idx):
                im = sheet_cells[(v, an, d)][i].resize((cell, cell), Image.LANCZOS)
                x, y = (c * 3 + k) * cell, r * cell
                S.alpha_composite(im, (x, y))
                px = x + int(PIV[0] * cell / F); py = y + int(PIV[1] * cell / F)
                dr.line([px - 4, py, px + 4, py], fill=(0, 255, 255, 255)); dr.line([px, py - 4, px, py + 4], fill=(0, 255, 255, 255))
        dr.text((3, r * cell + 3), an, fill=(255, 255, 255, 255))
    S.convert('RGB').save(path)
os.makedirs(ROOT + '/art-src/previews', exist_ok=True)
sheet('p1', ROOT + '/art-src/previews/sumo2_sheet.png')
sheet('p2', ROOT + '/art-src/previews/sumo2_sheet_p2.png')

# --- dohyo + particles ---
random.seed(3); np.random.seed(3)
raw = Image.open(SRC + '/dohyo_raw.png').convert('RGBA')
a = np.array(raw).astype(np.float32)
H = W = 1024
yy, xx = np.mgrid[0:H, 0:W]
rr = np.hypot(xx - 512, yy - 512)
# fine grain on sand area
g = np.random.normal(0, 5.0, (H, W, 1)).astype(np.float32)
mask_sand = (rr < 384)[..., None]
a[:, :, :3] += g * mask_sand
# warm tint
a[:, :, 0] = np.where(mask_sand[..., 0], a[:, :, 0] * 1.05 + 4, a[:, :, 0]); a[:, :, 2] = np.where(mask_sand[..., 0], a[:, :, 2] * 0.97, a[:, :, 2])
img = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA')
# soften chalk lines: blend toward sand by re-tint using overlay
ov = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
# contact shadow under rope (inside playable area)
sh = np.zeros((H, W), np.float32)
sh = np.clip((rr - 352) / 34.0, 0, 1) * (rr < 386)
sh = sh ** 1.6 * 0.38
shadow = Image.fromarray((sh * 255).astype(np.uint8), 'L').filter(ImageFilter.GaussianBlur(3))
black = Image.new('RGBA', (W, H), (40, 24, 10, 255)); black.putalpha(shadow)
img = Image.alpha_composite(img, black)
# footprint smudges
fp = Image.new('L', (W, H), 0); fd = ImageDraw.Draw(fp)
for _ in range(16):
    cx, cy = random.gauss(512, 120), random.gauss(512, 90); ang = random.uniform(0, math.pi)
    for off in (-14, 14):
        ex, ey = cx + off * math.cos(ang + 1.57), cy + off * math.sin(ang + 1.57)
        fd.ellipse([ex - 9, ey - 17, ex + 9, ey + 17], fill=random.randint(30, 60))
fp = fp.filter(ImageFilter.GaussianBlur(5))
fpc = Image.new('RGBA', (W, H), (70, 48, 24, 255)); fpc.putalpha(fp.point(lambda v: int(v * 0.55)))
sandmask = Image.fromarray(((rr < 380) * 255).astype(np.uint8), 'L')
fpc.putalpha(Image.fromarray((np.array(fpc.split()[3]) * (np.array(sandmask) > 0)).astype(np.uint8)))
img = Image.alpha_composite(img, fpc)
# tone down chalk lines: lighten-less. find near-white pixels in sand and blend to sand-tint
arr = np.array(img).astype(np.float32)
white = (arr[:, :, :3].min(axis=2) > 205) & (rr < 380)
sand = np.array(img.filter(ImageFilter.GaussianBlur(14))).astype(np.float32)
for c in range(3):
    arr[:, :, c] = np.where(white, arr[:, :, c] * 0.45 + 232 * 0.0 + 0.55 * np.array([236, 224, 190])[c] * 0.5 + 0.0, arr[:, :, c])
img2 = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGBA')
# soften line edges
lm = Image.fromarray((white * 255).astype(np.uint8), 'L').filter(ImageFilter.GaussianBlur(1.2))
img = Image.composite(img2.filter(ImageFilter.GaussianBlur(0.8)), img, lm)
img.save(OUT + '/dohyo.png', optimize=True)
# dust puffs 96x96
for k in range(4):
    S = 96
    n = np.zeros((S, S), np.float32)
    cx = cy = S / 2
    rng = random.Random(10 + k)
    blobs = [(cx + rng.uniform(-10, 10), cy + rng.uniform(-10, 10), rng.uniform(14, 24)) for _ in range(6 + k)]
    yy2, xx2 = np.mgrid[0:S, 0:S]
    for bx, by, br in blobs:
        n = np.maximum(n, np.clip(1 - np.hypot(xx2 - bx, yy2 - by) / br, 0, 1))
    n = n ** 0.8 * (0.55 + 0.4 * (k / 3))
    im = Image.new('RGBA', (S, S), (226, 206, 168, 255)); im.putalpha(Image.fromarray((np.clip(n, 0, 1) * 150).astype(np.uint8), 'L').filter(ImageFilter.GaussianBlur(3)))
    im.save(OUT + '/dust_puff_%02d.png' % k)
S = 128
yy2, xx2 = np.mgrid[0:S, 0:S]; r2 = np.hypot(xx2 - 64, yy2 - 64)
ring = np.exp(-((r2 - 50) ** 2) / (2 * 3.2 ** 2)) * 0.95 + np.exp(-((r2 - 46) ** 2) / (2 * 9 ** 2)) * 0.18
im = Image.new('RGBA', (S, S), (255, 255, 255, 255)); im.putalpha(Image.fromarray((np.clip(ring, 0, 1) * 255).astype(np.uint8), 'L'))
im.save(OUT + '/impact_ring.png')
print('done')
