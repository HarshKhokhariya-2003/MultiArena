"""Memory Match card textures (Pillow, procedural): back designs per collection + blank cream face. Output to scratch for Blender.
Usage: ~/.venvs/multiarena/bin/python casual2_mm_tex.py <scratch_dir>"""
import sys, os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

TW, TH = 600, 780   # texture px for a 3.0 x 3.9 BU card (200 px/BU)
COLL = {  # MmFaces.COLLECTIONS back_a / back_b
    'animals': ('7959CF', 'A98BF0'), 'fresh': ('39B87F', '7BE3B0'),
    'space': ('283A7A', '5B72D6'), 'vehicles': ('E5393B', 'FF8F8A')}
INK = (43, 27, 58)


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def diag_grad(c0, c1, w=TW, h=TH):
    yy, xx = np.mgrid[0:h, 0:w]
    t = np.clip((xx / w * 0.5 + yy / h * 0.5), 0, 1)[..., None]
    return Image.fromarray((np.array(c0)[None, None] * (1 - t) + np.array(c1)[None, None] * t).astype(np.uint8), 'RGB')


def emblem(d, kind, cx, cy, R, col, ink, S):
    if kind == 'animals':   # paw print
        d.ellipse((cx - .52 * R, cy - .02 * R, cx + .52 * R, cy + .62 * R), fill=col, outline=ink, width=int(3 * S))
        for dx, dy, rr in ((-.62, -.2, .22), (-.24, -.58, .24), (.24, -.58, .24), (.62, -.2, .22)):
            d.ellipse((cx + (dx - rr) * R, cy + (dy - rr * 1.2) * R, cx + (dx + rr) * R, cy + (dy + rr * 1.2) * R), fill=col, outline=ink, width=int(3 * S))
    elif kind == 'fresh':   # two leaves on a stem
        def leaf(bx, by, ang, L, Wd):
            pts = []
            for i in range(25):
                t = i / 24
                pts.append((t * L, math.sin(t * math.pi) * Wd * (1 - .25 * t)))
            pts += [(x, -y) for x, y in reversed(pts)]
            ca, sa = math.cos(ang), math.sin(ang)
            P = [(bx + x * ca - y * sa, by + x * sa + y * ca) for x, y in pts]
            d.polygon(P, fill=col)
            d.line(P + [P[0]], fill=ink, width=int(3 * S), joint='curve')
            d.line((bx, by, bx + L * .92 * ca, by + L * .92 * sa), fill=ink, width=int(3 * S))
        d.line((cx, cy + .85 * R, cx, cy + .05 * R), fill=ink, width=int(6 * S))
        leaf(cx, cy + .1 * R, -math.radians(145), 1.15 * R, .42 * R)
        leaf(cx, cy + .25 * R, -math.radians(35), 1.0 * R, .38 * R)
    elif kind == 'space':   # ringed planet
        d.arc((cx - 1.05 * R, cy - .32 * R, cx + 1.05 * R, cy + .32 * R), 180, 360, fill=ink, width=int(11 * S))
        d.arc((cx - 1.05 * R, cy - .32 * R, cx + 1.05 * R, cy + .32 * R), 180, 360, fill=col, width=int(6 * S))
        d.ellipse((cx - .62 * R, cy - .62 * R, cx + .62 * R, cy + .62 * R), fill=col, outline=ink, width=int(3 * S))
        d.arc((cx - 1.05 * R, cy - .32 * R, cx + 1.05 * R, cy + .32 * R), 0, 180, fill=ink, width=int(11 * S))
        d.arc((cx - 1.05 * R, cy - .32 * R, cx + 1.05 * R, cy + .32 * R), 0, 180, fill=col, width=int(6 * S))
    else:                   # wheel
        d.ellipse((cx - R * .95, cy - R * .95, cx + R * .95, cy + R * .95), fill=ink)
        d.ellipse((cx - R * .78, cy - R * .78, cx + R * .78, cy + R * .78), fill=col)
        for k in range(6):
            a = k * math.pi / 3
            d.line((cx, cy, cx + math.cos(a) * R * .78, cy + math.sin(a) * R * .78), fill=ink, width=int(5 * S))
        d.ellipse((cx - R * .78, cy - R * .78, cx + R * .78, cy + R * .78), outline=ink, width=int(4 * S))
        d.ellipse((cx - R * .3, cy - R * .3, cx + R * .3, cy + R * .3), fill=ink)
        d.ellipse((cx - R * .16, cy - R * .16, cx + R * .16, cy + R * .16), fill=col)


def back(kind, ca, cb):
    S = 2
    a, b = rgb(ca), rgb(cb)
    W, H = TW * S, TH * S
    im = diag_grad(lerp(a, (255, 255, 255), .10), lerp(a, (0, 0, 0), .28), W, H)
    d = ImageDraw.Draw(im, 'RGBA')
    m = 46 * S
    # outer border: light band, dark keyline, inner field
    d.rounded_rectangle((m * .45, m * .45, W - m * .45, H - m * .45), 38 * S, outline=b + (255,), width=int(9 * S))
    d.rounded_rectangle((m, m, W - m, H - m), 28 * S, outline=INK + (255,), width=int(5 * S))
    inner = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    di = ImageDraw.Draw(inner, 'RGBA')
    step = 56 * S
    for gy in range(-2, H // step + 3):
        for gx in range(-2, W // step + 3):
            cx, cy = gx * step + (step // 2 if gy % 2 else 0), gy * step * .9
            q = step * .26
            di.polygon([(cx, cy - q), (cx + q, cy), (cx, cy + q), (cx - q, cy)], fill=b + (70,))
    mask = Image.new('L', (W, H), 0)
    ImageDraw.Draw(mask).rounded_rectangle((m + 10 * S, m + 10 * S, W - m - 10 * S, H - m - 10 * S), 22 * S, fill=255)
    inner.putalpha(Image.fromarray(np.minimum(np.asarray(inner.getchannel('A')), np.asarray(mask))))
    im.paste(inner, (0, 0), inner)
    d = ImageDraw.Draw(im, 'RGBA')
    cx, cy = W // 2, H // 2
    # medallion
    for r, col, w in ((205, INK + (255,), 0), (194, lerp(a, (0, 0, 0), .25) + (255,), 0), (176, b + (255,), 0), (160, lerp(a, (255, 255, 255), .08) + (255,), 0)):
        d.ellipse((cx - r * S, cy - r * S, cx + r * S, cy + r * S), fill=col)
    d.ellipse((cx - 166 * S, cy - 166 * S, cx + 166 * S, cy + 166 * S), outline=INK + (140,), width=int(3 * S))
    emblem(d, kind, cx, cy, 98 * S, b, INK + (255,), S)
    # corner diamonds
    for ox, oy in ((1, 1), (-1, 1), (1, -1), (-1, -1)):
        x = cx + ox * (W / 2 - 110 * S)
        y = cy + oy * (H / 2 - 110 * S)
        q = 22 * S
        d.polygon([(x, y - q), (x + q, y), (x, y + q), (x - q, y)], fill=b + (255,), outline=INK + (255,))
    # soft paper grain
    n = np.random.RandomState(3).rand(H // 2, W // 2)
    g = Image.fromarray((n * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)
    g = np.asarray(g, float)[..., None] / 255
    arr = np.asarray(im.convert('RGB'), float) * (0.97 + 0.06 * g)
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGB').resize((TW, TH), Image.LANCZOS)


def blank():
    S = 2
    W, H = TW * S, TH * S
    cream = (251, 243, 223)
    im = diag_grad((255, 252, 240), (238, 226, 196), W, H)
    d = ImageDraw.Draw(im, 'RGBA')
    m = 40 * S
    d.rounded_rectangle((m, m, W - m, H - m), 30 * S, fill=(255, 255, 255, 60), outline=(200, 180, 140, 150), width=int(3 * S))
    d.rounded_rectangle((m + 8 * S, m + 8 * S, W - m - 8 * S, H - m - 8 * S), 24 * S, outline=(255, 255, 255, 140), width=int(3 * S))
    for ox, oy in ((1, 1), (-1, 1), (1, -1), (-1, -1)):
        x = W / 2 + ox * (W / 2 - 78 * S)
        y = H / 2 + oy * (H / 2 - 78 * S)
        q = 11 * S
        d.polygon([(x, y - q), (x + q, y), (x, y + q), (x - q, y)], fill=(200, 175, 120, 160))
    n = np.random.RandomState(4).rand(H // 2, W // 2)
    g = np.asarray(Image.fromarray((n * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC), float)[..., None] / 255
    arr = np.asarray(im.convert('RGB'), float) * (0.975 + 0.05 * g)
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGB').resize((TW, TH), Image.LANCZOS)


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for k, (ca, cb) in COLL.items():
        back(k, ca, cb).save(f'{out}/tex_back_{k}.png')
    blank().save(f'{out}/tex_blank.png')
