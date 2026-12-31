"""Barrier Battle post: variants of Blender renders + procedural board tiles/markers (Pillow/numpy).
~/.venvs/multiarena/bin/python strategy2_barrier_post.py <blender_dir> <outdir>"""
import sys, os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
SRC, OUT = sys.argv[1], sys.argv[2]
for d in ('pieces', 'walls', 'board', 'markers'):
    os.makedirs(os.path.join(OUT, d), exist_ok=True)
def hexrgb(h):
    h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float)
def pn(w, h, cutoff, seed):
    r = np.random.default_rng(seed); f = np.fft.fft2(r.standard_normal((h, w)))
    fy = np.fft.fftfreq(h)[:, None]; fx = np.fft.fftfreq(w)[None, :]
    n = np.real(np.fft.ifft2(f * np.exp(-((fx ** 2 + fy ** 2) / cutoff ** 2))))
    return (n - n.min()) / (n.max() - n.min() + 1e-9)
def sv(im, *p): im.save(os.path.join(OUT, *p), optimize=True)

# pawns pass-through
for n in ('pawn_p1', 'pawn_p2'):
    sv(Image.open(os.path.join(SRC, n + '.png')).convert('RGBA'), 'pieces', n + '.png')

THEMES = {
    'mint': dict(cell='#2FB9A0', cell2='#29AA92', groove='#0E5A4D', bg=('#1FA08A', '#127262'), kind='satin'),
    'wood': dict(cell='#D9A66B', cell2='#CC9758', groove='#3A2010', bg=('#7A4B2A', '#4F2E17'), kind='grain'),
    'slate': dict(cell='#5B6E88', cell2='#53647D', groove='#161D29', bg=('#3C4A5E', '#232D3D'), kind='speck'),
}
# ---- walls: vertical = rotate; ghost = 50% alpha white-washed; invalid = red tinted + red glow ----
def tint(im, rgb, amt):
    a = np.array(im).astype(float); m = a[..., 3] > 0
    a[..., :3] = a[..., :3] * (1 - amt) + np.array(rgb) * amt
    return Image.fromarray(a.astype(np.uint8))
def glow(size, col, alpha=200, rad=9, vertical=False):
    W, H = size
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((22, 14, W - 22, H - 14), radius=10, fill=col + (alpha,))
    g = im.filter(ImageFilter.GaussianBlur(rad))
    core = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(core).rounded_rectangle((22 + 8, 14 + 4, W - 22 - 8, H - 14 - 4), radius=6, fill=col + (230,))
    return Image.alpha_composite(g, core)
for t in THEMES:
    w = Image.open(os.path.join(SRC, 'wall_%s_h.png' % t)).convert('RGBA')
    sv(w, 'walls', 'wall_%s_h.png' % t)
    sv(w.transpose(Image.ROTATE_90), 'walls', 'wall_%s_v.png' % t)
    for nm, fn in (('ghost', lambda i: ImageChops.multiply(tint(i, (255, 255, 255), 0.35), Image.new('RGBA', i.size, (255, 255, 255, 140)))),
                   ('invalid', lambda i: ImageChops.multiply(tint(i, (255, 70, 60), 0.55), Image.new('RGBA', i.size, (255, 255, 255, 170))))):
        g = fn(w)
        sv(g, 'walls', 'wall_%s_%s_h.png' % (t, nm)); sv(g.transpose(Image.ROTATE_90), 'walls', 'wall_%s_%s_v.png' % (t, nm))
for nm, col in (('valid', (90, 240, 150)), ('invalid', (255, 80, 70))):
    g = glow((256, 48), col)
    sv(g, 'markers', 'slot_%s_h.png' % nm); sv(g.transpose(Image.ROTATE_90), 'markers', 'slot_%s_v.png' % nm)

# ---- board cell tiles (112 px incl. 4 px transparent margin so they butt together with an 8 px groove) ----
CT = 112
def cell_tile(th, which, seed):
    c = hexrgb(th['cell'] if which == 0 else th['cell2'])
    S = CT * 4
    n = pn(S, S, 0.04, seed); n2 = pn(S, S, 0.2, seed + 1)
    yy, xx = np.mgrid[0:S, 0:S].astype(float)
    k = th['kind']
    if k == 'grain':
        g = np.sin((yy / S) * 2 * math.pi * 14 + n * 9 + np.sin(xx / S * 2 * math.pi) * 0.7) * 0.5 + 0.5
        tex = 0.90 + 0.14 * g + 0.05 * n2
    elif k == 'speck':
        tex = 0.94 + 0.10 * n + 0.10 * (pn(S, S, 0.45, seed + 3) - 0.5)
    else:
        tex = 0.96 + 0.08 * n
    col = c[None, None, :] * tex[..., None]
    # bevel lighting: lighter top-left edge, darker bottom-right, inner soft vignette
    m = 16
    rr = Image.new('L', (S, S), 0); ImageDraw.Draw(rr).rounded_rectangle((16, 16, S - 17, S - 17), radius=40, fill=255)
    mask = np.array(rr).astype(float) / 255
    inner = np.array(rr.filter(ImageFilter.GaussianBlur(14))).astype(float) / 255
    sh = np.array(ImageChops.offset(rr, 8, 8).filter(ImageFilter.GaussianBlur(10))).astype(float) / 255
    hi = np.clip(np.array(rr.filter(ImageFilter.GaussianBlur(6))).astype(float) - np.array(ImageChops.offset(rr, 7, 7).filter(ImageFilter.GaussianBlur(6))).astype(float), 0, 1) / 255 * 255
    lo = np.clip(np.array(ImageChops.offset(rr, 7, 7).filter(ImageFilter.GaussianBlur(6))).astype(float) - np.array(rr.filter(ImageFilter.GaussianBlur(6))).astype(float), 0, 1)
    col = col * (1 - 0.18 * (1 - inner)[..., None]) + 255 * hi[..., None] * 0.35 * 0
    col = np.clip(col * (1 + 0.22 * hi[..., None]) * (1 - 0.20 * ((1 - inner) * 0 + 0)[..., None]), 0, 255)
    edge_dark = np.clip(1 - inner, 0, 1)
    col = col * (1 - 0.22 * edge_dark[..., None])
    top = np.clip(np.roll(inner, 10, axis=0) - inner, 0, 1)   # not exact; light on upper edge
    col = np.clip(col + 255 * np.clip(inner - np.roll(inner, -9, axis=0), 0, 1)[..., None] * 0.35, 0, 255)
    a = (mask * 255).astype(np.uint8)
    im = Image.fromarray(np.dstack([np.clip(col, 0, 255).astype(np.uint8), a]), 'RGBA')
    return im.resize((CT, CT), Image.LANCZOS)
for i, (t, th) in enumerate(THEMES.items()):
    sv(cell_tile(th, 0, 50 + i * 4), 'board', 'cell_%s_a_112.png' % t)
    sv(cell_tile(th, 1, 51 + i * 4), 'board', 'cell_%s_b_112.png' % t)

# ---- frame: nine-patch, 128x128, margin 30 px; groove-coloured backing with bevelled outer rim ----
def frame(th, seed):
    S = 128 * 4
    g = hexrgb(th['groove']); bg0 = hexrgb(th['bg'][0]); bg1 = hexrgb(th['bg'][1])
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, S - 1, S - 1), radius=22 * 4 + 20, fill=tuple(bg1.astype(int)) + (255,))
    rim = Image.new('RGBA', (S, S), (0, 0, 0, 0)); ImageDraw.Draw(rim).rounded_rectangle((0, 0, S - 1, S - 1), radius=22 * 4 + 20, outline=tuple(np.clip(bg0 * 1.35, 0, 255).astype(int)) + (255,), width=10)
    im = Image.alpha_composite(im, rim)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((44, 44, S - 45, S - 45), radius=22 * 4, fill=tuple(g.astype(int)) + (255,))
    inner = Image.new('RGBA', (S, S), (0, 0, 0, 0)); ImageDraw.Draw(inner).rounded_rectangle((44, 44, S - 45, S - 45), radius=22 * 4, outline=(0, 0, 0, 150), width=14)
    inner = inner.filter(ImageFilter.GaussianBlur(7))
    mk = Image.new('L', (S, S), 0); ImageDraw.Draw(mk).rounded_rectangle((44, 44, S - 45, S - 45), radius=22 * 4, fill=255)
    inner.putalpha(ImageChops.multiply(inner.getchannel('A'), mk))
    im = Image.alpha_composite(im, inner)
    return im.resize((128, 128), Image.LANCZOS)
for i, (t, th) in enumerate(THEMES.items()):
    sv(frame(th, i), 'board', 'frame_%s_128.png' % t)

# ---- goal-row markers (112 px, inset 4 like a cell) and legal-move dots ----
def chevrons(col, up):
    S = 448
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((16, 16, S - 17, S - 17), radius=40, fill=col + (70,), outline=col + (150,), width=8)
    for k, (y, a) in enumerate(((0.62, 200), (0.46, 150), (0.30, 100))):
        yy = S * (y if up else 1 - y)
        dy = -S * 0.10 if up else S * 0.10
        d.line([(S * 0.30, yy - dy), (S * 0.5, yy), (S * 0.70, yy - dy)], fill=col + (a,), width=22, joint='curve')
    return im.resize((CT, CT), Image.LANCZOS)
sv(chevrons((242, 85, 76), True), 'markers', 'goal_p1_112.png')   # P1 (red) heads up to row 0
sv(chevrons((60, 141, 240), False), 'markers', 'goal_p2_112.png')  # P2 (blue) heads down
def dot(col, S=96):
    W = S * 4; im = Image.new('RGBA', (W, W), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    g = Image.new('RGBA', (W, W), (0, 0, 0, 0)); ImageDraw.Draw(g).ellipse((W * .14, W * .14, W * .86, W * .86), fill=col + (120,))
    im = Image.alpha_composite(im, g.filter(ImageFilter.GaussianBlur(W * 0.06)))
    d = ImageDraw.Draw(im)
    d.ellipse((W * .30, W * .30, W * .70, W * .70), fill=col + (255,), outline=(255, 255, 255, 230), width=int(W * .035))
    d.ellipse((W * .38, W * .36, W * .54, W * .46), fill=(255, 255, 255, 130))
    return im.resize((S, S), Image.LANCZOS)
sv(dot((242, 85, 76)), 'markers', 'move_dot_p1_96.png'); sv(dot((60, 141, 240)), 'markers', 'move_dot_p2_96.png')
# pawn ground ring for "your turn"
def ring(col, S=128):
    W = S * 4; im = Image.new('RGBA', (W, W), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.ellipse((W * .12, W * .12, W * .88, W * .88), outline=col + (255,), width=int(W * .04))
    return Image.alpha_composite(im.filter(ImageFilter.GaussianBlur(W * 0.03)), im).resize((S, S), Image.LANCZOS)
sv(ring((255, 215, 90)), 'markers', 'turn_ring_128.png')
print('done')
