"""Post-processing + procedural layers for Penalty Shootout 2 (plain Python, Pillow + NumPy):
  ~/.venvs/multiarena/bin/python penalty2_post.py [keepers balls goal misc pitch backdrops]
Reads Blender scratch renders, writes deliverables to multiarena-godot/assets/sprites/penalty2/."""
import os, sys, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(os.path.join(HERE, '..', '..', 'multiarena-godot', 'assets', 'sprites', 'penalty2'))
TMP = '/private/tmp/claude-501/s/955192614905/scratchpad/pen2'
FONT = os.path.abspath(os.path.join(HERE, '..', '..', 'multiarena-godot', 'assets', 'fonts', 'BarlowCondensed-ExtraBold.ttf'))
KITS = ['classic', 'street', 'pro', 'neon', 'arctic', 'golden']
POSES = ['ready', 'step', 'crouch', 'stretch', 'stretch_low', 'celebrate', 'conceded', 'hold']
BALLS = ['classic', 'crimson', 'ocean', 'golden', 'neon', 'street', 'galaxy', 'frost']
STADS = ['classic', 'night', 'street', 'desert', 'snow']
def down(im, size):
    return im.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')
def save(im, name):
    im.save(os.path.join(OUT, name), optimize=True); print('wrote', name, im.size)

# ---- camera of the game (PenPhysics) ----
CAMY, CAMZ, FOCAL, CX, CY = 2.6, -3.5, 640.0, 180.0, 106.0
def proj(x, y, z):
    s = FOCAL / max(0.05, z - CAMZ); return CX + x * s, CY - (y - CAMY) * s, s

def keepers():
    for k in KITS:
        strip = Image.new('RGBA', (128 * len(POSES), 148))
        for i, p in enumerate(POSES):
            strip.paste(down(Image.open(f'{TMP}/keeper_{k}_{p}.png'), (128, 148)), (128 * i, 0))
        save(strip, f'keeper_{k}.png')

def balls():
    for b in BALLS:
        strip = Image.new('RGBA', (48 * 20, 48))
        for i in range(20):
            strip.paste(down(Image.open(f'{TMP}/ball_{b}_{i:02d}.png'), (48, 48)), (48 * i, 0))
        save(strip, f'ball_{b}.png')

def goal():
    for w in ('frame', 'back', 'side'):
        im = down(Image.open(f'{TMP}/goal_{w}.png'), (720, 300))
        if w != 'frame':
            a = np.array(im).astype(float)    # keep net crisp but not harsh: soften alpha a little
            a[..., 3] *= 0.9; im = Image.fromarray(a.astype(np.uint8))
        save(im, f'goal_{w}.png')

def misc():
    # soft shadow blob 64x32: black, radial alpha
    yy, xx = np.mgrid[0:32, 0:64]; r = np.sqrt(((xx - 31.5) / 32) ** 2 + ((yy - 15.5) / 16) ** 2)
    a = np.clip(1 - r, 0, 1) ** 1.6
    sh = np.zeros((32, 64, 4), np.uint8); sh[..., 3] = (a * 255).astype(np.uint8)
    save(Image.fromarray(sh), 'shadow_soft.png')
    # net impact ripple: 8 frames 128x128, white thin deformed grid + bright ring, decays
    S = 4; N = 8; strip = Image.new('RGBA', (128 * N, 128))
    for f in range(N):
        t = f / (N - 1)
        im = Image.new('RGBA', (128 * S, 128 * S)); d = ImageDraw.Draw(im)
        amp = (1 - t) ** 1.4; ring = 6 + t * 50
        def warp(x, y):
            dx, dy = x - 64, y - 64; r = math.hypot(dx, dy) + 1e-6
            w = amp * 10 * math.exp(-((r - ring) / 16) ** 2) * math.sin((r - ring) / 5)
            c = 0.8 * amp * 14 * math.exp(-(r / 38) ** 2)
            return x + dx / r * (w - c * 0.2), y + dy / r * (w - c * 0.2)
        step = 9
        for g in range(-8, 137, step):
            pts = [warp(g, y) for y in range(-8, 137, 3)]; d.line([(p[0] * S, p[1] * S) for p in pts], fill=(255, 255, 255, 150), width=int(S * 1.1))
            pts = [warp(x, g) for x in range(-8, 137, 3)]; d.line([(p[0] * S, p[1] * S) for p in pts], fill=(255, 255, 255, 150), width=int(S * 1.1))
        yy2, xx2 = np.mgrid[0:128 * S, 0:128 * S]; r2 = np.hypot(xx2 / S - 64, yy2 / S - 64)
        fade = np.clip(1 - r2 / 62, 0, 1) ** 0.8
        glow = np.exp(-((r2 - ring) / 5.0) ** 2) * amp * 0.9
        arr = np.array(im).astype(float); arr[..., 3] = np.clip((arr[..., 3] * fade + glow * 160) * (1 - t) ** 0.7, 0, 255); arr[..., :3] = 255
        strip.paste(down(Image.fromarray(arr.astype(np.uint8)), (128, 128)), (128 * f, 0))
    save(strip, 'net_ripple.png')

# ---- value noise in world space ----
def vnoise(x, y, seed, cell):
    rng = np.random.default_rng(seed); G = rng.random((256, 256))
    gx = x / cell; gy = y / cell; x0 = np.floor(gx).astype(int); y0 = np.floor(gy).astype(int)
    fx = gx - x0; fy = gy - y0; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy)
    def g(i, j): return G[j % 256, i % 256]
    return (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy

PY0, PY1, PK = 186, 640, 1.5      # pitch sprite rows (logical), scale
def pitch():
    Wp, Hp = int(360 * PK), int((PY1 - PY0) * PK)
    px = (np.arange(Wp) + 0.5) / PK; py = PY0 + (np.arange(Hp) + 0.5) / PK
    X, Y = np.meshgrid(px, py)
    s = np.maximum((Y - CY) / CAMY, 1.0)         # px per metre at that row
    zc = FOCAL / s + CAMZ                        # world z
    wx = (X - CX) / s
    n1 = vnoise(wx, zc, 1, 0.045); n2 = vnoise(wx, zc, 2, 0.22); n3 = vnoise(wx, zc, 3, 1.6)
    blade = vnoise(wx * 3.0, zc * 0.35, 5, 0.05)             # streaky along z (mower direction)
    v = (n1 - 0.5) * 0.9 + (n2 - 0.5) * 0.6 + (blade - 0.5) * 0.5
    hz = np.clip((s - 9) / 60.0, 0, 1)                       # fade grain with distance (pixel noise would shimmer)
    v *= (0.25 + 0.75 * hz)
    # wear near spot and goal mouth
    spot = np.exp(-(((wx) / 1.4) ** 2 + ((zc - 0.0) / 1.1) ** 2)); mouth = np.exp(-(((wx) / 4.5) ** 2 + ((zc - 10.0) / 1.3) ** 2))
    wear = np.clip(spot * 0.9 + mouth * 0.7, 0, 1) * (n3 * 0.5 + 0.5)
    dark = np.clip(-v, 0, 1) * 0.55 + wear * 0.12 + np.clip((np.abs(X - CX) / 180) ** 3, 0, 1) * 0.16   # edge vignette
    light = np.clip(v, 0, 1) * 0.5 + np.clip(1 - (Y - 186) / 70, 0, 1) * 0.14                          # haze near horizon
    rgba = np.zeros((Hp, Wp, 4), float)
    rgba[..., :3] = 255 * (light > dark)[..., None]
    rgba[..., 3] = np.maximum(dark, light) * 255 * 0.5
    save(Image.fromarray(np.clip(rgba, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.0)).resize((360, int(Hp / PK)), Image.LANCZOS), 'pitch_detail.png')   # 1x logical
    # painted lines (white, tinted by stadium line colour). Same geometry as the game's _draw_pitch.
    K = 3; im = Image.new('L', (Wp * K // 1, Hp * K // 1) if False else (int(Wp * 2), int(Hp * 2)), 0); d = ImageDraw.Draw(im); L = 2 * PK
    def P(x, z): a, b, c = proj(x, 0, z); return ((a) * L, (b - PY0) * L)
    def seg(p0, p1, w): d.line([P(*p0), P(*p1)], fill=255, width=max(1, int(round(w))))
    def wid(z, m): return m * FOCAL / (z - CAMZ) * L
    seg((-60, 11), (60, 11), wid(11, 0.13))
    seg((-9.16, 5.5), (9.16, 5.5), wid(5.5, 0.12)); seg((-9.16, 5.5), (-9.16, 11), wid(7, 0.12)); seg((9.16, 5.5), (9.16, 11), wid(7, 0.12))
    a, b, s0 = proj(0, 0, 0); rx = 0.13 * s0 * L; ry = rx * 0.55; d.ellipse([a * L - rx, (b - PY0) * L - ry, a * L + rx, (b - PY0) * L + ry], fill=255)
    arr = np.array(im.filter(ImageFilter.GaussianBlur(0.6))).astype(float) / 255
    ch = vnoise(np.arange(arr.shape[1])[None, :] / 2.0 + np.zeros_like(arr), np.arange(arr.shape[0])[:, None] / 2.0 + np.zeros_like(arr), 9, 5.0)
    arr *= 0.95 - 0.12 * ch                                    # chalk irregularity
    out = np.zeros(arr.shape + (4,), np.uint8); out[..., :3] = 255; out[..., 3] = (arr * 255).astype(np.uint8)
    save(Image.fromarray(out).resize((Wp, Hp), Image.LANCZOS), 'pitch_lines.png')

# ---- stadium backdrops: 540x285 = 1.5x the logical 360x190 band at the top of the screen ----
BW, BH, BS = 540, 285, 3
def hexc(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
def lerpc(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))
def vgrad(w, h, c0, c1, y0=0, y1=None):
    y1 = h if y1 is None else y1; t = np.clip((np.arange(h) - y0) / max(1, (y1 - y0)), 0, 1)[:, None, None]
    c0 = np.array(c0, float); c1 = np.array(c1, float); a = c0 * (1 - t) + c1 * t
    return Image.fromarray(np.repeat(a, w, 1).astype(np.uint8)).convert('RGBA')
def glow(im, cx, cy, rad, col, strength):
    w, h = im.size; yy, xx = np.mgrid[0:h, 0:w]; g = np.exp(-((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * (rad / 2.2) ** 2)) * strength / 255.0
    arr = np.array(im).astype(float); 
    for i in range(3): arr[..., i] = np.clip(arr[..., i] + g * col[i], 0, 255)
    return Image.fromarray(arr.astype(np.uint8))
STAD = {
 'classic': dict(sky=('#6EC6FF', '#CFEFFF'), stand='#7B8499', light='#A4ACBF', crowd=['#E63946', '#F5F5F5', '#2D7FD3', '#FFD84A'], seat='#2D5FA8', roof='#4A5266'),
 'night': dict(sky=('#070B1E', '#1B2552'), stand='#262C4A', light='#3A4270', crowd=['#FFD84A', '#F5F5F5', '#FF6B6B', '#6EC6FF'], seat='#1C2442', roof='#12162B'),
 'street': dict(sky=('#7F8FA6', '#C9CFD8'), stand='#8A6B58', light='#B58E78', crowd=['#FF8A3D', '#2B2D42', '#39FF88'], seat='#5C4638', roof='#3A3340'),
 'desert': dict(sky=('#FF9F5A', '#FFE1A8'), stand='#B5703A', light='#D99A5C', crowd=['#7A1020', '#F5F5F5', '#2B2D42'], seat='#8F5428', roof='#6E4020'),
 'snow': dict(sky=('#9FB7D1', '#E9F2FA'), stand='#7C8DA5', light='#B5C4D6', crowd=['#E63946', '#1E6FD9', '#2B2D42'], seat='#4C5F7C', roof='#E8F0F8'),
}
ADS = ['KORVA', 'BRIXEL', 'LUMEO', 'FIZZO', 'STRATA', 'PELORA', 'NIMBA', 'TRUVO']
SKIN = ['#F2C29B', '#C68A5E', '#E8B48A', '#A86B45', '#F7D6BD', '#8A5A3B']

def backdrop(sid):
    random.seed(hash(sid) % 9999); st = STAD[sid]; S = BS; W, H = BW * S, BH * S; k = 1.5 * S     # px per logical px
    night = sid == 'night'
    im = vgrad(W, H, hexc(st['sky'][0]), hexc(st['sky'][1]), 0, int(120 * k))
    d = ImageDraw.Draw(im)
    if night:
        for _ in range(110): x = random.random() * W; y = random.random() * 50 * k; r = random.choice([1, 1, 2]) * S * 0.5; d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, random.randint(120, 230)))
    if sid in ('classic', 'snow', 'street'):
        for _ in range(7):
            cx = random.random() * W; cy = (8 + random.random() * 34) * k; 
            for j in range(6): d.ellipse([cx + j * 14 * S - 20 * S, cy - 5 * S - (j % 2) * 3 * S, cx + j * 14 * S + 26 * S, cy + 9 * S], fill=(255, 255, 255, 46))
    if sid == 'desert':
        im = glow(im, W * 0.72, 40 * k, 70 * k, (255, 230, 160), 190); d = ImageDraw.Draw(im)
        d.ellipse([W * 0.72 - 13 * k, 40 * k - 13 * k, W * 0.72 + 13 * k, 40 * k + 13 * k], fill=(255, 244, 200, 255))
        for layer, (base, col) in enumerate(((44, (214, 150, 92)), (52, (196, 128, 70)))):
            pts = [(0, H)]
            for i in range(0, 41):
                x = W * i / 40; pts.append((x, (base + math.sin(i * 0.55 + layer * 2) * 9 + math.sin(i * 1.3) * 3) * k))
            pts.append((W, H)); d.polygon(pts, fill=col + (255,))
    if sid == 'snow':
        for base, col, hh in ((58, (170, 190, 214), 34), (62, (200, 214, 232), 20)):
            pts = [(0, H)]
            for i in range(0, 31):
                x = W * i / 30; pts.append((x, (base - hh * abs(math.sin(i * 0.9 + base)) * (0.4 + 0.6 * ((i * 7) % 5) / 5)) * k))
            pts.append((W, H)); d.polygon(pts, fill=col + (255,))
        for i in range(10):
            x = (20 + i * 38) * k; y = 58 * k
            d.polygon([(x, y - 30 * k), (x - 9 * k, y), (x + 9 * k, y)], fill=(34, 70, 60, 255)); d.polygon([(x, y - 30 * k), (x - 4 * k, y - 16 * k), (x + 4 * k, y - 16 * k)], fill=(240, 246, 252, 255))
    if sid == 'street':
        for i in range(0, 12):   # skyline of block buildings
            x0 = i * 32 * k; hh = (30 + random.random() * 38) * k
            d.rectangle([x0, 100 * k - hh, x0 + 30 * k, H], fill=lerpc((86, 94, 112), (60, 66, 82), random.random()) + (255,))
            for wy in range(int(100 * k - hh + 6 * S), int(100 * k), int(8 * k)):
                for wx in range(int(x0 + 5 * S), int(x0 + 28 * k), int(8 * k)):
                    if random.random() > 0.5: d.rectangle([wx, wy, wx + 4 * S, wy + 5 * S], fill=(255, 220, 140, 150))
    # --- stand body ---
    top, bot = 62 * k, 174 * k
    stand = hexc(st['stand']); light = hexc(st['light'])
    body = vgrad(W, H, lerpc(stand, (0, 0, 0), 0.22), lerpc(stand, light, 0.25), int(top), int(bot))
    mask = Image.new('L', (W, H), 0); ImageDraw.Draw(mask).rectangle([0, top, W, H], fill=255); im.paste(body, (0, 0), mask); d = ImageDraw.Draw(im)
    # tiers with rails
    tiers = [(70, 106), (108, 142), (144, 172)]
    for ti, (ty0, ty1) in enumerate(tiers):
        y0 = ty0 * k; y1 = ty1 * k
        d.rectangle([0, y0, W, y1], fill=lerpc(hexc(st['seat']), (0, 0, 0), 0.25 - ti * 0.05) + (255,))
        # seat rows
        rows = int((ty1 - ty0) / 5.2)
        for r in range(rows):
            yy = y0 + (r + 0.5) * (y1 - y0) / rows
            d.line([(0, yy + 2.2 * S), (W, yy + 2.2 * S)], fill=lerpc(hexc(st['seat']), (0, 0, 0), 0.5) + (180,), width=S)
            sp = (5.6 + ti * 0.5) * k / 1.5 * 1.0
            off = (r % 2) * sp * 0.5
            x = off - sp
            while x < W:
                if random.random() < 0.9:
                    c = hexc(random.choice(st['crowd'])); c = lerpc(c, (0, 0, 0), 0.08 + 0.1 * (1 - r / rows) * 0.6 + (0.25 if night else 0.0))
                    bw = sp * 0.42; hh = sp * 0.30
                    d.rounded_rectangle([x - bw, yy - hh * 0.2, x + bw, yy + sp * 0.5], radius=bw * 0.6, fill=c + (255,))
                    hc = lerpc(hexc(random.choice(SKIN)), (0, 0, 0), 0.0 + (0.3 if night else 0.05))
                    d.ellipse([x - hh * 0.62, yy - hh * 1.55, x + hh * 0.62, yy - hh * 0.2], fill=hc + (255,))
                    if random.random() < 0.5:
                        hr = lerpc(hexc(random.choice(['#2A1A10', '#111111', '#5A3A20', '#C9A25A', '#6B4A2B'])), (0, 0, 0), 0.1)
                        d.pieslice([x - hh * 0.66, yy - hh * 1.65, x + hh * 0.66, yy - hh * 0.35], 180, 360, fill=hr + (255,))
                    if random.random() < 0.05:   # raised arm
                        d.line([(x + bw * 0.7, yy), (x + bw * 1.3, yy - sp * 0.8)], fill=hc + (255,), width=int(S * 1.2))
                x += sp + random.uniform(-0.4, 0.4) * S
        # concrete walkway under tier
        d.rectangle([0, y1, W, y1 + 3.2 * k], fill=lerpc(light, (0, 0, 0), 0.25 + ti * 0.04) + (255,))
        d.rectangle([0, y1 + 3.2 * k - S, W, y1 + 3.2 * k], fill=lerpc(light, (255, 255, 255), 0.3) + (255,))
        for rx in range(0, W, int(13 * k)):          # railing posts
            d.line([(rx, y1 - 6 * S), (rx, y1)], fill=(210, 214, 224, 160), width=S)
        d.line([(0, y1 - 6 * S), (W, y1 - 6 * S)], fill=(210, 214, 224, 150), width=S)
    # shade stairs/aisles
    for ax in range(int(30 * k), W, int(86 * k)):
        d.rectangle([ax, 70 * k, ax + 5 * S, 172 * k], fill=lerpc(light, (0, 0, 0), 0.3) + (230,))
    # roof / canopy band
    roof = hexc(st['roof'])
    d.rectangle([0, 56 * k, W, 70 * k], fill=roof + (255,)); d.rectangle([0, 56 * k, W, 58.5 * k], fill=lerpc(roof, (255, 255, 255), 0.25) + (255,))
    for tx in range(0, W, int(18 * k)):
        d.line([(tx, 58 * k), (tx + 9 * k, 69 * k)], fill=lerpc(roof, (255, 255, 255), 0.15) + (255,), width=S); d.line([(tx + 18 * k, 58 * k), (tx + 9 * k, 69 * k)], fill=lerpc(roof, (255, 255, 255), 0.15) + (255,), width=S)
    d.rectangle([0, 70 * k, W, 73.5 * k], fill=(0, 0, 0, 90))             # roof shadow on crowd
    if sid == 'snow': d.rectangle([0, 53 * k, W, 58 * k], fill=(246, 250, 255, 255)); d.rectangle([0, 58 * k, W, 60 * k], fill=(200, 214, 232, 255))
    if sid == 'desert':
        for ax in range(int(12 * k), W, int(36 * k)):     # sandstone arches on the top wall
            d.pieslice([ax, 56 * k, ax + 22 * k, 70 * k], 180, 360, fill=lerpc(stand, (0, 0, 0), 0.4) + (255,))
    if sid == 'street':
        gcols = [(255, 138, 61), (57, 255, 136), (255, 61, 161), (110, 198, 255)]
        gf = ImageFont.truetype(FONT, int(30 * k))
        for gi, tg in enumerate(['RUSH', 'ZONE', 'GOAL', 'STREET', 'PLAY', 'KING']):
            gx = (8 + gi * 60) * k; gy = (76 + (gi % 3) * 30) * k; c = gcols[gi % 4]
            tw = int(d.textlength(tg, font=gf)) + 20; tl = Image.new('RGBA', (tw, int(40 * k)), (0, 0, 0, 0)); td = ImageDraw.Draw(tl)
            td.text((10, 2), tg, font=gf, fill=c + (235,), stroke_width=int(1.6 * S), stroke_fill=(20, 20, 30, 220))
            tl = tl.rotate(random.uniform(-9, 9), expand=True, resample=Image.BICUBIC); im.alpha_composite(tl, (int(gx), int(gy)) if gx + tl.size[0] < W else (int(W - tl.size[0]), int(gy))); d = ImageDraw.Draw(im)
        for fy in range(int(70 * k), int(176 * k), int(5 * S)):     # chain-link fence
            d.line([(0, fy), (W, fy)], fill=(40, 44, 52, 70), width=1)
        for fx in range(0, W, int(5 * S)): d.line([(fx, 70 * k), (fx, 176 * k)], fill=(40, 44, 52, 60), width=1)
    # floodlights (night: bright towers; others: small roof lamps)
    if night:
        for tx in (26, 114, 246, 334):
            px = tx * k; d.rectangle([px - 2.4 * S, 14 * k, px + 2.4 * S, 60 * k], fill=(10, 13, 28, 255))
            im = glow(im, px, 20 * k, 62 * k, (255, 244, 200), 150); d = ImageDraw.Draw(im)
            for rr in range(3):
                for mm in range(2):
                    lx = px - 7 * k + mm * 14 * k; ly = (22 + rr * 8) * k
                    d.ellipse([lx - 3.2 * S, ly - 3.2 * S, lx + 3.2 * S, ly + 3.2 * S], fill=(255, 250, 225, 255))
        im = glow(im, W / 2, 100 * k, 200 * k, (90, 110, 200), 36); d = ImageDraw.Draw(im)
    # ad boards, y 174..187
    ay0, ay1 = 174 * k, 187 * k
    d.rectangle([0, ay0 - 1.5 * S, W, ay1 + 1.5 * S], fill=(10, 12, 18, 255))
    fnt = ImageFont.truetype(FONT, int((ay1 - ay0) * 0.78))
    pal = [('#E63946', '#FFFFFF'), ('#FFD84A', '#14161C'), ('#2D7FD3', '#FFFFFF'), ('#39B86A', '#FFFFFF'), ('#F5F5F5', '#C0262F'), ('#2B2D42', '#FFD84A')]
    x = 3 * S; i = random.randrange(8)
    while x < W:
        bw = 40 * k; bg, fg = pal[i % len(pal)]
        bgc = hexc(bg); 
        if night: bgc = lerpc(bgc, (255, 255, 255), 0.05)
        d.rectangle([x, ay0, x + bw - 2 * S, ay1], fill=bgc + (255,))
        d.rectangle([x, ay0, x + bw - 2 * S, ay0 + 2 * S], fill=lerpc(bgc, (255, 255, 255), 0.35) + (255,))
        t = ADS[i % len(ADS)]; tw = d.textlength(t, font=fnt)
        d.text((x + (bw - 2 * S - tw) / 2, ay0 + (ay1 - ay0) * 0.06), t, font=fnt, fill=hexc(fg) + (255,))
        x += bw; i += 1
    if night: im = glow(im, W / 2, (ay0 + ay1) / 2, 260 * k, (255, 255, 255), 14)
    # atmosphere: top light-fall-off and soft vignette
    arr = np.array(im).astype(float)
    yy, xx = np.mgrid[0:H, 0:W]
    vig = 1 - 0.22 * np.clip(((xx - W / 2) / (W / 2)) ** 2, 0, 1)
    arr[..., :3] *= vig[..., None] * (1 - (0.12 if not night else 0.0) * np.clip((yy - 150 * k) / (30 * k), 0, 1))[..., None] ** 0
    if sid == 'desert' or sid == 'classic':   # warm haze toward the pitch
        hz = np.clip((yy - 140 * k) / (40 * k), 0, 1)[..., None] * 0.10; arr[..., :3] = arr[..., :3] * (1 - hz) + np.array([255, 240, 210]) * hz
    out = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).convert('RGB')
    out = out.filter(ImageFilter.GaussianBlur(0.8 * S * 0.5)).resize((BW, BH), Image.LANCZOS)
    save(out, f'backdrop_{sid}.png')

def main():
    todo = sys.argv[1:] or ['keepers', 'balls', 'goal', 'misc', 'pitch', 'backdrops']
    for t in todo:
        if t == 'backdrops':
            for s in STADS: backdrop(s)
        elif t.startswith('backdrop_'): backdrop(t.split('_')[1])
        else: globals()[t]()
main()
