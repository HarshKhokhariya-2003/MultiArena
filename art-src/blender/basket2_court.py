"""Basketball Shoot 2 court backdrops + floors (plain Python: Pillow + NumPy, procedural, supersampled 2x).
  ~/.venvs/multiarena/bin/python basket2_court.py [arena street rooftop neon beach]
backdrop_<id>.png 540x900 opaque: scenery above the wall/floor contact line. BASELINE (wall meets floor) is at y=870 px (1.5 px per logical px);
  place so that baseline lands on the game's floor edge: top_left_y = base_y - 870/1.5. The bottom 30 px sit under the floor.
floor_<id>.png 540x480 opaque floor material (non-directional grain, soft light) for logical y >= base_y (draw top edge at base_y)."""
import os, sys, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(os.path.join(HERE, '..', '..', 'multiarena-godot', 'assets', 'sprites', 'basket2'))
W, H, BY, SS = 540, 900, 870, 2
def hexc(h): h = h.lstrip('#'); return np.array([int(h[i:i+2], 16) for i in (0, 2, 4)], np.float32)
def noise(w, h, cell, rng, oct=3):
    out = np.zeros((h, w), np.float32); amp = 1.0; tot = 0
    for o in range(oct):
        c = max(2, int(cell / (2 ** o)))
        g = rng.rand(h // c + 3, w // c + 3).astype(np.float32)
        out += amp * np.array(Image.fromarray(g).resize((w + 2 * c, h + 2 * c), Image.BICUBIC))[:h, :w]; tot += amp; amp *= 0.5
    return out / tot
def vgrad(w, h, stops):
    ys = np.linspace(0, 1, h)[:, None]; out = np.zeros((h, w, 3), np.float32)
    ps = [s[0] for s in stops]
    for c in range(3): out[..., c] = np.interp(ys, ps, [s[1][c] for s in stops])
    return out
def canvas_from(arr): return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).convert('RGBA')
def glow_at(im, x, y, r, col, strength=1.0):
    """additive soft glow (x,y,r in canvas px)"""
    a = np.array(im).astype(np.float32); R = int(r * 1.0)
    x0, x1, y0, y1 = max(0, int(x - R)), min(im.width, int(x + R)), max(0, int(y - R)), min(im.height, int(y + R))
    if x1 <= x0 or y1 <= y0: return
    yy, xx = np.mgrid[y0:y1, x0:x1]; d = np.sqrt((xx - x) ** 2 + (yy - y) ** 2) / r
    g = np.clip(1 - d, 0, 1) ** 2 * strength
    for c in range(3): a[y0:y1, x0:x1, c] += g * col[c]
    im.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)))
def finish(im, name, vignette=0.0):
    im = im.resize((W, H), Image.LANCZOS).convert('RGB')
    if vignette:
        a = np.array(im).astype(np.float32); yy, xx = np.mgrid[0:H, 0:W]
        d = np.sqrt(((xx - W / 2) / (W * 0.75)) ** 2 + ((yy - H * 0.55) / (H * 0.7)) ** 2)
        a *= (1 - vignette * np.clip(d, 0, 1) ** 2)[..., None]; im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    im.save(os.path.join(OUT, name), optimize=True); print('wrote', name, im.size)
def person(d, x, y, s, shirt, skin, rng):
    d.ellipse([x - 5 * s, y - 2 * s, x + 5 * s, y + 9 * s], fill=tuple(int(v) for v in shirt) + (255,))
    d.ellipse([x - 3 * s, y - 8 * s, x + 3 * s, y - 1.5 * s], fill=tuple(int(v) for v in skin) + (255,))
SKINS = [(236, 190, 150), (200, 146, 104), (150, 100, 70), (110, 72, 50), (245, 210, 180)]

def arena():
    rng = np.random.RandomState(3); s = SS
    bg = vgrad(W * s, H * s, [(0, hexc('#0B0F26')), (0.35, hexc('#1B2142')), (0.78, hexc('#2C3566')), (1, hexc('#2C3566'))])
    im = canvas_from(bg); d = ImageDraw.Draw(im)
    # roof trusses
    for k in range(7):
        y = (40 + k * 36) * s; d.line([0, y, W * s, y + 10 * s], fill=(32, 40, 78, 255), width=3 * s)
    for k in range(-2, 14):
        d.line([k * 48 * s, 30 * s, (k * 48 + 70) * s, 250 * s], fill=(26, 33, 66, 255), width=2 * s)
    # spotlight rigs with cones
    cones = Image.new('RGBA', im.size, (0, 0, 0, 0)); cd = ImageDraw.Draw(cones)
    for x in (70, 170, 270, 370, 470):
        cd.polygon([(x * s, 250 * s), ((x - 55) * s, 640 * s), ((x + 55) * s, 640 * s)], fill=(255, 240, 210, 26))
    cones = cones.filter(ImageFilter.GaussianBlur(10 * s)); im = Image.alpha_composite(im, cones); d = ImageDraw.Draw(im)
    for x in (70, 170, 270, 370, 470):
        d.rounded_rectangle([(x - 18) * s, 240 * s, (x + 18) * s, 258 * s], 4 * s, fill=(46, 54, 92, 255))
        glow_at(im, x * s, 256 * s, 42 * s, (255, 236, 190), 1.0)
    # scoreboard cube
    sx0, sx1, sy0, sy1 = 190, 350, 300, 370
    d.polygon([(sx0 * s, sy0 * s), (sx1 * s, sy0 * s), ((sx1 - 10) * s, (sy1 + 8) * s), ((sx0 + 10) * s, (sy1 + 8) * s)], fill=(18, 22, 44, 255), outline=(60, 70, 120, 255))
    for cx in (230, 310):
        d.line([cx * s, 258 * s, cx * s, sy0 * s], fill=(70, 80, 120, 255), width=2 * s)
    for i in range(3):
        for j in range(4):
            x = (222 + j * 20 + (i == 1) * 0) * s; y = (318 + i * 16) * s
            d.rounded_rectangle([x, y, x + 12 * s, y + 10 * s], 2 * s, fill=(255, 150 + 30 * (j % 2), 40, 255))
    glow_at(im, 270 * s, 335 * s, 120 * s, (255, 120, 40), 0.5)
    # banners
    for x, c in ((60, (232, 80, 28)), (120, (240, 244, 255)), (420, (240, 244, 255)), (480, (232, 80, 28))):
        d.polygon([((x - 16) * s, 120 * s), ((x + 16) * s, 120 * s), ((x + 16) * s, 240 * s), (x * s, 224 * s), ((x - 16) * s, 240 * s)], fill=c + (255,), outline=(0, 0, 0, 80))
        d.line([(x - 8) * s, 140 * s, (x + 8) * s, 140 * s], fill=(20, 20, 40, 255), width=3 * s)
    # stands: tiers (far = small) with crowd
    crowd = [hexc(c) for c in ('#FF6B6B', '#FFD84A', '#6EC6FF', '#FFFFFF')] + [hexc('#2C3566'), hexc('#1B2142'), hexc('#E8501C')]
    tiers = [(405, 0.55, 22), (470, 0.65, 24), (540, 0.78, 26), (620, 0.9, 28), (705, 1.02, 30), (790, 1.14, 32)]
    for ti, (ty, sc, n) in enumerate(tiers):
        d.rectangle([0, (ty - 28 * sc) * s, W * s, (ty + 30 * sc) * s], fill=(14 + ti * 3, 18 + ti * 3, 40 + ti * 4, 255))
        d.rectangle([0, (ty + 26 * sc) * s, W * s, (ty + 32 * sc) * s], fill=(52 + ti * 6, 60 + ti * 6, 104 + ti * 6, 255))
        xs = np.linspace(-10, W + 10, n * 2)
        for i, x in enumerate(xs):
            if rng.rand() < 0.12: continue
            col = crowd[rng.randint(len(crowd))] * (0.55 + 0.1 * ti)
            person(d, (x + rng.randn() * 2) * s, (ty + rng.randn() * 3) * s, sc * s, col, np.array(SKINS[rng.randint(5)]) * (0.55 + 0.08 * ti), rng)
    # camera flashes
    for _ in range(14):
        x, y = rng.randint(10, W - 10), rng.randint(420, 760); glow_at(im, x * s, y * s, 16 * s, (255, 255, 255), 1.0)
        d = ImageDraw.Draw(im); d.ellipse([x * s - 2, y * s - 2, x * s + 2, y * s + 2], fill=(255, 255, 255, 255))
    # courtside LED ad band (abstract colour blocks, no text) + trim + padded wall
    d = ImageDraw.Draw(im)
    d.rectangle([0, 820 * s, W * s, (BY + 30) * s], fill=(18, 24, 56, 255))
    for k in range(9):
        x0 = k * 62 * s; c = [(232, 80, 28), (240, 244, 255), (60, 140, 255), (255, 216, 74)][k % 4]
        d.rounded_rectangle([x0 + 5 * s, 828 * s, x0 + 55 * s, 862 * s], 4 * s, fill=tuple(int(v * 0.35) for v in c) + (255,))
        d.polygon([((x0 + 14 * s), 850 * s), (x0 + 30 * s, 836 * s), (x0 + 46 * s, 850 * s), (x0 + 30 * s, 856 * s)], fill=c + (255,))
        glow_at(im, x0 + 30 * s, 845 * s, 40 * s, c, 0.28)
    d = ImageDraw.Draw(im); d.rectangle([0, 816 * s, W * s, 822 * s], fill=(232, 80, 28, 255)); d.rectangle([0, 822 * s, W * s, 824 * s], fill=(255, 150, 90, 255))
    d.rectangle([0, 866 * s, W * s, (BY + 30) * s], fill=(10, 12, 28, 255))
    im = im.filter(ImageFilter.GaussianBlur(0.5 * s))
    finish(im, 'backdrop_arena.png', 0.35)

def street():
    rng = np.random.RandomState(5); s = SS
    sky = vgrad(W * s, H * s, [(0, hexc('#2A3A5E')), (0.3, hexc('#6A6F94')), (0.55, hexc('#E3A576')), (1, hexc('#F2C28C'))])
    im = canvas_from(sky); d = ImageDraw.Draw(im)
    # distant skyline
    for layer, (col, hmin, hmax, base) in enumerate((((120, 108, 140), 80, 260, 700), ((84, 76, 104), 60, 200, 740))):
        x = -10
        while x < W + 10:
            w = rng.randint(30, 70); h = rng.randint(hmin, hmax)
            d.rectangle([x * s, (base - h) * s, (x + w) * s, 800 * s], fill=col + (255,))
            for wy in range(base - h + 8, base - 8, 14):
                for wx in range(x + 5, x + w - 6, 11):
                    if rng.rand() < 0.28: d.rectangle([wx * s, wy * s, (wx + 4) * s, (wy + 6) * s], fill=(255, 214, 140, 255))
            x += w + rng.randint(0, 6)
    # brick wall (lower), heights above baseline
    brick = np.zeros((560 * s, W * s, 3), np.float32)
    bh, bw = 11 * s, 28 * s
    base_c = hexc('#A8705A')
    for row in range(brick.shape[0] // bh + 1):
        off = (row % 2) * bw // 2
        for cx in range(-bw, W * s + bw, bw):
            c = base_c * (0.78 + 0.35 * rng.rand()) * np.array([1, 0.97 + 0.05 * rng.rand(), 0.95 + 0.08 * rng.rand()])
            y0, y1 = row * bh, min(brick.shape[0], (row + 1) * bh - 2 * s); x0, x1 = max(0, cx + off), min(W * s, cx + off + bw - 2 * s)
            if x1 > x0 and y1 > y0: brick[y0:y1, x0:x1] = c
        brick[min(brick.shape[0] - 1, (row + 1) * bh - 2 * s):min(brick.shape[0], (row + 1) * bh)] = hexc('#4A3A36')
    brick[brick.sum(-1) == 0] = hexc('#4A3A36')
    wall = Image.fromarray(np.clip(brick, 0, 255).astype(np.uint8)).convert('RGBA'); wd = ImageDraw.Draw(wall)
    # graffiti: swooshes and blobs (abstract, no lettering)
    for (cx, cy, col) in ((130, 200, (255, 80, 150)), (350, 150, (70, 220, 200)), (270, 300, (255, 214, 74)), (470, 260, (130, 110, 255))):
        for k in range(5):
            pts = [(cx + math.cos(t * 0.9 + k) * (40 + 18 * t) + k * 3, cy + math.sin(t * 1.3 + k) * (22 + 8 * t)) for t in np.linspace(0, 4, 24)]
            wd.line([(x * s, y * s) for x, y in pts], fill=col + (235,), width=int((9 - k * 1.2) * s), joint='curve')
        wd.line([((cx - 46) * s, (cy + 44) * s), ((cx + 60) * s, (cy + 40) * s)], fill=(20, 20, 30, 220), width=3 * s)
    wall = wall.filter(ImageFilter.GaussianBlur(0.6 * s))
    wy0 = (BY - 400) * s
    im.paste(wall.crop((0, 0, W * s, (400 + 30) * s)), (0, wy0))
    d = ImageDraw.Draw(im)
    # concrete cap and chain-link fence above the wall
    d.rectangle([0, (BY - 410) * s, W * s, (BY - 396) * s], fill=(160, 156, 164, 255)); d.rectangle([0, (BY - 396) * s, W * s, (BY - 392) * s], fill=(92, 88, 100, 255))
    fence = Image.new('RGBA', im.size, (0, 0, 0, 0)); fd = ImageDraw.Draw(fence)
    for k in range(-40, 80):
        x = k * 14 * s; fd.line([x, (BY - 760) * s, x + 340 * s, (BY - 410) * s], fill=(190, 196, 206, 150), width=int(1.4 * s)); fd.line([x + 340 * s, (BY - 760) * s, x, (BY - 410) * s], fill=(190, 196, 206, 150), width=int(1.4 * s))
    for x in (30, 250, 470): fd.rectangle([x * s - 3 * s, (BY - 780) * s, x * s + 3 * s, (BY - 392) * s], fill=(120, 126, 138, 255))
    fd.line([0, (BY - 770) * s, W * s, (BY - 770) * s], fill=(150, 156, 168, 255), width=3 * s)
    im = Image.alpha_composite(im, fence); d = ImageDraw.Draw(im)
    # street lamp + power lines
    d.line([60 * s, 250 * s, 60 * s, (BY - 400) * s], fill=(40, 42, 54, 255), width=5 * s); d.line([60 * s, 250 * s, 130 * s, 244 * s], fill=(40, 42, 54, 255), width=4 * s)
    d.rounded_rectangle([118 * s, 240 * s, 146 * s, 252 * s], 4 * s, fill=(255, 236, 170, 255))
    glow_at(im, 132 * s, 250 * s, 150 * s, (255, 200, 110), 0.85)
    for i in range(3):
        pts = [(x * s, (100 + i * 22 + 26 * math.sin(x / 540 * math.pi)) * s) for x in range(0, W + 1, 20)]
        d = ImageDraw.Draw(im); d.line(pts, fill=(24, 24, 34, 255), width=int(1.5 * s))
    d.rectangle([0, 866 * s, W * s, (BY + 30) * s], fill=(40, 30, 30, 255))
    finish(im, 'backdrop_street.png', 0.28)

def rooftop():
    rng = np.random.RandomState(8); s = SS
    sky = vgrad(W * s, H * s, [(0, hexc('#5B3B7A')), (0.25, hexc('#C86A7A')), (0.55, hexc('#FF9F5A')), (0.8, hexc('#FFD7A0')), (1, hexc('#FFE8C0'))])
    im = canvas_from(sky); d = ImageDraw.Draw(im)
    # sun and halo
    glow_at(im, 380 * s, 560 * s, 330 * s, (255, 190, 110), 0.9)
    d = ImageDraw.Draw(im); d.ellipse([(380 - 52) * s, (560 - 52) * s, (380 + 52) * s, (560 + 52) * s], fill=(255, 244, 214, 255))
    glow_at(im, 380 * s, 560 * s, 90 * s, (255, 255, 235), 0.8)
    # clouds
    cl = Image.new('RGBA', im.size, (0, 0, 0, 0)); cd = ImageDraw.Draw(cl)
    for (x, y, w) in ((90, 300, 150), (330, 220, 190), (210, 420, 140), (470, 380, 110)):
        for k in range(6): cd.ellipse([(x + k * w / 8 - w / 5) * s, (y - 12 - 6 * math.sin(k)) * s, (x + k * w / 8 + w / 4) * s, (y + 16) * s], fill=(255, 190, 160, 110))
    cl = cl.filter(ImageFilter.GaussianBlur(7 * s)); im = Image.alpha_composite(im, cl); d = ImageDraw.Draw(im)
    # skyline, 3 depth layers
    for (col, hmin, hmax, base, win) in (((176, 118, 150), 70, 190, 760, 0.0), ((128, 82, 122), 90, 250, 800, 0.1), ((78, 48, 88), 110, 330, 850, 0.25)):
        x = -20
        while x < W + 20:
            w = rng.randint(34, 80); h = rng.randint(hmin, hmax)
            d.rectangle([x * s, (base - h) * s, (x + w) * s, (BY + 30) * s], fill=col + (255,))
            if rng.rand() < 0.2: d.line([(x + w / 2) * s, (base - h) * s, (x + w / 2) * s, (base - h - 30) * s], fill=col + (255,), width=2 * s)
            if rng.rand() < 0.15: d.ellipse([(x + 8) * s, (base - h - 18) * s, (x + 28) * s, (base - h) * s], fill=col + (255,)); d.rectangle([(x + 10) * s, (base - h - 4) * s, (x + 26) * s, (base - h + 16) * s], fill=col + (255,))
            for wy in range(int(base - h + 10), int(BY - 100), 16):
                for wx in range(x + 6, x + w - 8, 12):
                    if rng.rand() < win: d.rectangle([wx * s, wy * s, (wx + 5) * s, (wy + 8) * s], fill=(255, 220, 150, 255))
            x += w + rng.randint(2, 10)
    # parapet wall with coping, planters
    d.rectangle([0, (BY - 62) * s, W * s, (BY + 30) * s], fill=(184, 170, 164, 255))
    for k in range(0, W, 36): d.line([k * s, (BY - 62) * s, k * s, (BY + 30) * s], fill=(150, 138, 134, 255), width=s)
    d.rectangle([0, (BY - 70) * s, W * s, (BY - 58) * s], fill=(214, 202, 194, 255)); d.rectangle([0, (BY - 58) * s, W * s, (BY - 54) * s], fill=(120, 108, 106, 255))
    for x in (40, 200, 360, 500):
        d.rounded_rectangle([(x - 26) * s, (BY - 104) * s, (x + 26) * s, (BY - 70) * s], 4 * s, fill=(90, 62, 50, 255))
        for k in range(14):
            px = x + rng.randint(-26, 26); py = BY - 104 - rng.randint(0, 26); rr = rng.randint(7, 12)
            d.ellipse([(px - rr) * s, (py - rr) * s, (px + rr) * s, (py + rr) * s], fill=(50 + rng.randint(0, 30), 110 + rng.randint(0, 50), 70, 255))
    # string lights
    d = ImageDraw.Draw(im)
    for yb, amp in ((420, 30), (470, 22)):
        pts = [(x, yb + amp * math.sin(x / W * math.pi)) for x in range(0, W + 1, 6)]
        d.line([(x * s, y * s) for x, y in pts], fill=(40, 28, 40, 255), width=int(1.5 * s))
        for x, y in pts[::5]:
            glow_at(im, x * s, (y + 3) * s, 22 * s, (255, 200, 110), 0.9); d = ImageDraw.Draw(im); d.ellipse([x * s - 3 * s, (y + 1) * s, x * s + 3 * s, (y + 7) * s], fill=(255, 240, 190, 255))
    finish(im, 'backdrop_rooftop.png', 0.25)

def neon():
    rng = np.random.RandomState(13); s = SS
    bg = vgrad(W * s, H * s, [(0, hexc('#05030D')), (0.5, hexc('#0A0716')), (0.85, hexc('#1A1038')), (1, hexc('#1A1038'))])
    im = canvas_from(bg); d = ImageDraw.Draw(im)
    # back wall: dark panels with faint grid
    for x in range(0, W, 60):
        d.line([x * s, 0, x * s, BY * s], fill=(26, 18, 56, 255), width=s)
    for y in range(40, BY, 60):
        d.line([0, y * s, W * s, y * s], fill=(26, 18, 56, 255), width=s)
    # laser beams
    beams = Image.new('RGBA', im.size, (0, 0, 0, 0)); bd = ImageDraw.Draw(beams)
    for (x0, col) in ((60, (255, 61, 161)), (480, (57, 255, 136)), (270, (110, 198, 255))):
        for k in range(4):
            bd.polygon([(x0 * s, 20 * s), ((x0 + (k - 1.5) * 150 - 6) * s, 620 * s), ((x0 + (k - 1.5) * 150 + 6) * s, 620 * s)], fill=col + (34,))
    beams = beams.filter(ImageFilter.GaussianBlur(5 * s)); im = Image.alpha_composite(im, beams)
    # neon tube art: big ring, triangle, bolt (drawn thick then glow blurred)
    tubes = Image.new('RGBA', im.size, (0, 0, 0, 0)); td = ImageDraw.Draw(tubes)
    td.ellipse([(100) * s, 250 * s, 240 * s, 390 * s], outline=(255, 61, 161, 255), width=7 * s)
    td.ellipse([(116) * s, 266 * s, 224 * s, 374 * s], outline=(255, 61, 161, 120), width=2 * s)
    td.polygon([(380 * s, 250 * s), (470 * s, 390 * s), (290 * s, 390 * s)], outline=(57, 255, 136, 255))
    td.line([(380 * s, 250 * s), (470 * s, 390 * s), (290 * s, 390 * s), (380 * s, 250 * s)], fill=(57, 255, 136, 255), width=7 * s, joint='curve')
    bolt = [(250, 130), (230, 190), (262, 190), (240, 250), (300, 168), (266, 168), (288, 130)]
    td.line([(x * s, y * s) for x, y in bolt + [bolt[0]]], fill=(110, 198, 255, 255), width=6 * s, joint='curve')
    for y in (500, 520, 540): td.line([40 * s, y * s, 500 * s, y * s], fill=(255, 61, 161, 255) if y != 520 else (57, 255, 136, 255), width=4 * s)
    halo = tubes.filter(ImageFilter.GaussianBlur(14 * s)); halo2 = tubes.filter(ImageFilter.GaussianBlur(5 * s))
    for h_ in (halo, halo, halo2): im = Image.alpha_composite(im, h_)
    core = tubes.copy(); ca = np.array(core).astype(np.float32); ca[..., :3] = ca[..., :3] * 0.7 + 255 * 0.3; core = Image.fromarray(ca.astype(np.uint8))
    im = Image.alpha_composite(im, core); d = ImageDraw.Draw(im)
    # synthwave grid band just above the baseline
    for k in range(-12, 13):
        d.line([(270 + k * 8) * s, 700 * s, (270 + k * 70) * s, 820 * s], fill=(255, 61, 161, 90), width=s)
    for i in range(7):
        y = 700 + (i / 6) ** 1.8 * 120; d.line([0, y * s, W * s, y * s], fill=(255, 61, 161, 90), width=s)
    # crowd silhouettes with rim light
    for row, (y, sc, a) in enumerate(((770, 0.8, 1.0), (810, 1.0, 1.0), (850, 1.25, 1.0))):
        for x in np.linspace(-5, W + 5, 24 + row * 3):
            x += rng.randn() * 3; col = [(255, 61, 161), (57, 255, 136), (110, 198, 255)][rng.randint(3)]
            hh = rng.randint(0, 3)
            glow_at(im, x * s, (y - 8 * sc) * s, 18 * sc * s, col, 0.25); d = ImageDraw.Draw(im)
            d.ellipse([(x - 6 * sc) * s, (y - 3 * sc) * s, (x + 6 * sc) * s, (y + 22 * sc) * s], fill=(10, 6, 20, 255))
            d.ellipse([(x - 4 * sc) * s, (y - 14 * sc) * s, (x + 4 * sc) * s, (y - 5 * sc) * s], fill=(10, 6, 20, 255), outline=col + (200,))
            if rng.rand() < 0.3:   # raised glow stick
                d.line([(x + 6 * sc) * s, (y - 2 * sc) * s, (x + 10 * sc) * s, (y - 22 * sc) * s], fill=col + (255,), width=2 * s)
    finish(im, 'backdrop_neon.png', 0.2)

def beach():
    rng = np.random.RandomState(21); s = SS
    sky = vgrad(W * s, H * s, [(0, hexc('#3D9BE8')), (0.35, hexc('#6EC6FF')), (0.62, hexc('#CFEFFF')), (1, hexc('#EAF8FF'))])
    im = canvas_from(sky); d = ImageDraw.Draw(im)
    glow_at(im, 120 * s, 150 * s, 260 * s, (255, 250, 200), 0.75); d = ImageDraw.Draw(im)
    d.ellipse([(120 - 36) * s, (150 - 36) * s, (120 + 36) * s, (150 + 36) * s], fill=(255, 252, 222, 255))
    cl = Image.new('RGBA', im.size, (0, 0, 0, 0)); cd = ImageDraw.Draw(cl)
    for (x, y, w) in ((330, 120, 200), (80, 330, 160), (440, 300, 130), (240, 230, 110)):
        for k in range(9): cd.ellipse([(x + k * w / 10 - w / 6) * s, (y - 14 - 8 * math.sin(k * 1.3)) * s, (x + k * w / 10 + w / 5) * s, (y + 14) * s], fill=(255, 255, 255, 175))
    cl = cl.filter(ImageFilter.GaussianBlur(4 * s)); im = Image.alpha_composite(im, cl); d = ImageDraw.Draw(im)
    # sea
    hy = BY - 330
    sea = vgrad(W * s, 190 * s, [(0, hexc('#2AA7C9')), (0.5, hexc('#37C4D0')), (1, hexc('#8FE3DC'))])
    im.paste(canvas_from(sea), (0, hy * s)); d = ImageDraw.Draw(im)
    for k in range(120):
        y = hy + rng.rand() ** 1.4 * 180; x = rng.rand() * W; l = 8 + (y - hy) * 0.3
        d.line([x * s, y * s, (x + l) * s, y * s], fill=(255, 255, 255, int(110 + rng.rand() * 90)), width=max(1, int(s * (1 + (y - hy) / 90))))
    d.line([0, hy * s, W * s, hy * s], fill=(255, 255, 255, 180), width=s)
    # distant island
    d.polygon([(380 * s, hy * s), (430 * s, (hy - 22) * s), (470 * s, (hy - 14) * s), (520 * s, hy * s)], fill=(88, 150, 150, 255))
    # sailboat
    d.polygon([(250 * s, (hy + 38) * s), (292 * s, (hy + 38) * s), (282 * s, (hy + 46) * s), (258 * s, (hy + 46) * s)], fill=(250, 250, 250, 255))
    d.polygon([(270 * s, (hy + 36) * s), (270 * s, (hy + 4) * s), (292 * s, (hy + 34) * s)], fill=(255, 255, 255, 255))
    # sand band and beach props
    sand = vgrad(W * s, 190 * s, [(0, hexc('#E6C88C')), (1, hexc('#F0D9A4'))])
    sa = np.array(canvas_from(sand)); yy, xx = np.mgrid[0:sa.shape[0], 0:sa.shape[1]]
    sa[..., :3] = np.clip(sa[..., :3] + (noise(sa.shape[1], sa.shape[0], 6, rng, 2)[..., None] - 0.5) * 30, 0, 255)
    sandim = Image.fromarray(sa.astype(np.uint8))
    mask = Image.new('L', sandim.size, 0); md = ImageDraw.Draw(mask)
    pts = [(x * s, (22 + 10 * math.sin(x / 70.0) + 6 * math.sin(x / 23.0)) * s) for x in range(0, W + 1, 6)]
    md.polygon(pts + [(W * s, 190 * s), (0, 190 * s)], fill=255)
    im.paste(sandim, (0, (BY - 160) * s), mask); d = ImageDraw.Draw(im)
    # palm trees
    def palm(x, y, h, lean, sc):
        trunk = [(x + lean * (t ** 1.6), y - h * t) for t in np.linspace(0, 1, 14)]
        d.line([(a * s, b * s) for a, b in trunk], fill=(110, 76, 44, 255), width=int(9 * sc * s), joint='curve')
        for i, (a, b) in enumerate(trunk[1:], 1):
            d.line([(a - 5 * sc) * s, b * s, (a + 5 * sc) * s, b * s], fill=(80, 54, 30, 255), width=int(2 * s))
        tx, ty = trunk[-1]
        for k in range(9):
            ang = -math.pi / 2 + (k - 4) * 0.42
            pts = [(tx + math.cos(ang) * t * 70 * sc, ty + math.sin(ang) * t * 70 * sc + (t ** 2) * 52 * sc) for t in np.linspace(0, 1, 14)]
            d.line([(a * s, b * s) for a, b in pts], fill=(34, 120, 58, 255), width=int(7 * sc * s), joint='curve')
            for t in np.linspace(0.2, 1, 9):
                a, b = pts[int(t * 13)]; d.line([a * s, b * s, (a + 14 * sc * math.sin(ang + 1.4)) * s, (b + 14 * sc * 0.8) * s], fill=(52, 150, 74, 255), width=int(2.5 * s))
        for q in range(3): d.ellipse([(tx - 8 * sc + q * 5) * s, (ty + 2) * s, (tx - 2 * sc + q * 5) * s, (ty + 9 * sc) * s], fill=(96, 62, 36, 255))
    palm(40, BY - 20, 330, 20, 1.15); palm(500, BY - 30, 290, -26, 1.0); palm(110, BY - 40, 200, 12, 0.7)
    # umbrellas and a lifeguard hut in the middle distance
    for (x, y, c) in ((300, BY - 96, (232, 70, 70)), (350, BY - 90, (255, 255, 255)), (200, BY - 92, (0, 166, 166))):
        d.line([x * s, (y) * s, x * s, (y + 36) * s], fill=(90, 70, 50, 255), width=2 * s)
        d.pieslice([(x - 24) * s, (y - 18) * s, (x + 24) * s, (y + 18) * s], 180, 360, fill=c + (255,))
        for k in (-12, 0, 12): d.line([x * s, (y - 1) * s, (x + k) * s, (y - 1) * s], fill=(255, 255, 255, 120), width=s)
    d.rectangle([420 * s, (BY - 130) * s, 458 * s, (BY - 96) * s], fill=(250, 244, 232, 255)); d.polygon([(414 * s, (BY - 130) * s), (464 * s, (BY - 130) * s), (439 * s, (BY - 150) * s)], fill=(0, 166, 166, 255))
    d.rectangle([428 * s, (BY - 122) * s, 450 * s, (BY - 108) * s], fill=(110, 198, 255, 255))
    for k in range(18): d.ellipse([rng.randint(30, 510) * s, (BY - 74 + rng.randint(-6, 8)) * s, 0, 0], fill=None) if False else None
    # low wooden rail at the baseline
    d.rectangle([0, (BY - 44) * s, W * s, (BY - 34) * s], fill=(168, 126, 80, 255)); d.rectangle([0, (BY - 44) * s, W * s, (BY - 41) * s], fill=(204, 160, 108, 255))
    for x in range(10, W, 50): d.rectangle([x * s, (BY - 44) * s, (x + 8) * s, (BY + 30) * s], fill=(138, 98, 60, 255)); d.rectangle([x * s, (BY - 44) * s, (x + 3) * s, (BY + 30) * s], fill=(176, 134, 88, 255))
    d.rectangle([0, (BY - 18) * s, W * s, (BY - 10) * s], fill=(168, 126, 80, 255))
    finish(im, 'backdrop_beach.png', 0.12)

# ---------------- floors ----------------
FW, FH = 540, 480
def floor(cid):
    rng = np.random.RandomState(40 + len(cid)); a = None
    yy, xx = np.mgrid[0:FH, 0:FW]
    cols = {'arena': ('#C98B4E', '#D49A5C'), 'street': ('#5E6470', '#666C79'), 'rooftop': ('#4F7C5A', '#58876A'), 'neon': ('#171230', '#1E1840'), 'beach': ('#E6CB92', '#EBD39F')}[cid]
    ca, cb = hexc(cols[0]), hexc(cols[1])
    m = noise(FW, FH, 90, rng, 3)[..., None]
    a = ca * (1 - m) + cb * m
    if cid == 'arena':
        g = np.array(Image.fromarray(rng.rand(FH // 40, FW).astype(np.float32)).resize((FW, FH), Image.BICUBIC))   # long streaks along depth (vertical)
        a *= (0.94 + 0.12 * g)[..., None]
        a *= (1 + 0.05 * (rng.rand(FH, FW).astype(np.float32) - 0.5))[..., None]
        # glossy varnish: soft vertical reflection of the lights and a bright pool under the hoop
        for x in (90, 270, 450):
            r = np.exp(-((xx - x) / 26.0) ** 2) * np.clip(1 - yy / FH, 0, 1) ** 0.5 * 0.13
            a += r[..., None] * np.array([255, 240, 210])
        pool = np.exp(-(((xx - 270) / 230.0) ** 2 + ((yy - 60) / 160.0) ** 2)) * 0.18; a += pool[..., None] * np.array([255, 235, 190])
    elif cid == 'street':
        sp = rng.rand(FH, FW).astype(np.float32)
        a *= (0.90 + 0.18 * sp)[..., None]
        a[sp > 0.985] = a[sp > 0.985] * 0.55 + 90; a[sp < 0.012] *= 0.6
        n2 = noise(FW, FH, 24, rng, 3); a *= (0.9 + 0.2 * n2)[..., None]
        im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); dr = ImageDraw.Draw(im)
        for _ in range(7):   # hairline cracks (random walks)
            x, y = rng.randint(0, FW), rng.randint(0, FH); pts = [(x, y)]
            for _k in range(rng.randint(10, 24)): x += rng.randint(-14, 14); y += rng.randint(-6, 16); pts.append((x, y))
            dr.line(pts, fill=(26, 28, 34), width=1)
        stain = Image.new('L', (FW, FH), 0); sd = ImageDraw.Draw(stain)
        for _ in range(5): cx, cy = rng.randint(0, FW), rng.randint(0, FH); sd.ellipse([cx - 40, cy - 14, cx + 40, cy + 14], fill=70)
        stain = stain.filter(ImageFilter.GaussianBlur(14)); a = np.array(im).astype(np.float32) * (1 - np.array(stain)[..., None] / 255.0 * 0.6)
        pool = np.exp(-(((xx - 270) / 260.0) ** 2 + ((yy - 80) / 190.0) ** 2)) * 0.10; a += pool[..., None] * 255
    elif cid == 'rooftop':
        sp = rng.rand(FH, FW).astype(np.float32); fl = rng.rand(FH, FW)
        a *= (0.90 + 0.16 * sp)[..., None]
        a[fl > 0.975] = a[fl > 0.975] * 0.5 + np.array([150, 70, 50]) * 0.5      # terracotta granules
        a[fl < 0.02] = a[fl < 0.02] * 0.5 + np.array([230, 230, 225]) * 0.5
        a *= (0.92 + 0.16 * noise(FW, FH, 40, rng, 3))[..., None]
        pool = np.exp(-(((xx - 360) / 280.0) ** 2 + ((yy - 40) / 150.0) ** 2)) * 0.15; a += pool[..., None] * np.array([255, 210, 150])
    elif cid == 'neon':
        a *= (0.9 + 0.2 * noise(FW, FH, 60, rng, 2))[..., None]
        for x, col in ((70, (255, 61, 161)), (200, (57, 255, 136)), (340, (110, 198, 255)), (470, (255, 61, 161))):
            r = np.exp(-((xx - x) / 20.0) ** 2) * np.clip(1 - yy / (FH * 0.9), 0, 1) ** 0.7 * 0.55
            a += r[..., None] * np.array(col) * 0.7
        for y in range(0, FH, 48):
            a += (np.exp(-((yy - y) / 1.1) ** 2) * 0.12)[..., None] * np.array([120, 90, 200])
        a *= (1 + 0.03 * (rng.rand(FH, FW).astype(np.float32) - 0.5))[..., None]
    elif cid == 'beach':
        a *= (0.96 + 0.08 * rng.rand(FH, FW).astype(np.float32))[..., None]
        rip = np.sin((yy * 0.11) + 3.0 * noise(FW, FH, 80, rng, 2) * 6 + xx * 0.01)
        a *= (1 + 0.035 * rip)[..., None]
        im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); dr = ImageDraw.Draw(im)
        for _ in range(30): x, y = rng.randint(0, FW), rng.randint(0, FH); dr.ellipse([x, y, x + rng.randint(2, 4), y + rng.randint(1, 3)], fill=(244, 232, 214))
        for _ in range(9):
            x, y = rng.randint(20, FW - 20), rng.randint(0, FH - 20)
            dr.pieslice([x, y, x + 9, y + 8], 180, 360, fill=(236, 190, 170)); dr.line([x, y + 4, x + 9, y + 4], fill=(206, 160, 140), width=1)
        a = np.array(im).astype(np.float32)
        pool = np.exp(-(((xx - 200) / 300.0) ** 2 + ((yy - 40) / 180.0) ** 2)) * 0.14; a += pool[..., None] * 255
    # horizon haze (top rows fade a touch toward lighter) and bottom vignette
    a *= (1 - 0.18 * np.clip((yy - FH * 0.6) / (FH * 0.4), 0, 1) ** 2)[..., None]
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); im.save(os.path.join(OUT, f'floor_{cid}.png'), optimize=True); print('wrote', f'floor_{cid}.png', im.size)

if __name__ == '__main__':
    steps = sys.argv[1:] or ['arena', 'street', 'rooftop', 'neon', 'beach']
    for c in steps: globals()[c](); floor(c)
