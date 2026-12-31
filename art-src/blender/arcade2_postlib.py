"""PIL/NumPy helpers for arcade2 post-processing."""
import os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(os.path.join(HERE, '..', '..', 'multiarena-godot', 'assets', 'sprites', 'arcade2'))
SCR = '/private/tmp/claude-501/s/955192614905/scratchpad/a2'
FONT = os.path.abspath(os.path.join(HERE, '..', '..', 'multiarena-godot', 'assets', 'fonts', 'BarlowCondensed-ExtraBold.ttf'))


def hexa(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float)


def save(im, game, name):
    p = os.path.join(OUT, game, name)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    im.save(p, optimize=True)
    return p


def down(im, size):
    return im.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')


def tile_noise(n, sigma, seed, octaves=1):
    """Seamlessly tileable gaussian noise in 0..1 (n x n)."""
    rng = np.random.default_rng(seed)
    acc = np.zeros((n, n))
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        a = rng.random((n, n)).astype(np.float32)
        im = Image.fromarray((a * 255).astype(np.uint8))
        big = Image.new('L', (n * 3, n * 3))
        for i in range(3):
            for j in range(3):
                big.paste(im, (i * n, j * n))
        s = sigma / (2 ** o)
        big = big.filter(ImageFilter.GaussianBlur(max(s, 0.4)))
        c = np.asarray(big.crop((n, n, 2 * n, 2 * n)), float)
        c = (c - c.min()) / (c.max() - c.min() + 1e-9)
        acc += c * amp
        tot += amp
        amp *= 0.5
    return acc / tot


def rr_mask(size, rect, r, ss=3):
    w, h = size
    m = Image.new('L', (w * ss, h * ss), 0)
    ImageDraw.Draw(m).rounded_rectangle([v * ss for v in rect], r * ss, fill=255)
    return m.resize((w, h), Image.LANCZOS)


def glow_blob(size, draw_fn, blur, color, strength=1.0):
    m = Image.new('L', size, 0)
    draw_fn(ImageDraw.Draw(m))
    m = m.filter(ImageFilter.GaussianBlur(blur))
    a = np.asarray(m, float) / 255 * strength
    arr = np.zeros((size[1], size[0], 4), np.uint8)
    arr[..., :3] = color
    arr[..., 3] = np.clip(a * 255, 0, 255)
    return Image.fromarray(arr, 'RGBA')


def font(sz):
    return ImageFont.truetype(FONT, sz)


def shade(rgb, k):
    return tuple(int(max(0, min(255, c * k))) for c in rgb)
