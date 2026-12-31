"""Tug of War post."""
import json
from arcade2_postlib import *
G = 'tug_of_war'
RAW = f'{SCR}'
os.makedirs(os.path.join(OUT, G), exist_ok=True)
POSES = {'rest': 2, 'pull': 4, 'strain': 2, 'win': 4, 'fall': 4}
frames = {}
for team in ('red', 'blue'):
    for anim, n in POSES.items():
        for i in range(n):
            im = Image.open(f'{RAW}/tug/{team}_{anim}_{i}.png').convert('RGBA')
            im = down(im, (256, 256))
            save(im, G, f'{team}_{anim}_{i}.png')
for anim, n in POSES.items():
    frames[anim] = n
json.dump({'frame_size': [256, 256], 'pivot': [128, 222.4], 'px_per_unit_model': 60.95, 'teams': {'red': 'player 1 (bottom, P_COL[0])', 'blue': 'player 2 / computer (top, P_COL[1])'},
           'anims': {'rest': {'frames': 2, 'fps': 2, 'loop': True}, 'pull': {'frames': 4, 'fps': 10, 'loop': True, 'note': 'one cycle per tap, play a frame per tap or at 10 fps'},
                     'strain': {'frames': 2, 'fps': 14, 'loop': True}, 'win': {'frames': 4, 'fps': 8, 'loop': True}, 'fall': {'frames': 4, 'fps': 8, 'loop': False, 'note': 'hold last frame'}}},
          open(os.path.join(OUT, G, 'frames.json'), 'w'), indent=1)
# rope tile 64x128 vertical, seamless (crop one period from the wide render)
for look in ('meadow', 'beach', 'snow'):
    im = Image.open(f'{RAW}/rope/rope_{look}_wide.png').convert('RGBA')
    tile = im.crop((32, 64, 96, 192))
    save(tile, G, f'rope_{look}.png')
    # self-check: seam difference
    a_ = np.asarray(tile, float)
    print(look, 'seam diff', float(np.abs(a_[0] - a_[-1]).mean()))
    shutil_marker = Image.open(f'{RAW}/rope/marker_{look}.png')
    save(shutil_marker, G, f'marker_{look}.png')
# pennant flags: 4 wave frames (white cloth + stripe), 160x112, pole at left edge x=6
def pennant(phase, col):
    W, H = 160, 112
    ss = 4
    im = Image.new('RGBA', (W * ss, H * ss))
    d = ImageDraw.Draw(im)
    pts_top, pts_bot = [], []
    L = 146
    for i in range(0, 41):
        t = i / 40
        x = 10 + t * L
        h = 78 * (1 - t) + 6 * t
        wob = math.sin(t * 5.0 - phase) * 7 * t
        pts_top.append((x, 12 + wob))
        pts_bot.append((x, 12 + h * 0.62 + wob + 18 * (1 - t) * 0.0))
    poly = pts_top + pts_bot[::-1]
    d.polygon([(x * ss, y * ss) for x, y in poly], fill=(250, 250, 248, 255))
    # coloured stripe
    sp_top = [(x, y + (pts_bot[i][1] - y) * 0.36) for i, (x, y) in enumerate(pts_top)]
    sp_bot = [(x, y + (pts_bot[i][1] - y) * 0.66) for i, (x, y) in enumerate(pts_top)]
    d.polygon([(x * ss, y * ss) for x, y in sp_top + sp_bot[::-1]], fill=col + (255,))
    arr = np.asarray(im.resize((W, H), Image.LANCZOS), float)
    # cloth shading folds
    xx = np.mgrid[0:H, 0:W][1]
    fold = 0.93 + 0.07 * np.sin(xx / 160 * 12 - phase * 1.2)
    arr[..., :3] *= fold[..., None]
    out = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGBA')
    pole = Image.new('RGBA', (W, H))
    pd = ImageDraw.Draw(pole)
    pd.rounded_rectangle([5, 2, 11, 108], 3, fill=(60, 44, 30, 255))
    pd.ellipse([2, 0, 14, 12], fill=(245, 195, 77, 255))
    return Image.alpha_composite(pole, out)
MK = {'meadow': (240, 82, 77), 'beach': (57, 127, 232), 'snow': (240, 82, 77)}
for look, col in MK.items():
    strip = Image.new('RGBA', (160 * 4, 112))
    for f in range(4):
        strip.paste(pennant(f * math.pi / 2, col), (160 * f, 0))
    save(strip, G, f'flag_{look}_strip.png')
# arenas: 540x1204 (stretch 2x to 1080x2409)
W, H = 540, 1204
yy, xx = np.mgrid[0:H, 0:W]
def vig(arr, k=0.18):
    v = 1 - k * (((xx - W / 2) / (W / 2)) ** 2 * 0.6 + ((yy - H / 2) / (H / 2)) ** 2 * 0.8)
    return arr * v[..., None]
def big_noise(sig, seed, oct_=1):
    n = tile_noise(256, sig, seed, oct_)
    return np.asarray(Image.fromarray((n * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC), float) / 255
# meadow: mown stripes + blade grain + clover
g1 = big_noise(1.0, 31); g2 = big_noise(6, 32, 3)
stripe = 0.5 + 0.5 * np.sign(np.sin(yy / 40.0 * np.pi))
base = hexa('4EAA5C')[None, None, :] * (0.78 + 0.36 * g2[..., None]) + 14 * (stripe[..., None] - 0.5)
base = base * (0.93 + 0.14 * g1[..., None])
blades = big_noise(0.5, 33)
base = base * (0.94 + 0.12 * blades[..., None])
im = Image.fromarray(np.clip(vig(base), 0, 255).astype(np.uint8)).convert('RGBA')
d = ImageDraw.Draw(im)
rng = np.random.default_rng(4)
for k in range(220):
    x, y = rng.random() * W, rng.random() * H
    c = [(255, 255, 255, 220), (255, 240, 120, 200), (255, 200, 230, 200)][k % 3]
    d.ellipse([x - 2.2, y - 2.2, x + 2.2, y + 2.2], fill=c)
save(im.convert('RGB'), G, 'ground_meadow.png')
# beach: sand with ripple dunes and shells
g1 = big_noise(10, 41, 3); g2 = big_noise(0.7, 42)
rip = 0.5 + 0.5 * np.sin((yy + g1 * 140) / 11.0)
base = hexa('E8B873')[None, None, :] * (0.88 + 0.16 * g1[..., None]) * (0.96 + 0.07 * rip[..., None]) * (0.95 + 0.1 * g2[..., None])
im = Image.fromarray(np.clip(vig(base, 0.2), 0, 255).astype(np.uint8)).convert('RGBA')
d = ImageDraw.Draw(im)
rng = np.random.default_rng(5)
for k in range(46):
    x, y = rng.random() * W, rng.random() * H
    s = 5 + rng.random() * 6
    d.ellipse([x - s, y - s * 0.7, x + s, y + s * 0.7], fill=(255, 238, 220, 235))
    d.ellipse([x - s * 0.6, y - s * 0.4, x + s * 0.6, y + s * 0.3], fill=(244, 196, 176, 255))
for k in range(5):  # starfish
    x, y = rng.random() * W, rng.random() * H
    pts = [(x + math.cos(-math.pi / 2 + math.pi * i / 5) * (16 if i % 2 == 0 else 6), y + math.sin(-math.pi / 2 + math.pi * i / 5) * (16 if i % 2 == 0 else 6)) for i in range(10)]
    d.polygon(pts, fill=(240, 120, 90, 255))
save(im.convert('RGB'), G, 'ground_beach.png')
# snow: soft drifts, ski tracks, sparkle
g1 = big_noise(14, 51, 3); g2 = big_noise(0.6, 52)
base = hexa('FAFDFF')[None, None, :] * (0.95 + 0.07 * g1[..., None])
base[..., 2] = np.minimum(255, base[..., 2] * (1.0 + 0.04 * (1 - g1)))
spark = (g2 > 0.93).astype(float)
base = base + spark[..., None] * 25
im = Image.fromarray(np.clip(vig(base, 0.16), 0, 255).astype(np.uint8)).convert('RGBA')
d = ImageDraw.Draw(im)
for x0 in (60, 78, 460, 478):
    pts = [(x0 + math.sin(y / 90.0 + x0) * 10, y) for y in range(0, H, 12)]
    d.line(pts, fill=(205, 222, 240, 255), width=4)
rng = np.random.default_rng(6)
for k in range(26):
    x, y = rng.random() * W, rng.random() * H
    d.ellipse([x - 3, y - 3, x + 3, y + 3], fill=(215, 232, 248, 255))
save(im.convert('RGB'), G, 'ground_snow.png')
# winning zones 460x90 (draw 2x => 920x180): painted finish area with checker edge
for team, col in (('red', (240, 82, 77)), ('blue', (58, 130, 240))):
    w, h = 460, 90
    z = Image.new('RGBA', (w, h))
    m = rr_mask((w, h), (2, 2, w - 2, h - 2), 30)
    body = Image.new('RGBA', (w, h), col + (120,)); body.putalpha(m.point(lambda p: int(p * 0.47)))
    z = Image.alpha_composite(z, body)
    ck = Image.new('RGBA', (w, h))
    cd = ImageDraw.Draw(ck)
    for i in range(0, w, 16):
        for j in range(2):
            if (i // 16 + j) % 2 == 0:
                cd.rectangle([i, 8 + j * 8, i + 15, 15 + j * 8], fill=(255, 255, 255, 200))
    ck.putalpha(ImageChops.multiply(ck.split()[3], m))
    z = Image.alpha_composite(z, ck)
    ring = ImageChops.subtract(m, rr_mask((w, h), (6, 6, w - 6, h - 6), 26))
    rg = Image.new('RGBA', (w, h), col + (255,)); rg.putalpha(ring.point(lambda p: int(p * 0.9)))
    z = Image.alpha_composite(z, rg)
    save(z, G, f'zone_{team}.png')
# dust puff strip (6 x 128) and effort burst (6 x 160)
strip = Image.new('RGBA', (128 * 6, 128))
rng = np.random.default_rng(7)
for f in range(6):
    t = f / 5.0
    fr = Image.new('RGBA', (128, 128))
    d = ImageDraw.Draw(fr)
    for k in range(9):
        a_ = 2 * math.pi * k / 9 + 0.3
        r0 = 12 + 42 * t
        cx, cy = 64 + math.cos(a_) * r0, 64 + math.sin(a_) * r0 * 0.8
        s = 10 + 16 * t
        d.ellipse([cx - s, cy - s, cx + s, cy + s], fill=(236, 226, 206, int(200 * (1 - t) ** 1.3)))
    fr = fr.filter(ImageFilter.GaussianBlur(5))
    strip.paste(fr, (128 * f, 0))
save(strip, G, 'dust_strip.png')
strip = Image.new('RGBA', (160 * 6, 160))
for f in range(6):
    t = f / 5.0
    fr = Image.new('RGBA', (160, 160))
    d = ImageDraw.Draw(fr)
    for k in range(8):  # effort speed lines
        a_ = 2 * math.pi * k / 8 + 0.2
        r0 = 30 + 36 * t; r1 = r0 + 30 * (1 - t) + 8
        d.line([80 + math.cos(a_) * r0, 80 + math.sin(a_) * r0, 80 + math.cos(a_) * r1, 80 + math.sin(a_) * r1], fill=(255, 255, 255, int(255 * (1 - t))), width=int(7 * (1 - t) + 2))
    for k in range(4):  # sweat drops
        a_ = -math.pi / 2 + (k - 1.5) * 0.7
        rr = 20 + 50 * t
        cx, cy = 80 + math.cos(a_) * rr, 80 + math.sin(a_) * rr + 14 * t * t * 3
        s = 6 * (1 - 0.5 * t)
        d.ellipse([cx - s * 0.7, cy - s, cx + s * 0.7, cy + s], fill=(150, 215, 255, int(255 * (1 - t))))
    fr = Image.alpha_composite(fr.filter(ImageFilter.GaussianBlur(1.2)), fr)
    strip.paste(fr, (160 * f, 0))
save(strip, G, 'effort_strip.png')
