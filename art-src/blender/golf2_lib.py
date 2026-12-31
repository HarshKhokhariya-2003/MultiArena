"""Mini Golf 2 shared Pillow/numpy helpers (procedural, seamless). Used by golf2_tiles.py, golf2_fx.py."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import os, math

OUT = "/Users/harshkhokhariya/Desktop/MultiArena/multiarena-godot/assets/sprites/golf2"

COURSES = {
    "garden":  dict(a="#79C84A", b="#5FB63E", wall="#C58B52", wall2="#8E5C30", acc="#FF8FB1"),
    "pine":    dict(a="#4C9A52", b="#2F7A3C", wall="#8B5E34", wall2="#5A3B1E", acc="#C8E26A"),
    "tropical":dict(a="#53C77B", b="#33AE66", wall="#D9A15E", wall2="#A87136", acc="#FF6B8A"),
    "desert":  dict(a="#D9A85B", b="#C48C3E", wall="#B5653A", wall2="#7E3F22", acc="#6DBB6A"),
    "snow":    dict(a="#E9F3FA", b="#CFE3F1", wall="#F5FAFF", wall2="#9DB7CC", acc="#5BA4E6"),
    "temple":  dict(a="#A39A86", b="#8C8370", wall="#6E6556", wall2="#463F34", acc="#E7B84A"),
    "neon":    dict(a="#1F2A5C", b="#17204A", wall="#2C3B8F", wall2="#121A44", acc="#33F0FF"),
    "sky":     dict(a="#7ED36B", b="#5BBE5B", wall="#CFE3F2", wall2="#8FB0CB", acc="#FFD166"),
}


def hx(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)])


def pn(w, h, sx, sy=None, seed=0):
    """Periodic (tileable) smooth noise in 0..1 via FFT low-pass; sigma in pixels."""
    sy = sx if sy is None else sy
    rng = np.random.default_rng(seed)
    f = np.fft.fft2(rng.standard_normal((h, w)))
    fy = np.fft.fftfreq(h)[:, None]
    fx = np.fft.fftfreq(w)[None, :]
    g = np.exp(-2 * math.pi ** 2 * ((sx * fx) ** 2 + (sy * fy) ** 2))
    n = np.real(np.fft.ifft2(f * g))
    n = (n - n.mean()) / (n.std() + 1e-9)
    return np.clip(0.5 + n * 0.22, 0, 1)


def fbm(w, h, base, seed=0, octaves=4, sy=None, gain=0.55):
    tot = np.zeros((h, w)); amp = 1.0; s = 0
    for o in range(octaves):
        sig = max(0.6, base / (2 ** o))
        tot += amp * (pn(w, h, sig, None if sy is None else max(0.6, sy / (2 ** o)), seed + o * 17) - 0.5)
        s += amp; amp *= gain
    return np.clip(0.5 + tot / s * 1.8, 0, 1)


def mix(a, b, t):
    t = np.asarray(t)
    if t.ndim == 2:
        t = t[..., None]
    return a * (1 - t) + b * t


def to_img(arr, alpha=None):
    a = np.clip(arr, 0, 1)
    if alpha is None:
        alpha = np.ones(a.shape[:2])
    rgba = np.dstack([a, np.clip(alpha, 0, 1)])
    return Image.fromarray((rgba * 255 + 0.5).astype(np.uint8), 'RGBA')


def save(img, rel):
    p = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    img.save(p, optimize=True)
    return p


def bevel(arr, b=3, top=0.18, bot=0.28, left=0.0, right=0.0, hv=True, full=False):
    """Light from upper-left: lighten top/left edge, darken bottom/right edge."""
    h, w = arr.shape[:2]
    out = arr.copy()
    ys = np.arange(h)[:, None] * np.ones((1, w)); xs = np.ones((h, 1)) * np.arange(w)[None, :]
    t = np.clip(1 - ys / b, 0, 1) ** 1.3
    d = np.clip(1 - (h - 1 - ys) / b, 0, 1) ** 1.3
    k = 1 + top * t - bot * d
    if full:
        l = np.clip(1 - xs / b, 0, 1) ** 1.3
        r = np.clip(1 - (w - 1 - xs) / b, 0, 1) ** 1.3
        k = k + (top * 0.7) * l - (bot * 0.7) * r
    return out * k[..., None]


def wrap_ellipses(img, items, w):
    """items: (cx,cy,rx,ry,color,alpha) drawn with horizontal wrap for seamlessness."""
    d = ImageDraw.Draw(img, 'RGBA')
    for (cx, cy, rx, ry, col, al) in items:
        for ox in (-w, 0, w):
            d.ellipse([cx + ox - rx, cy - ry, cx + ox + rx, cy + ry], fill=(*[int(c * 255) for c in col], int(al * 255)))


def checker_alpha_preview(path_list, out, cols=6, cell=200, bg=(70, 70, 80)):
    ims = []
    for p in path_list:
        im = Image.open(p).convert('RGBA')
        im.thumbnail((cell - 8, cell - 8), Image.LANCZOS)
        ims.append((os.path.basename(p), im))
    rows = (len(ims) + cols - 1) // cols
    sheet = Image.new('RGBA', (cols * cell, rows * cell), (*bg, 255))
    dr = ImageDraw.Draw(sheet)
    for i, (n, im) in enumerate(ims):
        x = (i % cols) * cell + 4; y = (i // cols) * cell + 4
        sheet.alpha_composite(im, (x, y))
        dr.text((x, y + cell - 18), n[:28], fill=(255, 255, 255, 255))
    sheet.convert('RGB').save(out)
