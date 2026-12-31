"""Naval Battle post-processing + procedural 2D art (run with ~/.venvs/multiarena/bin/python strategy2_naval_post.py <blender_ship_dir> <outdir>).
Ships come from strategy2_ships.py (Blender). Water tiles, effects, radar, reticle are procedural numpy/Pillow (original)."""
import sys, os, math
import numpy as np
from PIL import Image, ImageFilter, ImageDraw, ImageChops

SRC, OUT = sys.argv[1], sys.argv[2]
for d in ('ships', 'water', 'fx'):
    os.makedirs(os.path.join(OUT, d), exist_ok=True)
rng = np.random.default_rng(7)
CELL = 96

def hexrgb(h):
    h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float)

def pnoise(w, h, cutoff, seed):
    """Periodic (tileable) noise in 0..1 via FFT low-pass."""
    r = np.random.default_rng(seed)
    f = np.fft.fft2(r.standard_normal((h, w)))
    fy = np.fft.fftfreq(h)[:, None]; fx = np.fft.fftfreq(w)[None, :]
    g = np.exp(-((fx ** 2 + fy ** 2) / (cutoff ** 2)))
    n = np.real(np.fft.ifft2(f * g))
    n = (n - n.min()) / (n.max() - n.min() + 1e-9)
    return n

def save(im, *p):
    path = os.path.join(OUT, *p); im.save(path, optimize=True); return path

# ---------------- ships ----------------
def ship_variants(name):
    base = Image.open(os.path.join(SRC, name + '_h.png')).convert('RGBA')
    base.save(os.path.join(OUT, 'ships', name + '_h.png'), optimize=True)
    base.transpose(Image.ROTATE_270).save(os.path.join(OUT, 'ships', name + '_v.png'), optimize=True)  # bow down
    a = np.array(base).astype(float)
    mask = a[..., 3] > 200
    h, w = mask.shape
    # damaged: scorch + embers
    r = np.random.default_rng(abs(hash(name)) % 1000)
    sc = np.zeros((h, w))
    yy, xx = np.mgrid[0:h, 0:w]
    spots = []
    for k in range(max(2, w // 150)):
        cx = r.uniform(0.2, 0.85) * w; cy = r.uniform(0.35, 0.65) * h; rad = r.uniform(14, 24)
        spots.append((cx, cy, rad))
        sc += np.exp(-(((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * rad ** 2)))
    nz = pnoise(w, h, 0.09, 3)
    sc = np.clip(sc * (0.6 + nz * 0.8), 0, 1)
    dm = a.copy()
    dm[..., :3] = dm[..., :3] * (1 - 0.82 * sc[..., None]) + np.array([20, 14, 12]) * 0.0
    glow = np.zeros((h, w))
    for cx, cy, rad in spots:
        glow += np.exp(-(((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * (rad * 0.32) ** 2))) * (0.5 + 0.5 * nz)
    glow = np.clip(glow, 0, 1) * mask
    ember = np.array([255, 150, 40])
    dm[..., :3] = dm[..., :3] * (1 - glow[..., None]) + ember * glow[..., None]
    dmg = Image.fromarray(np.clip(dm, 0, 255).astype(np.uint8))
    dmg.save(os.path.join(OUT, 'ships', name + '_damaged_h.png'), optimize=True)
    dmg.transpose(Image.ROTATE_270).save(os.path.join(OUT, 'ships', name + '_damaged_v.png'), optimize=True)
    # sunk: dark, desaturated, water wash and foam
    s = a.copy()
    g = s[..., :3].mean(axis=2, keepdims=True)
    s[..., :3] = (s[..., :3] * 0.35 + g * 0.65) * 0.55
    wash = np.array([22, 70, 100]); wv = 0.38 + 0.22 * np.sin(xx / 7.0 + nz * 9)
    s[..., :3] = s[..., :3] * (1 - wv[..., None] * mask[..., None]) + wash * (wv[..., None] * mask[..., None])
    s[..., :3] = s[..., :3] * (1 - 0.55 * sc[..., None])
    sunk = Image.fromarray(np.clip(s, 0, 255).astype(np.uint8))
    # soften + oil slick shadow outside
    m_img = Image.fromarray((mask * 255).astype(np.uint8))
    edge = ImageChops.subtract(m_img.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(2)), m_img)
    foam = Image.new('RGBA', (w, h), (225, 240, 250, 255)); foam.putalpha(edge.point(lambda v: int(v * 0.55)))
    out = Image.alpha_composite(foam, sunk)
    out.save(os.path.join(OUT, 'ships', name + '_sunk_h.png'), optimize=True)
    out.transpose(Image.ROTATE_270).save(os.path.join(OUT, 'ships', name + '_sunk_v.png'), optimize=True)

for n in ['carrier', 'battleship', 'cruiser', 'submarine', 'destroyer']:
    ship_variants(n)

# ---------------- water tiles (112 px, seamless; grid lines on top/left edges so tiles chain) ----------------
THEMES = {
    'ocean': ('#2B7FC0', '#1F69A6', '#8CC4EE'),
    'night': ('#163A5C', '#0F2B47', '#3E7BA8'),
    'arctic': ('#7FB9D8', '#5FA3C8', '#D9F0FA'),
    'sunset': ('#C0605A', '#9C4558', '#F6B38E'),
}
T = 112
def water_tile(t, seed, radar=False):
    c0, c1, ln = [hexrgb(x) for x in THEMES[t]]
    yy, xx = np.mgrid[0:T, 0:T].astype(float)
    n1 = pnoise(T, T, 0.045, seed); n2 = pnoise(T, T, 0.12, seed + 9)
    k = 0.5 * n1 + 0.5 * n2
    if radar:
        col = hexrgb('#06130F') * (0.6 + 0.8 * n1[..., None]) * 0 + (hexrgb('#06130F') + (hexrgb('#0E3A2C') - hexrgb('#06130F')) * (0.25 + 0.75 * k)[..., None])
    else:
        col = c0 + (c1 - c0) * k[..., None]
        # wave crests: periodic sine bands, distorted by noise
        wv = np.sin((yy / T * 2 * math.pi * 3) + n2 * 5.0 + np.sin(xx / T * 2 * math.pi * 2) * 0.8)
        crest = np.clip((wv - 0.55) / 0.45, 0, 1) ** 2 * (0.4 + 0.6 * n1)
        col = col + (np.array([255, 255, 255]) - col) * (crest[..., None] * 0.09)
        sp = np.clip((pnoise(T, T, 0.3, seed + 4) - 0.8) / 0.2, 0, 1)
        col = col + (255 - col) * (sp[..., None] * 0.18)
        # darker troughs
        col = col * (0.93 + 0.12 * n1[..., None])
    im = np.clip(col, 0, 255)
    # grid line (top and left edge) 2px with 1px soft
    lc = hexrgb('#46E0A8') if radar else ln
    la = 0.5 if radar else 0.55
    for i, a_ in ((0, la), (1, la * 0.45)):
        im[i, :, :] = im[i, :, :] * (1 - a_) + lc * a_
        im[:, i, :] = im[:, i, :] * (1 - a_) + lc * a_
    if radar:  # concentric faint rings at tile centre
        d = np.sqrt((xx - T / 2) ** 2 + (yy - T / 2) ** 2)
        ring = np.exp(-((d - 40) ** 2) / 2.0) * 0.12
        im = im * (1 - ring[..., None]) + hexrgb('#46E0A8') * ring[..., None]
    return Image.fromarray(im.astype(np.uint8)).convert('RGBA')

for i, t in enumerate(THEMES):
    save(water_tile(t, 10 + i), 'water', 'fleet_%s_112.png' % t)
    save(water_tile(t, 30 + i, radar=True), 'water', 'radar_%s_112.png' % t)

# ---------------- FX ----------------
def radial(S, fn):
    yy, xx = np.mgrid[0:S, 0:S].astype(float); c = (S - 1) / 2
    d = np.sqrt((xx - c) ** 2 + (yy - c) ** 2) / c
    return d, np.arctan2(yy - c, xx - c)

def fire_ramp(v):
    """v 0..1 -> RGBA fire colour (black-red-orange-yellow-white)"""
    stops = [(0.0, (60, 15, 5, 0)), (0.18, (190, 45, 10, 90)), (0.3, (235, 80, 15, 200)), (0.5, (255, 110, 20, 255)), (0.75, (255, 200, 70, 255)), (1.0, (255, 250, 220, 255))]
    out = np.zeros(v.shape + (4,))
    for (a, ca), (b, cb) in zip(stops, stops[1:]):
        m = (v >= a) & (v <= b)
        t = ((v - a) / (b - a))[..., None]
        out[m] = (np.array(ca) * (1 - t) + np.array(cb) * t)[m]
    return out

def explosion(S=192, N=10):
    frames = []
    nz = [pnoise(S, S, 0.07, 100 + i) for i in range(3)]
    for f in range(N):
        t = f / (N - 1)
        d, ang = radial(S, None)
        R = 0.25 + 0.6 * math.sin(t * math.pi * 0.6) ** 0.8 if t < 0.8 else 0.7
        n = nz[0] * 0.5 + nz[1] * 0.5
        dd = d + (n - 0.5) * 0.45
        life = 1 - t
        core = np.clip(1 - dd / max(R, 0.05), 0, 1) ** 0.75 * (1.5 - t * 1.1)
        fire = fire_ramp(np.clip(core, 0, 1))
        # smoke grows late
        sm_r = 0.25 + 0.7 * t
        smoke = np.clip(1 - (d + (nz[2] - 0.5) * 0.5) / sm_r, 0, 1) ** 1.3 * np.clip(t * 1.4 - 0.15, 0, 0.75) * (1 - np.clip((t - 0.8) * 5, 0, 1) * 0.6)
        rgba = np.zeros((S, S, 4))
        rgba[..., :3] = np.array([55, 52, 56]); rgba[..., 3] = smoke * 255
        a = fire[..., 3:4] / 255
        rgba[..., :3] = rgba[..., :3] * (1 - a) + fire[..., :3] * a
        rgba[..., 3] = np.maximum(rgba[..., 3], fire[..., 3])
        # shock ring early
        if t < 0.55:
            ring = np.exp(-((d - (0.15 + t * 1.3)) ** 2) / 0.004) * (1 - t / 0.55) * 0.7
            rgba[..., :3] = rgba[..., :3] * (1 - ring[..., None]) + 255 * ring[..., None]
            rgba[..., 3] = np.maximum(rgba[..., 3], ring * 255)
        im = Image.fromarray(np.clip(rgba, 0, 255).astype(np.uint8))
        # sparks
        dr = ImageDraw.Draw(im); r = np.random.default_rng(5)
        for k in range(18):
            a0 = r.uniform(0, 2 * math.pi); sp = r.uniform(0.5, 1.0)
            rr = (0.1 + t * sp * 0.95) * S / 2
            if t < 0.85:
                x = S / 2 + math.cos(a0) * rr; y = S / 2 + math.sin(a0) * rr
                dr.ellipse((x - 2, y - 2, x + 2, y + 2), fill=(255, 220, 120, int(255 * (1 - t))))
        frames.append(im)
    return frames

def splash(S=128, N=8):
    frames = []
    nzs = pnoise(S, S, 0.1, 55)
    for f in range(N):
        t = f / (N - 1)
        d, ang = radial(S, None)
        rgba = np.zeros((S, S, 4))
        # expanding foam rings
        for k, (r0, w) in enumerate(((0.15 + t * 0.7, 0.05), (0.05 + t * 0.45, 0.04))):
            ring = np.exp(-((d + (nzs - 0.5) * 0.05 - r0) ** 2) / (2 * w * w)) * (1 - t) ** 0.8
            rgba[..., :3] += 0
            rgba[..., 3] = np.maximum(rgba[..., 3], ring * 235)
        rgba[..., :3] = np.array([235, 247, 255])
        im = Image.fromarray(np.clip(rgba, 0, 255).astype(np.uint8))
        dr = ImageDraw.Draw(im)
        # water column / droplets
        h = math.sin(min(t * 1.6, 1) * math.pi) * (S * 0.30) * (1 - t * 0.4)
        r = np.random.default_rng(2)
        for k in range(14):
            a0 = r.uniform(0, 2 * math.pi); sp = r.uniform(0.4, 1)
            rr = (0.08 + t * sp * 0.6) * S / 2; lift = math.sin(t * math.pi) * sp * 14
            x = S / 2 + math.cos(a0) * rr; y = S / 2 + math.sin(a0) * rr * 0.9 - lift
            if t < 0.9:
                dr.ellipse((x - 2.5, y - 2.5, x + 2.5, y + 2.5), fill=(245, 252, 255, int(240 * (1 - t))))
        frames.append(im.filter(ImageFilter.GaussianBlur(0.6)))
    return frames

def smoke_fire(S=96, N=8):
    frames = []
    nzs = [pnoise(S, S, 0.08, 200 + i) for i in range(N)]
    for f in range(N):
        t = f / N
        yy, xx = np.mgrid[0:S, 0:S].astype(float)
        rgba = np.zeros((S, S, 4))
        # looping flame: noise scrolls upward; tapered flame body
        n = np.roll(pnoise(S, S, 0.06, 300), -int(t * S), axis=0)
        n2 = np.roll(pnoise(S, S, 0.12, 301), -int(2 * t * S) % S, axis=0)
        yv = (S * 0.92 - yy) / (S * 0.8)
        wid = np.clip((0.34 * np.clip(1 - yv, 0, 1) ** 0.8 + 0.05) * (0.7 + 0.6 * n2) + 0.02, 0.02, 1)
        body = np.clip(1 - np.abs((xx - S / 2) / (S / 2)) / wid, 0, 1)
        v = np.clip(body * (1 - yv * 0.9) * (0.55 + 0.9 * n) * (0.8 + 0.4 * n2), 0, 1) * (yv > 0) * (yv < 1.0)
        fire = fire_ramp(np.clip(v * 1.9, 0, 1)); fire[..., 3] *= np.clip(v * 6, 0, 1)
        im = Image.fromarray(np.clip(fire, 0, 255).astype(np.uint8))
        # smoke plume on top (scrolling, loops)
        sm = np.zeros((S, S, 4)); sm[..., :3] = (60, 58, 62)
        sy = np.roll(pnoise(S, S, 0.07, 310), -int(t * S) % S, axis=0)
        pl = np.clip(1 - np.abs((xx - S / 2 - (sy - 0.5) * 20) / (S * 0.32)), 0, 1) * np.clip((S * 0.55 - yy) / (S * 0.55), 0, 1)
        sm[..., 3] = np.clip(pl * (sy * 1.2) * 200, 0, 190)
        out = Image.alpha_composite(Image.fromarray(sm.astype(np.uint8)), im)
        frames.append(out)
    return frames

def strip(frames, name, folder='fx'):
    w, h = frames[0].size
    sh = Image.new('RGBA', (w * len(frames), h))
    for i, f in enumerate(frames): sh.paste(f, (i * w, 0))
    save(sh, folder, name)

strip(explosion(), 'hit_explosion_10x192.png')
strip(splash(), 'miss_splash_8x128.png')
strip(smoke_fire(), 'fire_smoke_8x96.png')

# radar sweep overlay: 512 square, beam rotates in Godot; beam points +x, trailing fade counter-clockwise; plus rings
S = 512
d, ang = radial(S, None)
a = (-ang) % (2 * math.pi)       # 0 at +x, increasing counter-clockwise on screen
sweep = np.clip(1 - a / 1.1, 0, 1) ** 2.2 * (d < 1)
img = np.zeros((S, S, 4)); img[..., :3] = (70, 255, 170)
img[..., 3] = sweep * 150
lead = np.exp(-(a ** 2) / 0.0008) * (d < 1); img[..., 3] = np.maximum(img[..., 3], lead * 230)
Image.fromarray(img.astype(np.uint8)).save(os.path.join(OUT, 'fx', 'radar_sweep_512.png'), optimize=True)
rings = np.zeros((S, S, 4)); rings[..., :3] = (70, 255, 170)
for r_ in (0.25, 0.5, 0.75, 0.98):
    rings[..., 3] = np.maximum(rings[..., 3], np.exp(-((d - r_) ** 2) / 0.00004) * 120)
xx_, yy_ = np.mgrid[0:S, 0:S]
rings[..., 3] = np.maximum(rings[..., 3], ((np.abs(xx_ - S / 2) < 1) | (np.abs(yy_ - S / 2) < 1)) * 70 * (d < 1))
Image.fromarray(rings.astype(np.uint8)).save(os.path.join(OUT, 'fx', 'radar_rings_512.png'), optimize=True)

# targeting reticle 128 (gold) with ring + corner brackets + crosshair, plus lock-on red variant
def reticle(col, S=128):
    ss = 4; W = S * ss
    im = Image.new('RGBA', (W, W), (0, 0, 0, 0)); dr = ImageDraw.Draw(im)
    c = W / 2
    # soft shadow first
    for pass_, (colr, wd, off) in enumerate((((0, 0, 0, 110), 11, 5), (col, 7, 0))):
        ox = off
        dr.ellipse((c - 38 * ss + ox, c - 38 * ss + ox, c + 38 * ss + ox, c + 38 * ss + ox), outline=colr, width=wd)
        for sx in (-1, 1):
            for sy in (-1, 1):
                x0, y0 = c + sx * 52 * ss + ox, c + sy * 52 * ss + ox
                dr.line((x0, y0, x0 - sx * 16 * ss, y0), fill=colr, width=wd)
                dr.line((x0, y0, x0, y0 - sy * 16 * ss), fill=colr, width=wd)
        for ang_ in (0, 90, 180, 270):
            a_ = math.radians(ang_); ux, uy = math.cos(a_), math.sin(a_)
            dr.line((c + ux * 26 * ss + ox, c + uy * 26 * ss + ox, c + ux * 50 * ss + ox, c + uy * 50 * ss + ox), fill=colr, width=wd)
        dr.ellipse((c - 3 * ss + ox, c - 3 * ss + ox, c + 3 * ss + ox, c + 3 * ss + ox), fill=colr)
    return im.resize((S, S), Image.LANCZOS)
save(reticle((255, 205, 70, 255)), 'fx', 'reticle_gold_128.png')
save(reticle((255, 80, 70, 255)), 'fx', 'reticle_lock_128.png')
print('done')
