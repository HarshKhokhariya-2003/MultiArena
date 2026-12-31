"""Procedural material / lighting library for the boards2 board textures (NumPy + Pillow, no third-party assets).
Everything is float32, images are HxWx3 in 0..1, heights are in pixel units. Lighting comes from the upper left."""
import numpy as np
from PIL import Image, ImageDraw


def hexa(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)], np.float32)


def lerp(a, b, t):
    return a + (b - a) * t


# ---------------------------------------------------------------- filters / noise
def blur(a, sx, sy=None):
    """Gaussian blur through the FFT (periodic borders). Works on HxW arrays."""
    sy = sx if sy is None else sy
    h, w = a.shape
    fy = np.fft.fftfreq(h)[:, None]
    fx = np.fft.rfftfreq(w)[None, :]
    k = np.exp(-2.0 * np.pi ** 2 * ((sx * fx) ** 2 + (sy * fy) ** 2))
    return np.fft.irfft2(np.fft.rfft2(a) * k, s=(h, w)).astype(np.float32)


def noise(h, w, seed, sx, sy=None):
    """Smooth noise with roughly unit variance; sx / sy are the feature sizes in pixels along x / y."""
    rng = np.random.RandomState(seed)
    n = rng.randn(h, w).astype(np.float32)
    n = blur(n, sx * 0.45, (sx if sy is None else sy) * 0.45)
    return n / (n.std() + 1e-6)


def fbm(h, w, seed, s, octaves=4, ay=1.0):
    out = np.zeros((h, w), np.float32)
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        out += noise(h, w, seed + o * 17, s / 2 ** o, s / 2 ** o * ay) * amp
        tot += amp
        amp *= 0.55
    return out / tot


def smooth(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- masks
def rrect_mask(n_w, n_h, x0, y0, x1, y1, r, ss=3):
    im = Image.new('L', (n_w * ss, n_h * ss), 0)
    ImageDraw.Draw(im).rounded_rectangle([x0 * ss, y0 * ss, x1 * ss - 1, y1 * ss - 1], radius=r * ss, fill=255)
    return np.asarray(im.resize((n_w, n_h), Image.LANCZOS), np.float32) / 255.0


def draw_mask(n_w, n_h, fn, ss=3):
    """fn(draw, ss) draws white shapes on a black (n_w*ss x n_h*ss) canvas; returns the downsampled 0..1 mask."""
    im = Image.new('L', (n_w * ss, n_h * ss), 0)
    fn(ImageDraw.Draw(im), ss)
    return np.asarray(im.resize((n_w, n_h), Image.LANCZOS), np.float32) / 255.0


def lines_mask(n_w, n_h, segs, width, ss=3, cap=True):
    def f(d, s):
        for (x0, y0, x1, y1) in segs:
            d.line([x0 * s, y0 * s, x1 * s, y1 * s], fill=255, width=max(1, int(round(width * s))))
            if cap:
                r = width * s / 2
                for (x, y) in ((x0, y0), (x1, y1)):
                    d.ellipse([x * s - r, y * s - r, x * s + r, y * s + r], fill=255)
    return draw_mask(n_w, n_h, f, ss)


def dots_mask(n_w, n_h, pts, r, ss=3):
    def f(d, s):
        for (x, y) in pts:
            d.ellipse([(x - r) * s, (y - r) * s, (x + r) * s, (y + r) * s], fill=255)
    return draw_mask(n_w, n_h, f, ss)


# ---------------------------------------------------------------- materials: return (albedo, height, spec)
def wood(h, w, seed, light, dark, period=64.0, vertical=False, warp=18.0, gloss=0.35):
    if vertical:
        a, hh, sp = wood(w, h, seed, light, dark, period, False, warp, gloss)
        return a.transpose(1, 0, 2), hh.T, sp.T
    light, dark = hexa(light), hexa(dark)
    y = np.arange(h, dtype=np.float32)[:, None] * np.ones((1, w), np.float32)
    nl = noise(h, w, seed, 260, 90)
    ring = 0.5 + 0.5 * np.sin(2 * np.pi * (y + warp * nl * 3.0) / period)
    ring = ring ** 1.5
    streak = noise(h, w, seed + 3, 150, 6.0)
    fine = noise(h, w, seed + 5, 60, 2.2)
    pores = smooth(noise(h, w, seed + 7, 18, 1.4), 1.5, 2.6)
    t = np.clip(0.50 + 0.30 * (ring - 0.5) * 2 + 0.08 * streak + 0.025 * fine, 0, 1)
    t = np.clip(t - 0.07 * pores, 0, 1)
    alb = lerp(dark, light, t[..., None] ** 0.9)
    height = 0.10 * fine + 0.10 * streak - 0.35 * pores
    return alb.astype(np.float32), height.astype(np.float32), np.full((h, w), gloss, np.float32)


def bamboo(h, w, seed, light, dark, strip=128):
    light, dark = hexa(light), hexa(dark)
    x = np.arange(w)[None, :] * np.ones((h, 1))
    idx = (x // strip).astype(int)
    rng = np.random.RandomState(seed)
    off = rng.uniform(-0.12, 0.12, idx.max() + 1)[idx]
    streak = noise(h, w, seed + 1, 5.0, 150)
    fine = noise(h, w, seed + 2, 2.5, 40)
    t = np.clip(0.58 + off + 0.035 * streak + 0.015 * fine, 0, 1)
    alb = lerp(dark, light, t[..., None])
    seam = np.abs((x % strip) - 0.5)
    sm = np.exp(-(np.minimum(x % strip, strip - (x % strip)) / 1.6) ** 2)
    height = -2.0 * sm + 0.06 * streak
    alb = alb * (1 - 0.35 * sm)[..., None]
    # nodes (nodal rings) in each strip
    nodes = np.zeros((h, w), np.float32)
    for i in range(idx.max() + 1):
        yy = rng.uniform(0, 280)
        while yy < h:
            nodes[int(yy):int(yy) + 6, i * strip:(i + 1) * strip] = 1.0
            yy += rng.uniform(260, 340)
    nodes = blur(nodes, 1.2, 2.0)
    alb = alb * (1 - 0.14 * nodes)[..., None]
    height = height - 0.6 * nodes
    return alb.astype(np.float32), height.astype(np.float32), np.full((h, w), 0.3, np.float32)


def marble(h, w, seed, base, vein, vein_amp=0.8, scale=1.0, cloud=0.05, gloss=0.8):
    base, vein = hexa(base), hexa(vein)
    X, Y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    turb = fbm(h, w, seed, 230 * scale, 5)
    turb2 = fbm(h, w, seed + 40, 120 * scale, 4)
    reg1 = smooth(fbm(h, w, seed + 9, 300 * scale, 3), -0.9, 0.8)
    reg2 = smooth(fbm(h, w, seed + 11, 240 * scale, 3), -0.6, 0.9)
    u1 = (X * 0.62 + Y * 0.78) / (330 * scale)
    u2 = (X * 0.93 - Y * 0.37) / (190 * scale)
    v1 = np.abs(np.sin(np.pi * (u1 + turb * 0.55)))
    v2 = np.abs(np.sin(np.pi * (u2 + turb2 * 0.35 + 0.3)))
    m = np.exp(-(v1 / 0.035) ** 2) * 0.9 * reg1 + np.exp(-(v2 / 0.022) ** 2) * 0.55 * reg2 + np.exp(-(v1 / 0.22) ** 2) * 0.16 * reg1
    m = np.clip(m * vein_amp, 0, 1)
    cl = fbm(h, w, seed + 21, 180 * scale, 4)
    alb = base[None, None] * (1 + cloud * cl[..., None])
    alb = lerp(alb, vein[None, None] * (1 + 0.1 * turb2[..., None]), m[..., None])
    return np.clip(alb, 0, 1).astype(np.float32), (0.15 * turb2).astype(np.float32), np.full((h, w), gloss, np.float32)


def brushed(h, w, seed, base, amp=0.07, vertical=False, gloss=0.8):
    if vertical:
        a, hh, sp = brushed(w, h, seed, base, amp, False, gloss)
        return a.transpose(1, 0, 2), hh.T, sp.T
    base = hexa(base)
    s1 = noise(h, w, seed, 260, 1.6)
    s2 = noise(h, w, seed + 1, 80, 1.2)
    t = 1 + amp * 0.65 * (0.7 * s1 + 0.5 * s2)
    return np.clip(base[None, None] * t[..., None], 0, 1).astype(np.float32), (0.25 * s2).astype(np.float32), np.full((h, w), gloss, np.float32)


def plastic(h, w, seed, base, var=0.02, gloss=1.0):
    base = hexa(base)
    n = fbm(h, w, seed, 300, 3)
    t = 1 + var * n
    return np.clip(base[None, None] * t[..., None], 0, 1).astype(np.float32), np.zeros((h, w), np.float32), np.full((h, w), gloss, np.float32)


def chalkboard(h, w, seed, base):
    base = hexa(base)
    smudge = fbm(h, w, seed, 90, 4)
    diag = noise(h, w, seed + 3, 220, 40)
    dust = smooth(noise(h, w, seed + 5, 3, 3), 1.4, 2.6)
    t = 1 + 0.10 * smudge + 0.07 * diag
    alb = base[None, None] * t[..., None] + 0.05 * dust[..., None]
    return np.clip(alb, 0, 1).astype(np.float32), (0.5 * dust).astype(np.float32), np.full((h, w), 0.05, np.float32)


def neon_base(h, w, seed, base):
    base = hexa(base)
    n = fbm(h, w, seed, 200, 3)
    X, Y = np.meshgrid(np.linspace(-1, 1, w), np.linspace(-1, 1, h))
    vig = 1 - 0.35 * (X ** 2 + Y ** 2) * 0.5
    alb = base[None, None] * (1 + 0.10 * n[..., None]) * vig[..., None] * 1.15
    return np.clip(alb, 0, 1).astype(np.float32), np.zeros((h, w), np.float32), np.full((h, w), 0.5, np.float32)


def sand(h, w, seed, base, rake=1.0):
    base = hexa(base)
    grain = noise(h, w, seed, 1.1, 1.1)
    cloud = fbm(h, w, seed + 1, 160, 4)
    y = np.arange(h, dtype=np.float32)[:, None] * np.ones((1, w), np.float32)
    x = np.arange(w, dtype=np.float32)[None, :] * np.ones((h, 1), np.float32)
    wob = 14 * noise(h, w, seed + 2, 320, 200)
    rk = np.sin((y + wob) * 2 * np.pi / 26.0)
    height = rake * 0.55 * rk + 0.10 * grain
    alb = base[None, None] * (1 + 0.015 * grain[..., None] + 0.04 * cloud[..., None])
    return np.clip(alb, 0, 1).astype(np.float32), height.astype(np.float32), np.full((h, w), 0.08, np.float32)


def flat(h, w, base):
    return np.broadcast_to(hexa(base), (h, w, 3)).copy(), np.zeros((h, w), np.float32), np.zeros((h, w), np.float32)


# ---------------------------------------------------------------- lighting
L = np.array([-0.52, -0.62, 0.60], np.float32)
L /= np.linalg.norm(L)
V = np.array([0, 0, 1], np.float32)
Hh = (L + V) / np.linalg.norm(L + V)


def light(alb, hgt, spec, relief=1.0, shin=36.0, spec_col=(1, 1, 1), ao=0.45, ao_r=5.0, ao_depth=3.0, gain=1.0):
    gy, gx = np.gradient(hgt * relief)
    nz = 1.0 / np.sqrt(gx * gx + gy * gy + 1.0)
    nx, ny = -gx * nz, -gy * nz
    d = np.clip((nx * L[0] + ny * L[1] + nz * L[2]) / L[2], 0.0, 2.4)
    occ = 1.0 - ao * np.clip((blur(hgt, ao_r) - hgt) / ao_depth, 0, 1)
    s = np.clip(nx * Hh[0] + ny * Hh[1] + nz * Hh[2], 0, 1) ** shin
    # flat surfaces give s = Hh.z ** shin (a constant); remove it so only relief produces glints
    s = np.clip(s - Hh[2] ** shin, 0, 1) * 6.0
    out = alb * (d * occ * gain)[..., None] + np.asarray(spec_col, np.float32)[None, None] * (s * spec)[..., None] * 0.55
    return np.clip(out, 0, 1)


def sheen(h, w, strength=0.07, pos=0.35, width=0.12, angle=0.8):
    """Broad diagonal reflection band that sells a glossy / lacquered plate."""
    X, Y = np.meshgrid(np.linspace(0, 1, w), np.linspace(0, 1, h))
    t = (X * np.cos(angle) + Y * np.sin(angle)) / (np.cos(angle) + np.sin(angle))
    return strength * (np.exp(-((t - pos) / width) ** 2) + 0.45 * np.exp(-((t - pos - 0.22) / (width * 0.5)) ** 2))


def dither(a, seed=1):
    rng = np.random.RandomState(seed)
    return np.clip(a + (rng.rand(*a.shape) - 0.5) / 255.0, 0, 1)


def to_img(rgb, alpha=None):
    rgb = (np.clip(dither(rgb), 0, 1) * 255 + 0.5).astype(np.uint8)
    if alpha is None:
        return Image.fromarray(rgb, 'RGB')
    return Image.fromarray(np.dstack([rgb, (np.clip(alpha, 0, 1) * 255 + 0.5).astype(np.uint8)]), 'RGBA')
