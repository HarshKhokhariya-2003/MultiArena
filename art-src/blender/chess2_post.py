"""Chess 2 post-processing (Pillow + NumPy). Run: ~/.venvs/multiarena/bin/python chess2_post.py [pieces boards fx]
pieces: reads Blender renders (256x320) from SCRATCH/r, writes atlases + 64px icons.
boards/fx: fully procedural. Output: multiarena-godot/assets/sprites/chess2/"""
import os, sys, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(os.path.join(HERE, '..', '..', 'multiarena-godot', 'assets', 'sprites', 'chess2'))
SCR = '/private/tmp/claude-501/s/955192614905/scratchpad/chess2/r'
STYLES = ['staunton', 'wooden', 'metallic', 'marble', 'medieval', 'crystal']
TYPES = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn']
THEMES = {  # from ChessData.THEMES
    'walnut': dict(frame='#5E3720', frame2='#8A5632', light='#EBCB97', dark='#A9703E', ink='#F3DFB8'),
    'marble': dict(frame='#B8923A', frame2='#E3C46A', light='#F1EEE8', dark='#4B4B55', ink='#F6E7B0'),
    'championship': dict(frame='#2C4435', frame2='#3E5C48', light='#EEEED2', dark='#769656', ink='#EEEED2'),
    'glass': dict(frame='#8FB0CC', frame2='#BFD6EA', light='#DCEBF7', dark='#6E97BB', ink='#EAF4FC'),
    'kingdom': dict(frame='#5A5349', frame2='#7C7468', light='#CFC6B2', dark='#6C6556', ink='#E9DFC6'),
    'neon': dict(frame='#1B1640', frame2='#2A2358', light='#3A3A66', dark='#14142B', ink='#7DF9FF'),
}
os.makedirs(OUT, exist_ok=True)


def hexa(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float)


def save(im, name, **kw):
    p = os.path.join(OUT, name)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    im.save(p, optimize=True, **kw)
    return p


def down(im, size):
    return im.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')


# ---------------------------------------------------------------- pieces
def pieces():
    for st in STYLES:
        atlas = Image.new('RGBA', (768, 320))
        for r, c in enumerate('wb'):
            for i, t in enumerate(TYPES):
                im = down(Image.open(f'{SCR}/{st}_{c}_{t}.png'), (128, 160))
                atlas.paste(im, (128 * i, 160 * r))
                bb = im.getbbox()
                cr = im.crop(bb)
                s = 58.0 / max(cr.size)
                cr = cr.resize((max(1, round(cr.width * s)), max(1, round(cr.height * s))), Image.LANCZOS)
                ic = Image.new('RGBA', (64, 64))
                ic.paste(cr, ((64 - cr.width) // 2, 61 - cr.height), cr)
                save(ic, f'icons/{st}/{c}_{t}.png')
        save(atlas, f'pieces_{st}.png')
    # soft contact shadow (anchor-aligned): 128x64, centre = base anchor
    yy, xx = np.mgrid[0:64, 0:128]
    r = np.sqrt(((xx - 63.5) / 50) ** 2 + ((yy - 31.5) / 17) ** 2)
    a = np.clip(1 - r, 0, 1) ** 1.5
    sh = np.zeros((64, 128, 4), np.uint8)
    sh[..., 3] = (a * 150).astype(np.uint8)
    save(Image.fromarray(sh), 'piece_shadow.png')


# ---------------------------------------------------------------- noise
def noise(n, seed, scale=8, oct=4, persist=.5):
    rng = np.random.RandomState(seed)
    out = np.zeros((n, n))
    amp, tot = 1.0, 0
    for o in range(oct):
        g = max(2, int(scale * 2 ** o))
        a = rng.rand(g, g).astype(np.float32)
        im = Image.fromarray((a * 255).astype(np.uint8)).resize((n, n), Image.BICUBIC)
        out += np.asarray(im, float) / 255 * amp
        tot += amp
        amp *= persist
    return out / tot


def sq_wood(n, seed, col, vertical):
    yy, xx = np.mgrid[0:n, 0:n] / n
    u = xx if vertical else yy          # across the grain
    rng = np.random.RandomState(seed)
    # low frequency warp that varies mostly along the grain
    wa = noise(n, seed, 2, 3, .5)
    wa = wa.T if vertical else wa
    warp = (wa - .5) * .35
    phase = rng.rand() * 6.28
    rings = np.sin((u * 7.0 + warp + noise(n, seed + 3, 2, 2)[:, :] * .0) * math.pi * 2 + phase)
    # streaky fibre: noise stretched along the grain
    fib = noise(n, seed + 5, 4, 1)
    f = Image.fromarray((np.random.RandomState(seed + 9).rand(n // 2, 48) * 255).astype(np.uint8)).resize((n, n), Image.BICUBIC)
    f = np.asarray(f, float) / 255
    f = f.T if vertical else f
    g = (rings * .5 + .5) ** 1.3
    k = .84 + .20 * g + .16 * (f - .5) + .08 * (fib - .5)
    return col[None, None, :] * k[..., None]


def sq_marble(n, seed, col, vein):
    yy, xx = np.mgrid[0:n, 0:n] / n
    t = noise(n, seed, 3, 3, .4)
    d = np.abs(np.sin((xx * 1.6 + yy * 1.1 + t * 2.6) * math.pi * 1.5))
    v = np.clip(1 - d / .05, 0, 1) ** 1.5 * .8
    v2 = np.clip(1 - np.abs(np.sin((xx * .9 - yy * 1.7 + noise(n, seed + 5, 3, 3, .4) * 2.2) * math.pi * 2)) / .035, 0, 1) * .4
    cloud = (noise(n, seed + 9, 3, 3) - .5) * .10
    k = col[None, None, :] * (1 + cloud[..., None])
    vv = np.clip(v + v2, 0, 1)[..., None]
    return k * (1 - vv) + vein[None, None, :] * vv


def sq_stone(n, seed, col):
    c = noise(n, seed, 6, 5)
    g = noise(n, seed + 2, 40, 2)
    ridge = np.abs(noise(n, seed + 4, 4, 4) - .5)
    crack = np.clip(1 - ridge / .012, 0, 1) * .45
    k = (.78 + .4 * c + .08 * (g - .5))
    out = col[None, None, :] * k[..., None]
    return out * (1 - crack[..., None])


def sq_flat(n, seed, col):
    g = noise(n, seed, 60, 2)
    return col[None, None, :] * (.96 + .08 * g[..., None])


def sq_glass(n, seed, col):
    yy, xx = np.mgrid[0:n, 0:n] / n
    sheen = np.clip(1 - np.abs((xx + yy) - .55) * 3.2, 0, 1) * .22
    base = col[None, None, :] * (1.06 - .22 * yy[..., None])
    out = base + 255 * sheen[..., None] * .55
    return out + (noise(n, seed, 50, 2)[..., None] - .5) * 6


def sq_neon(n, seed, col, ink):
    base = col[None, None, :] * (.9 + .2 * noise(n, seed, 6, 3)[..., None])
    yy, xx = np.mgrid[0:n, 0:n]
    e = np.minimum(np.minimum(xx, n - 1 - xx), np.minimum(yy, n - 1 - yy)).astype(float)
    glow = np.exp(-e / (n * .035)) * .5 + (e < 2) * .45
    return base + ink[None, None, :] * glow[..., None] * .55


def bevel(a, hi=.10, lo=.14):
    n = a.shape[0]
    w = max(1, n // 48)
    a = a.copy()
    a[:w, :, :] *= 1 + hi
    a[:, :w, :] *= 1 + hi
    a[-w:, :, :] *= 1 - lo
    a[:, -w:, :] *= 1 - lo
    return a


def square(theme, dark, n, seed):
    t = THEMES[theme]
    col = hexa(t['dark'] if dark else t['light'])
    if theme == 'walnut':
        a = sq_wood(n, seed, col, vertical=bool((seed // 2) % 2))
    elif theme == 'marble':
        a = sq_marble(n, seed, col, hexa('#B9B9C6') if dark else hexa('#8E8E9B'))
        if dark:
            a = sq_marble(n, seed, col, hexa('#9A9AAA'))
    elif theme == 'championship':
        a = sq_flat(n, seed, col)
    elif theme == 'glass':
        a = sq_glass(n, seed, col)
    elif theme == 'kingdom':
        a = sq_stone(n, seed, col)
    else:
        a = sq_neon(n, seed, col, hexa(t['ink']))
    if theme not in ('neon',):
        a = bevel(a, .07 if theme != 'glass' else .16, .10)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGB')


def boards():
    N = 96
    for th in THEMES:
        im = Image.new('RGB', (8 * N, 8 * N))
        for r in range(8):
            for c in range(8):
                dk = (r + c) % 2 == 1
                im.paste(square(th, dk, N, 17 + r * 8 + c), (c * N, r * N))
        save(im, f'board_{th}.png')
        for dk in (False, True):
            save(square(th, dk, 128, 5 + dk), f'tiles/{th}_{"dark" if dk else "light"}.png')
        frame(th)


def frame(th):
    """9-slice frame: 256x256, border 72 px (slice margins 72), centre transparent. Bevelled, texture per theme."""
    t = THEMES[th]
    S, B = 256, 72
    c1, c2 = hexa(t['frame']), hexa(t['frame2'])
    yy, xx = np.mgrid[0:S, 0:S].astype(float)
    d = np.minimum(np.minimum(xx, S - 1 - xx), np.minimum(yy, S - 1 - yy))  # distance to outer edge
    k = np.clip(d / B, 0, 1)
    base = c1[None, None, :] * (1 - k[..., None] * .55) + c2[None, None, :] * (k[..., None] * .55 + .1)
    if th in ('walnut',):
        gr = sq_wood(S, 3, np.ones(3), False)[..., 0]
        base = base * (.75 + .5 * gr)[..., None]
    elif th == 'kingdom':
        base = base * (sq_stone(S, 4, np.ones(3))[..., 0] * 1.1)[..., None]
    elif th == 'marble':
        base = base * (.85 + .3 * noise(S, 8, 6, 4))[..., None]
    else:
        base = base * (.94 + .12 * noise(S, 2, 30, 2))[..., None]
    # highlight/shadow ridges
    def ridge(pos, w, amt):
        return np.exp(-((d - pos) / w) ** 2) * amt
    base = base * (1 + ridge(2.5, 2, .35) - ridge(B - 3, 2.5, .45))[..., None] + 255 * ridge(1, 1.2, .25)[..., None]
    a = np.where((d < B), 255, 0).astype(np.uint8)
    # soft inner edge (anti-aliased)
    a = np.clip((B - d) * 255, 0, 255).astype(np.uint8)
    # rounded outer corners (radius 28)
    R = 28
    cx = np.clip(xx, R, S - 1 - R)
    cy = np.clip(yy, R, S - 1 - R)
    dist = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
    a = np.minimum(a, np.clip((R + .5 - dist) * 255, 0, 255).astype(np.uint8))
    rgba = np.dstack([np.clip(base, 0, 255).astype(np.uint8), a])
    save(Image.fromarray(rgba, 'RGBA'), f'frame_{th}.png')


# ---------------------------------------------------------------- fx (white, tintable)
def fx():
    def rgba(alpha):
        h, w = alpha.shape
        o = np.full((h, w, 4), 255, np.uint8)
        o[..., 3] = np.clip(alpha * 255, 0, 255).astype(np.uint8)
        return Image.fromarray(o, 'RGBA')
    S = 128
    yy, xx = np.mgrid[0:S, 0:S].astype(float)
    # selected-square glow: soft inner glow along the square edges + faint fill
    e = np.minimum(np.minimum(xx, S - 1 - xx), np.minimum(yy, S - 1 - yy))
    sel = np.exp(-e / 9.0) * .85 + .18 + (e < 3) * .35
    save(rgba(np.clip(sel, 0, 1)), 'fx_select.png')
    # last-move tint
    save(rgba(np.clip(.55 + np.exp(-e / 8) * .25, 0, 1)), 'fx_lastmove.png')
    # legal-move dot 64x64
    S2 = 64
    y2, x2 = np.mgrid[0:S2, 0:S2].astype(float)
    r = np.hypot(x2 - 31.5, y2 - 31.5)
    dot = np.clip((20 - r) / 3, 0, 1) * np.clip(.55 + (20 - r) / 50, 0, 1)
    dot += np.exp(-np.clip(r - 20, 0, None) / 4) * .22 * (r >= 20)
    save(rgba(np.clip(dot, 0, 1)), 'fx_dot.png')
    # capture ring 128: ring + soft outer glow
    r = np.hypot(xx - 63.5, yy - 63.5)
    ring = np.clip(1 - np.abs(r - 50) / 6.5, 0, 1) ** .8 + np.exp(-np.abs(r - 50) / 10) * .25
    ring *= (r < 62)
    save(rgba(np.clip(ring, 0, 1)), 'fx_capture.png')
    # check glow 192: radial red-tintable glow
    S3 = 192
    y3, x3 = np.mgrid[0:S3, 0:S3].astype(float)
    r = np.hypot(x3 - 95.5, y3 - 95.5) / 96
    g = np.clip(1 - r, 0, 1) ** 1.6
    g = g * (.65 + .35 * np.clip(1 - r * 1.6, 0, 1)) * 1.1
    save(rgba(np.clip(g, 0, 1)), 'fx_check.png')
    # hint arrow-free pulse ring (thin)
    r = np.hypot(xx - 63.5, yy - 63.5)
    save(rgba(np.clip(1 - np.abs(r - 58) / 3, 0, 1)), 'fx_hint_ring.png')
    panels()


def panels():
    # promotion panel: 9-slice 256x256, margin 48. dark glassy plate with gold edge.
    def plate(w, h, m, name, r, top, bot, edge):
        ss = 2
        W, H = w * ss, h * ss
        yy, xx = np.mgrid[0:H, 0:W].astype(float)
        R = r * ss
        cx = np.clip(xx, R, W - 1 - R)
        cy = np.clip(yy, R, H - 1 - R)
        dist = np.hypot(xx - cx, yy - cy)
        inside = np.clip((R - dist) * 1.0, 0, 1)
        t = yy / H
        col = hexa(top)[None, None, :] * (1 - t[..., None]) + hexa(bot)[None, None, :] * t[..., None]
        col = col + noise(max(W, H), 3, 40, 2)[:H, :W, None] * 5
        # inner gold edge and highlight
        edge_a = np.clip(1 - np.abs(dist - (R - 3 * ss)) / (1.6 * ss), 0, 1)
        edge_a *= ((dist > R - 6 * ss) | (np.minimum(np.minimum(xx, W - 1 - xx), np.minimum(yy, H - 1 - yy)) < 6 * ss + .0))
        em = np.minimum(np.minimum(xx, W - 1 - xx), np.minimum(yy, H - 1 - yy))
        edge_a = np.clip(1 - np.abs(em - 3.5 * ss) / (1.5 * ss), 0, 1) * (np.hypot(xx - cx, yy - cy) < R - 2 * ss + 1)
        sheen = np.clip(1 - yy / (H * .35), 0, 1) * .12
        col = col * (1 - edge_a[..., None] * .9) + hexa(edge)[None, None, :] * edge_a[..., None] * .9 + 255 * sheen[..., None]
        shadow_in = np.clip(1 - em / (10 * ss), 0, 1) * .2
        col = col * (1 - shadow_in[..., None])
        a = np.dstack([np.clip(col, 0, 255), inside * 242]).astype(np.uint8)
        im = Image.fromarray(a, 'RGBA').resize((w, h), Image.LANCZOS)
        save(im, name)
    plate(256, 256, 56, 'promo_panel.png', 30, '#2B2733', '#14121B', '#E3C46A')
    plate(256, 96, 36, 'clock_plate.png', 22, '#2F2B38', '#18151F', '#BFA05A')
    plate(256, 96, 36, 'clock_plate_active.png', 22, '#4A3F22', '#2A2210', '#FFD25A')


if __name__ == '__main__':
    what = sys.argv[1:] or ['pieces', 'boards', 'fx']
    for w in what:
        globals()[w]()
