"""Mini Golf 2: seamless surface tiles, course ground tiles, wall strips, corner caps, nine-slice blocks/sliders/gates, ramps, bridge.
Procedural (numpy + Pillow), original. Run: ~/.venvs/multiarena/bin/python golf2_tiles.py"""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from golf2_lib import *

T = 256  # tile size, 4 px per course unit -> 64 units

def needles(img, n, w, col, seed, length=7, al=0.55):
    rng = np.random.default_rng(seed); d = ImageDraw.Draw(img, 'RGBA')
    for _ in range(n):
        x, y = rng.uniform(0, w), rng.uniform(0, img.size[1]); a = rng.uniform(0, math.pi)
        dx, dy = math.cos(a) * length, math.sin(a) * length
        for ox in (-w, 0, w):
            for oy in (-img.size[1], 0, img.size[1]):
                d.line([x + ox, y + oy, x + ox + dx, y + oy + dy], fill=(*[int(c * 255) for c in col], int(al * 255)), width=1)

def grass(a, b, seed=1, contrast=1.0, blade=0.10, mow=0.0, dark_clump=0.0):
    A, B = hx(a), hx(b)
    big = fbm(T, T, 60, seed, 3)
    mid = fbm(T, T, 10, seed + 5, 3)
    fine = pn(T, T, 0.9, 2.6, seed + 9)          # short vertical-ish blades
    t = np.clip(0.5 + (big - 0.5) * 1.2 * contrast, 0, 1)
    arr = mix(A, B, t)
    arr = arr * (1 + (mid - 0.5) * 0.18 * contrast)[..., None]
    arr = arr * (1 + (fine - 0.5) * blade * 4)[..., None]
    if dark_clump:
        c = np.clip((pn(T, T, 7, 7, seed + 21) - 0.55) * 4, 0, 1) * dark_clump
        arr = arr * (1 - c[..., None] * 0.35)
    if mow:
        ys = np.arange(T)[:, None] * np.ones((1, T))
        arr = arr * (1 + mow * np.sign(np.sin(ys / T * 2 * math.pi * 4)))[..., None]
    img = to_img(arr)
    d = ImageDraw.Draw(img, 'RGBA')
    rng = np.random.default_rng(seed + 33)
    hi = tuple(int(c * 255) for c in np.clip(A * 1.25, 0, 1)); lo = tuple(int(c * 255) for c in B * 0.7)
    for i in range(900):
        x, y = rng.integers(0, T), rng.integers(0, T); L = rng.integers(3, 7); col = hi if i % 2 else lo
        for ox in (-T, 0, T):
            for oy in (-T, 0, T):
                d.line([x + ox, y + oy, x + ox + rng.integers(-1, 2), y + oy - L], fill=(*col, 42), width=1)
    return img

def sand(a, b, seed=2, ripple=True, cracks=False):
    A, B = hx(a), hx(b)
    arr = mix(A, B, fbm(T, T, 40, seed, 3))
    grain = (np.random.default_rng(seed).random((T, T)) - 0.5)
    arr = arr * (1 + grain * 0.10)[..., None]
    if ripple:
        ys, xs = np.mgrid[0:T, 0:T]
        w = fbm(T, T, 30, seed + 3, 2)
        r = np.sin((ys / T * 8 + w * 1.2 + xs / T * 1) * 2 * math.pi)
        arr = arr * (1 + 0.06 * r)[..., None]
    if cracks:
        n = pn(T, T, 6, 6, seed + 7); c = np.clip(1 - np.abs(n - 0.5) * 60, 0, 1) * 0.5
        arr = arr * (1 - c[..., None] * 0.45)
    img = to_img(arr)
    d = ImageDraw.Draw(img, 'RGBA'); rng = np.random.default_rng(seed + 11)
    for _ in range(40):
        x, y = rng.integers(0, T), rng.integers(0, T); r = rng.integers(1, 3)
        for ox in (-T, 0, T):
            for oy in (-T, 0, T):
                d.ellipse([x + ox - r, y + oy - r, x + ox + r, y + oy + r], fill=(*[int(c * 255) for c in B * 0.72], 120))
                d.ellipse([x + ox - r, y + oy - r - 1, x + ox + r - 1, y + oy + r - 1], fill=(255, 245, 210, 50))
    return img

def water(deep="#2E8FD0", shallow="#5CC4EE", seed=3):
    A, B = hx(deep), hx(shallow)
    base = mix(A, B, fbm(T, T, 50, seed, 3))
    n1 = pn(T, T, 11, 11, seed + 1); n2 = pn(T, T, 11, 11, seed + 2)
    ridge = np.clip(1 - np.abs(n1 - n2) * 14, 0, 1) ** 2
    ridge2 = np.clip(1 - np.abs(pn(T, T, 5, 5, seed + 4) - 0.5) * 18, 0, 1) ** 2
    arr = base + ridge[..., None] * 0.22 + ridge2[..., None] * 0.08
    arr = arr * (1 + (pn(T, T, 20, 20, seed + 6) - 0.5) * 0.2)[..., None]
    return to_img(arr)

def ice(seed=4):
    A, B = hx("#CFEFFF"), hx("#8FCBEE")
    arr = mix(A, B, fbm(T, T, 45, seed, 4))
    cr = np.zeros((T, T))
    for s in (3, 9, 11):
        n = pn(T, T, 10, 10, seed + s); cr = np.maximum(cr, np.clip(1 - np.abs(n - 0.5) * 70, 0, 1))
    frost = np.clip((pn(T, T, 4, 4, seed + 13) - 0.58) * 6, 0, 1)
    arr = arr * (1 - cr[..., None] * 0.28) + frost[..., None] * 0.18 + cr[..., None] * 0.08
    arr = arr * (1 + (pn(T, T, 24, 24, seed + 14) - 0.5) * 0.18)[..., None]
    return to_img(arr)

def flagstone(a, b, seed=5, cells=4, grout="#3A352B", jitter=0.0):
    A, B = hx(a), hx(b)
    arr = np.zeros((T, T, 3)); cs = T // cells
    rng = np.random.default_rng(seed)
    big = fbm(T, T, 30, seed, 3)
    for cy in range(cells):
        for cx in range(cells):
            off = (cy % 2) * cs // 2 if jitter else 0
            tone = rng.uniform(0.0, 1.0)
            col = mix(A, B, tone)
            x0, y0 = (cx * cs + off) % T, cy * cs
            ys = (np.arange(T)[:, None] - y0) % T; xs = (np.arange(T)[None, :] - x0) % T
            m = (ys < cs) & (xs < cs)
            arr[m] = col * (1 + (rng.uniform(-0.05, 0.05)))
    arr = arr * (1 + (big - 0.5) * 0.25)[..., None] * (1 + (pn(T, T, 1.2, 1.2, seed + 7) - 0.5) * 0.18)[..., None]
    # grout + bevel per stone
    G = hx(grout)
    ys = np.arange(T)[:, None]; xs = np.arange(T)[None, :]
    lines = np.zeros((T, T))
    for k in range(cells):
        lines = np.maximum(lines, np.exp(-((ys - k * cs) % T if False else np.minimum((ys - k * cs) % T, (k * cs - ys) % T)) ** 2 / 6.0) * np.ones((1, T)))
    if jitter:
        for cy in range(cells):
            off = (cy % 2) * cs // 2
            for cx in range(cells):
                x0 = (cx * cs + off) % T
                dist = np.minimum((xs - x0) % T, (x0 - xs) % T)
                band = ((ys >= cy * cs) & (ys < cy * cs + cs)).astype(float)
                lines = np.maximum(lines, np.exp(-dist ** 2 / 6.0) * band)
    else:
        for k in range(cells):
            lines = np.maximum(lines, np.exp(-np.minimum((xs - k * cs) % T, (k * cs - xs) % T) ** 2 / 6.0) * np.ones((T, 1)))
    # lighter lip on top-left inside, darker grout
    arr = arr * (1 - lines[..., None] * 0.85) + G * lines[..., None] * 0.85
    sh = np.roll(lines, 3, axis=(0, 1)); arr = arr * (1 - np.clip(sh - lines, 0, 1)[..., None] * 0.25)
    return to_img(arr)

def mud(seed=6):
    A, B = hx("#7B5A3C"), hx("#4D3520")
    arr = mix(A, B, fbm(T, T, 25, seed, 4))
    pud = np.clip((pn(T, T, 14, 14, seed + 5) - 0.6) * 8, 0, 1)
    arr = arr * (1 - pud[..., None] * 0.28)
    arr = arr + pud[..., None] * np.array([0.05, 0.05, 0.06])  # wet sheen
    arr = arr * (1 + (np.random.default_rng(seed).random((T, T)) - 0.5) * 0.08)[..., None]
    img = to_img(arr); d = ImageDraw.Draw(img, 'RGBA'); rng = np.random.default_rng(seed + 8)
    for _ in range(26):
        x, y = rng.integers(0, T), rng.integers(0, T); r = rng.integers(2, 5)
        for ox in (-T, 0, T):
            for oy in (-T, 0, T):
                d.ellipse([x + ox - r, y + oy - r + 1, x + ox + r, y + oy + r + 1], fill=(30, 18, 8, 120))
                d.ellipse([x + ox - r, y + oy - r, x + ox + r, y + oy + r], fill=(130, 110, 90, 255))
                d.ellipse([x + ox - r + 1, y + oy - r + 1, x + ox + r - 1, y + oy + r - 1], fill=(165, 145, 120, 255))
    return img

def planks(a, b, seed=7, rows=8, vertical=False, nails=True, dark="#3A230F"):
    A, B = hx(a), hx(b); ph = T // rows
    rng = np.random.default_rng(seed); arr = np.zeros((T, T, 3))
    grain = pn(T, T, 60, 1.3, seed + 1) if not vertical else pn(T, T, 1.3, 60, seed + 1)
    grain2 = pn(T, T, 22, 0.8, seed + 2) if not vertical else pn(T, T, 0.8, 22, seed + 2)
    lines = np.zeros((T, T))
    for r in range(rows):
        tone = rng.uniform(0.05, 0.95)
        c = mix(A, B, tone)
        sl = slice(r * ph, (r + 1) * ph)
        arr[sl] = c
        lines[r * ph:r * ph + 2] = 1
        # butt joint
        jx = rng.integers(20, T - 20)
        lines[r * ph:(r + 1) * ph, jx:jx + 2] = 1
    arr = arr * (1 + (grain - 0.5) * 0.5)[..., None] * (1 + (grain2 - 0.5) * 0.25)[..., None]
    D = hx(dark)
    arr = arr * (1 - lines[..., None] * 0.7) + D * lines[..., None] * 0.35
    hi = np.roll(lines, 2, axis=0); arr = arr + np.clip(hi - lines, 0, 1)[..., None] * 0.08
    img = to_img(arr)
    if vertical:
        img = img.rotate(90)
    if nails:
        d = ImageDraw.Draw(img, 'RGBA')
        for r in range(rows):
            for x in (5, T - 6):
                y = r * ph + ph // 2
                d.ellipse([x - 2, y - 2, x + 2, y + 2], fill=(40, 30, 20, 200)); d.ellipse([x - 1, y - 2, x + 1, y], fill=(190, 180, 170, 220))
    return img

def moss_stone_wood():  # placeholder not used
    pass

def neon_ground(seed=8):
    A, B = hx("#1F2A5C"), hx("#121A44")
    arr = mix(A, B, fbm(T, T, 40, seed, 3))
    ys, xs = np.mgrid[0:T, 0:T]
    cell = 64
    def ln(v, c):
        d = np.minimum(v % c, c - v % c); return d
    d = np.minimum(ln(xs, cell), ln(ys, cell)).astype(float)
    core = np.exp(-d ** 2 / 1.3); glow = np.exp(-d ** 2 / 40.0)
    cy = hx("#33F0FF")
    arr = arr + glow[..., None] * cy * 0.16 + core[..., None] * (cy * 0.6 + 0.25)
    fine = np.minimum(ln(xs, 16), ln(ys, 16)).astype(float)
    arr = arr + (np.exp(-fine ** 2 / 0.6) * 0.04)[..., None] * cy
    # nodes at intersections
    nodes = np.exp(-(((xs % cell) - 0) ** 2 + ((ys % cell) - 0) ** 2) / 8.0) + 0
    wraps = 0
    img = to_img(arr)
    d2 = ImageDraw.Draw(img, 'RGBA')
    for gx in range(0, T, cell):
        for gy in range(0, T, cell):
            for ox in (-T, 0, T):
                for oy in (-T, 0, T):
                    d2.ellipse([gx + ox - 3, gy + oy - 3, gx + ox + 3, gy + oy + 3], fill=(120, 250, 255, 230))
    return img.filter(ImageFilter.GaussianBlur(0.35))

def snow_ground(seed=9):
    A, B = hx("#F4F9FD"), hx("#BFD8EA")
    arr = mix(A, B, np.clip((fbm(T, T, 45, seed, 4) - 0.35) * 1.6, 0, 1))
    drift = np.sin((np.mgrid[0:T, 0:T][1] / T * 2 + fbm(T, T, 40, seed + 1, 2) * 1.5) * 2 * math.pi)
    arr = arr * (1 + 0.025 * drift)[..., None]
    rng = np.random.default_rng(seed)
    sp = (rng.random((T, T)) > 0.9965).astype(float)
    arr = arr + sp[..., None] * 0.15
    return to_img(arr)

def sky_ground(seed=10):
    img = grass("#7ED36B", "#5BBE5B", seed, 0.8, 0.06)
    cl = np.clip((pn(T, T, 18, 12, seed + 3) - 0.56) * 5, 0, 1)
    a = np.asarray(img).astype(float) / 255
    a[..., :3] = a[..., :3] * (1 - cl[..., None] * 0.18) + cl[..., None] * 0.18
    return to_img(a[..., :3])

def tropical_ground(seed=11):
    img = grass("#53C77B", "#33AE66", seed, 1.0, 0.09)
    a = np.asarray(img).astype(float) / 255
    sun = np.clip((pn(T, T, 24, 24, seed + 3) - 0.55) * 4, 0, 1)
    a[..., :3] = a[..., :3] * (1 - sun[..., None] * 0.1) + sun[..., None] * np.array([0.9, 0.95, 0.5]) * 0.12
    return to_img(a[..., :3])

def pine_ground(seed=12):
    img = grass("#4C9A52", "#2F7A3C", seed, 1.1, 0.06, dark_clump=0.7)
    needles(img, 520, T, (0.55, 0.38, 0.2), seed, 6, 0.5); needles(img, 160, T, (0.8, 0.85, 0.5), seed + 1, 5, 0.3)
    return img

def rough(seed=13):
    img = grass("#3F8F3F", "#2F7A33", seed, 1.4, 0.18, dark_clump=0.9)
    d = ImageDraw.Draw(img, 'RGBA'); rng = np.random.default_rng(seed)
    for i in range(1300):
        x, y = rng.integers(0, T), rng.integers(0, T); L = rng.integers(6, 12); lean = rng.integers(-3, 4)
        col = (150, 210, 110, 90) if i % 3 == 0 else (20, 70, 25, 110)
        for ox in (-T, 0, T):
            for oy in (-T, 0, T):
                d.line([x + ox, y + oy, x + ox + lean, y + oy - L], fill=col, width=1)
    return img

def build_tiles():
    S = {}
    S['green'] = grass("#58C25A", "#3FA84A", 21, 1.0, 0.08, mow=0.025)
    S['fast'] = grass("#7BE06A", "#5CCB5C", 22, 0.6, 0.04, mow=0.03)
    S['rough'] = rough()
    S['sand'] = sand("#E9D18A", "#D0B060", 23)
    S['ice'] = ice()
    S['stone'] = flagstone("#B9B2A3", "#9D9686", 24, 4, "#4A453B")
    S['mud'] = mud()
    S['wood'] = planks("#C9955B", "#A8723B", 25, 8)
    S['water'] = water()
    S['bridge_planks'] = planks("#C9955B", "#9C6B38", 26, 8, vertical=True)
    for k, im in S.items():
        save(im, "tiles/surface_%s.png" % k)
    G = {}
    G['garden'] = grass("#79C84A", "#5FB63E", 31, 1.0, 0.09, mow=0.02)
    G['pine'] = pine_ground(); G['tropical'] = tropical_ground()
    G['desert'] = sand("#D9A85B", "#C48C3E", 32, True, True)
    G['snow'] = snow_ground()
    G['temple'] = flagstone("#A39A86", "#8C8370", 33, 4, "#4B453A", jitter=1.0)
    G['neon'] = neon_ground(); G['sky'] = sky_ground()
    for k, im in G.items():
        save(im, "tiles/ground_%s.png" % k)

# ------------------------------------------------------------------ wall styles (W x H float RGB, horizontally periodic)
def st_wood(W, H, seed=40):  # garden: painted-edge timber rail
    A, B = hx("#C58B52"), hx("#8E5C30")
    n = pn(W, H, 50, 1.2, seed); n2 = pn(W, H, 18, 0.7, seed + 1)
    rows = max(1, H // 16); arr = np.zeros((H, W, 3)); rng = np.random.default_rng(seed)
    for r in range(rows):
        sl = slice(r * H // rows, (r + 1) * H // rows); arr[sl] = mix(A, B, rng.uniform(0.0, 0.5))
        jx = int(rng.integers(30, W - 30)); arr[sl, jx:jx + 2] *= 0.45
        arr[r * H // rows: r * H // rows + 1] *= 0.6
    arr = arr * (1 + (n - 0.5) * 0.45)[..., None] * (1 + (n2 - 0.5) * 0.2)[..., None]
    return arr

def st_log(W, H, seed=41):
    A, B = hx("#A06F3F"), hx("#5A3B1E")
    y = np.arange(H)[:, None] * np.ones((1, W)); prof = np.sin(np.pi * (y + 0.5) / H) ** 0.6
    n = pn(W, H, 36, 0.9, seed); n2 = pn(W, H, 9, 0.6, seed + 1)
    arr = mix(B, A, np.clip(prof * 0.8 + (n - 0.5) * 0.7, 0, 1))
    arr = arr * (1 + (n2 - 0.5) * 0.35)[..., None]
    k = np.clip(1 - np.abs(pn(W, H, 5, 3, seed + 2) - 0.5) * 30, 0, 1) * 0.0
    for kx in (60, 190):
        yy, xx = np.mgrid[0:H, 0:W]; d = np.sqrt((xx - kx) ** 2 + ((yy - H * 0.5) * 1.4) ** 2); arr = arr * (1 - np.clip(1 - d / 7, 0, 1)[..., None] * 0.45)
    return arr

def st_bamboo(W, H, seed=42):
    A, B = hx("#E8C57A"), hx("#B07C3C"); arr = np.zeros((H, W, 3))
    stalks = max(1, H // 16)
    for s in range(stalks):
        h0, h1 = s * H // stalks, (s + 1) * H // stalks; hh = h1 - h0
        y = (np.arange(hh)[:, None] + 0.5) / hh; prof = np.sin(np.pi * y) ** 0.7 * np.ones((1, W))
        c = mix(B, A, prof)
        xs = np.arange(W)[None, :] * np.ones((hh, 1)); node = np.exp(-(((xs - (40 + s * 35)) % 64) ** 2) / 7.0)
        node = np.maximum(node, np.exp(-((64 - ((xs - (40 + s * 35)) % 64)) ** 2) / 7.0))
        c = c * (1 - node[..., None] * 0.38)
        c = c + np.array([0.0, 0.05, 0.0]) * (1 - prof[..., None]) * 0.5
        arr[h0:h1] = c
    arr = arr * (1 + (pn(W, H, 30, 0.7, seed) - 0.5) * 0.3)[..., None]
    return arr

def st_sandstone(W, H, seed=43):
    A, B = hx("#C97B4A"), hx("#8E4A28"); rng = np.random.default_rng(seed)
    n = fbm(W, H, 8, seed, 3); arr = mix(B, A, n * 0.7 + 0.3)
    bw = 64; arr = arr * (1 + (pn(W, H, 22, 2.5, seed + 1) - 0.5) * 0.3)[..., None]
    for k in range(W // bw):
        x = k * bw + int(rng.integers(-2, 3)); arr[:, x % W:(x % W) + 2] *= 0.45
        arr[:, (x + 2) % W: (x + 4) % W] *= 1.08
        arr[:, k * bw:(k + 1) * bw] *= rng.uniform(0.92, 1.08)
    sp = (np.random.default_rng(seed).random((H, W)) > 0.985)
    arr[sp] *= 0.7
    return arr

def st_snow(W, H, seed=44):
    A, B = hx("#FFFFFF"), hx("#B4CCDF")
    y = np.arange(H)[:, None] * np.ones((1, W)); prof = np.sin(np.pi * (y + 0.5) / H) ** 0.5
    n = fbm(W, H, 14, seed, 3)
    arr = mix(B, A, np.clip(prof * 0.85 + (n - 0.5) * 0.4, 0, 1))
    sp = (np.random.default_rng(seed).random((H, W)) > 0.992)
    arr[sp] = 1.0
    return arr

def st_temple(W, H, seed=45):
    A, B = hx("#7A7060"), hx("#463F34"); rng = np.random.default_rng(seed)
    arr = mix(B, A, fbm(W, H, 9, seed, 3) * 0.8 + 0.1)
    arr = arr * (1 + (pn(W, H, 2.0, 2.0, seed + 1) - 0.5) * 0.18)[..., None]
    bw = 128
    for k in range(W // bw):
        arr[:, k * bw:k * bw + 2] *= 0.4
    gold = hx("#E7B84A"); yc = H // 2
    arr[yc - 1:yc + 1, :] = mix(arr[yc - 1:yc + 1, :], gold, 0.9)
    for x in range(8, W, 16):
        arr[yc - 5:yc - 3, x:x + 6] = mix(arr[yc - 5:yc - 3, x:x + 6], gold, 0.75)
        arr[yc + 3:yc + 5, x + 6:x + 12] = mix(arr[yc + 3:yc + 5, x + 6:x + 12], gold, 0.75)
    return arr

def st_neon(W, H, seed=46):
    A = hx("#18215E"); arr = np.ones((H, W, 3)) * A
    arr = arr * (1 + (pn(W, H, 3, 3, seed) - 0.5) * 0.3)[..., None]
    y = np.arange(H)[:, None] * np.ones((1, W)); cy = hx("#33F0FF")
    for yc in (H * 0.5,):
        d = np.abs(y - yc); core = np.exp(-d ** 2 / 3.0); glow = np.exp(-d ** 2 / 40.0)
        arr = arr + glow[..., None] * cy * 0.55 + core[..., None] * 0.55
    xs = np.arange(W)[None, :] * np.ones((H, 1)); seg = (xs % 64) < 4
    arr = arr + seg[..., None] * 0.15 * cy
    return arr

def st_cloud(W, H, seed=47):
    A, B = hx("#FFFFFF"), hx("#B9D2E8"); y = np.arange(H)[:, None] * np.ones((1, W))
    prof = np.sin(np.pi * (y + 0.5) / H) ** 0.45
    n = fbm(W, H, 9, seed, 3)
    arr = mix(B, A, np.clip(prof * 0.9 + (n - 0.5) * 0.45, 0, 1))
    return arr * (np.array([1.0, 1.0, 1.0]))

def st_hedge(W, H, seed=48):
    A, B = hx("#58C25A"), hx("#1F5E2A")
    n = fbm(W, H, 5, seed, 3); arr = mix(B, A, n * 0.8)
    img = to_img(arr); rng = np.random.default_rng(seed)
    items = []
    for i in range(int(W * H / 14)):
        items.append((rng.uniform(0, W), rng.uniform(0, H), rng.uniform(2, 3.6), rng.uniform(1.6, 2.6),
                      (np.clip(hx("#6FD36A") * rng.uniform(0.7, 1.2), 0, 1) if i % 3 == 0 else np.clip(hx("#2E7A33") * rng.uniform(0.6, 1.1), 0, 1)), 0.75))
    wrap_ellipses(img, items, W)
    return np.asarray(img).astype(float)[..., :3] / 255

WSTYLES = {"wood": st_wood, "log": st_log, "bamboo": st_bamboo, "sandstone": st_sandstone, "snow": st_snow,
           "temple": st_temple, "neon": st_neon, "cloud": st_cloud, "hedge": st_hedge}
COURSE_WALL = {"garden": "wood", "pine": "log", "tropical": "bamboo", "desert": "sandstone", "snow": "snow", "temple": "temple", "neon": "neon", "sky": "cloud"}

def rr_mask(W, H, r, ss=4):
    m = Image.new('L', (W * ss, H * ss), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, W * ss - 1, H * ss - 1], r * ss, fill=255)
    return np.asarray(m.resize((W, H), Image.LANCZOS)).astype(float) / 255

def build_walls():
    for name, fn in WSTYLES.items():
        arr = fn(256, 32)
        # strips: tile horizontally; top/bottom bevel and dark outline rows
        arr = bevel(arr, 5, 0.22, 0.36)
        a = np.ones((32, 256)); a[0] *= 0.0
        edge = np.ones((32, 1))
        ys = np.arange(32)[:, None]; ol = np.clip(1 - np.minimum(ys, 31 - ys) / 1.5, 0, 1)
        arr = arr * (1 - 0.45 * ol[..., None] * np.ones((1, 256, 1)))
        if name == "snow" or name == "cloud":
            ol3 = np.clip(1 - np.minimum(ys, 31 - ys) / 3.5, 0, 1) ** 1.5 * np.ones((1, 256))
            arr = mix(arr, hx("#6F9AC0"), ol3 * 0.85)
        # soft top/bottom alpha (anti-aliased rounded profile)
        al = np.clip(np.minimum(ys + 0.5, 31.5 - ys) / 1.2, 0, 1) * np.ones((1, 256))
        if name in ("snow", "cloud"):
            al = np.clip(np.minimum(ys + 0.5, 31.5 - ys) / 2.5, 0, 1) * np.ones((1, 256))
        save(to_img(arr, al), "walls/wall_%s.png" % name)
        # corner cap 40x40 round post
        big = fn(256, 256)[:, :]
        S = 40
        c = big[100:100 + S, 90:90 + S].copy()
        yy, xx = np.mgrid[0:S, 0:S]; d = np.sqrt((xx - S / 2 + 0.5) ** 2 + (yy - S / 2 + 0.5) ** 2)
        shade = 1 + 0.22 * np.clip(1 - ((xx - S * 0.35) ** 2 + (yy - S * 0.3) ** 2) ** 0.5 / (S * 0.55), 0, 1) - 0.3 * np.clip((d - S * 0.3) / (S * 0.2), 0, 1) * ((xx + yy) / (2 * S))
        c = c * shade[..., None]
        ring = np.clip(1 - np.abs(d - (S / 2 - 1.5)) / 1.2, 0, 1) * 0.5
        c = c * (1 - ring[..., None])
        al = np.clip((S / 2 - 0.5 - d) / 1.2 + 0.5, 0, 1)
        if name in ("snow", "cloud"):
            c = mix(c, hx("#6F9AC0"), np.clip((d - S * 0.27) / (S * 0.2), 0, 1) ** 1.5 * 0.85)
        if name == "neon":
            c = c + np.exp(-d ** 2 / 20.0)[..., None] * hx("#33F0FF") * 0.3
        save(to_img(c, al), "walls/corner_%s.png" % name)

def block_img(style, W=64, H=64, r=6, accent=None, stripes=False, seed=50):
    arr = WSTYLES[style](W, H, seed)
    if stripes and accent is not None:
        ys, xs = np.mgrid[0:H, 0:W]; s = ((xs + ys) // 8) % 2
        A = hx(accent); arr = np.where(s[..., None] == 1, mix(arr, A, 0.8), arr * 0.75)
    arr = bevel(arr, 6, 0.28, 0.4, full=True)
    m = rr_mask(W, H, r)
    ys, xs = np.mgrid[0:H, 0:W]
    d = np.minimum(np.minimum(xs, W - 1 - xs), np.minimum(ys, H - 1 - ys))
    ol = np.clip(1 - d / 1.6, 0, 1)
    arr = arr * (1 - 0.5 * ol[..., None])
    return to_img(arr, m)

def build_blocks():
    for name in WSTYLES:
        save(block_img(name, 64, 64, 7), "blocks/block_%s.png" % name)
    for c, d in COURSES.items():
        st = COURSE_WALL[c]
        # slider: 64x32 sliding paddle, accent hazard stripes at both ends
        W, H = 64, 32
        arr = WSTYLES[st](W, H, 60)
        A = hx(d['acc']); ys, xs = np.mgrid[0:H, 0:W]
        stripe = (((xs + ys) // 6) % 2 == 0) & ((xs < 12) | (xs >= W - 12))
        arr = np.where(stripe[..., None], A * 0.95, arr)
        mid = np.exp(-(ys - H / 2) ** 2 / 3.0) * ((xs >= 12) & (xs < W - 12))
        arr = arr * (1 - mid[..., None] * 0.3) + A * mid[..., None] * 0.35
        arr = bevel(arr, 5, 0.3, 0.42, full=True)
        dd = np.minimum(np.minimum(xs, W - 1 - xs), np.minimum(ys, H - 1 - ys)); arr = arr * (1 - 0.5 * np.clip(1 - dd / 1.6, 0, 1)[..., None])
        save(to_img(arr, rr_mask(W, H, 6)), "blocks/slider_%s.png" % c)
        # gate closed: 64x32 barrier bar, accent solid with dark rail
        arr = np.ones((H, W, 3)) * A
        arr = arr * (1 + (pn(W, H, 4, 4, 61) - 0.5) * 0.2)[..., None]
        bar = ((xs // 8) % 2 == 0)
        arr = np.where(bar[..., None], arr, arr * 0.78)
        mid = np.exp(-(ys - 11) ** 2 / 10.0); arr = arr + mid[..., None] * 0.16
        arr = bevel(arr, 5, 0.3, 0.45, full=True)
        arr = arr * (1 - 0.5 * np.clip(1 - dd / 1.6, 0, 1)[..., None])
        save(to_img(arr, rr_mask(W, H, 8)), "blocks/gate_%s.png" % c)
        # gate post cap 40x40 (draw at both gate ends; ghost beam is drawn by the game)
        S = 40; yy, xx = np.mgrid[0:S, 0:S]; dr = np.sqrt((xx - S / 2 + 0.5) ** 2 + (yy - S / 2 + 0.5) ** 2)
        base = WSTYLES[st](256, 256, 62)[40:40 + S, 40:40 + S]
        base = base * (1 + 0.25 * np.clip(1 - np.sqrt((xx - S * 0.35) ** 2 + (yy - S * 0.3) ** 2) / (S * 0.6), 0, 1))[..., None]
        ring = np.clip(1 - np.abs(dr - 9) / 2.0, 0, 1)
        base = base * (1 - ring[..., None]) + A * ring[..., None]
        core = np.clip(1 - dr / 6.0, 0, 1) ** 0.6; base = base * (1 - core[..., None] * 0.6) + A * core[..., None] * 0.6
        base = base * (1 - 0.5 * np.clip(1 - np.abs(dr - 19) / 1.2, 0, 1)[..., None])
        save(to_img(base, np.clip((S / 2 - 0.5 - dr) / 1.2 + 0.5, 0, 1)), "blocks/gate_post_%s.png" % c)

def build_ramps():
    # rise ramps (desert sandstone, temple stone) 240x360 (60x90 units), launch ramps (tropical wood, sky cloud) 280x136 (70x34)
    def ramp(name, W, H, style, accent, launch):
        if style == "sandstone":
            arr = mix(hx("#8E4A28"), hx("#D98A55"), fbm(W, H, 9, 71, 3) * 0.7 + 0.2) * (1 + (np.random.default_rng(3).random((H, W)) - 0.5) * 0.08)[..., None]
        elif style == "temple":
            arr = mix(hx("#4A4337"), hx("#8A806E"), fbm(W, H, 8, 72, 3) * 0.8 + 0.1)
        elif style == "bamboo":
            pl = planks("#D9A15E", "#B07C3C", 73, 8, nails=True)
            arr = np.asarray(pl.resize((W, H), Image.LANCZOS)).astype(float)[..., :3] / 255
        else:
            arr = WSTYLES[style](W, H, 70)
        ys, xs = np.mgrid[0:H, 0:W]
        v = ys / (H - 1.0)                       # 0 = top (the higher/far end for dir (0,-1)) .. 1 = low end
        if launch:
            arr = arr * (0.9 + 0.35 * (1 - v))[..., None]
            lip = np.exp(-ys ** 2 / 18.0) ; A = hx(accent)
            arr = arr * (1 - lip[..., None] * 0.8) + A * lip[..., None] * 0.8
        else:
            arr = arr * (0.82 + 0.38 * (1 - v))[..., None]
        # side rails (darker) 10px
        side = np.clip(1 - np.minimum(xs, W - 1 - xs) / 10.0, 0, 1)
        arr = arr * (1 - 0.35 * side[..., None])
        # chevrons pointing up (-y)
        ch = np.zeros((H, W)); A = hx(accent)
        n = 3 if not launch else 2
        for k in range(n):
            yc = H * (0.28 + 0.26 * k) if not launch else H * (0.4 + 0.3 * k)
            half = W * 0.28
            dline = np.abs((ys - yc) - np.abs(xs - W / 2) * 0.6 + half * 0.6 * 0)  # V pointing up: y = yc + |x-cx|*0.6
            dline = np.abs((ys - yc) - np.abs(xs - W / 2.0) * 0.55)
            m = np.clip(1 - dline / 5.0, 0, 1) ** 0.5 * (np.abs(xs - W / 2.0) < half)
            ch = np.maximum(ch, m)
        arr = arr * (1 - ch[..., None] * 0.9) + A * ch[..., None] * 0.9
        arr = bevel(arr, 5, 0.25, 0.4, full=True)
        dd = np.minimum(np.minimum(xs, W - 1 - xs), np.minimum(ys, H - 1 - ys)); arr = arr * (1 - 0.5 * np.clip(1 - dd / 1.6, 0, 1)[..., None])
        save(to_img(arr, rr_mask(W, H, 8)), "ramps/ramp_%s.png" % name)
    ramp("desert_rise", 240, 320, "sandstone", "#F7E7B5", False)
    ramp("temple_rise", 240, 360, "temple", "#E7B84A", False)
    ramp("tropical_launch", 280, 136, "bamboo", "#E8446C", True)
    ramp("sky_launch", 240, 136, "cloud", "#F2A62E", True)

def build_bridge_rail():
    W, H = 256, 24
    arr = np.ones((H, W, 3)) * hx("#A8723B")
    n = pn(W, H, 40, 1.0, 80); arr = arr * (1 + (n - 0.5) * 0.4)[..., None]
    ys, xs = np.mgrid[0:H, 0:W]
    rope = np.exp(-(ys - 12) ** 2 / 5.0)
    rope_pat = 0.85 + 0.15 * np.sin(xs / 3.0 * math.pi)
    arr = arr * (1 - rope[..., None] * 0.9) + (hx("#E6D5A8") * rope_pat[..., None]) * rope[..., None] * 0.9
    post = ((xs % 64) < 10)
    arr = np.where(post[..., None], hx("#6B4423") * (0.9 + 0.2 * np.clip(1 - np.abs(ys - 12) / 12, 0, 1))[..., None], arr)
    arr = bevel(arr, 4, 0.2, 0.35)
    al = np.clip(np.minimum(ys + 0.5, H - 0.5 - ys) / 1.2, 0, 1)
    save(to_img(arr, al), "walls/bridge_rail.png")

if __name__ == "__main__":
    build_tiles(); build_walls(); build_blocks(); build_ramps(); build_bridge_rail()
    print("tiles done")
