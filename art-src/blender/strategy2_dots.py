"""Dots and Boxes art, fully procedural (numpy + Pillow, supersampled). No Blender needed.
~/.venvs/multiarena/bin/python strategy2_dots.py <outdir>
Authored for a 256 px cell (game uses up to 260 px for 3x3, 232 for 4x4, 186 for 5x5: scale down)."""
import sys, os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
OUT = sys.argv[1]
for d in ('bg', 'dots', 'lines', 'boxes'):
    os.makedirs(os.path.join(OUT, d), exist_ok=True)
rs = np.random.default_rng(11)
def hexrgb(h):
    h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
def pn(w, h, cutoff, seed):
    r = np.random.default_rng(seed); f = np.fft.fft2(r.standard_normal((h, w)))
    fy = np.fft.fftfreq(h)[:, None]; fx = np.fft.fftfreq(w)[None, :]
    n = np.real(np.fft.ifft2(f * np.exp(-((fx ** 2 + fy ** 2) / cutoff ** 2))))
    return (n - n.min()) / (n.max() - n.min() + 1e-9)
def sv(im, *p): im.save(os.path.join(OUT, *p), optimize=True)

TH = {
    'paper': dict(bg=('#F1E6C8', '#E4D4A8'), grid='#C9B88A', ink='#2A2118', p=((226, 60, 54), (40, 100, 200))),
    'blueprint': dict(bg=('#1B4A8A', '#0F2E5C'), grid='#2F6BB5', ink='#EAF4FF', p=((255, 120, 105), (140, 200, 255))),
    'chalk': dict(bg=('#34543F', '#223A2E'), grid='#4B7258', ink='#F3F1E6', p=((255, 130, 115), (125, 190, 255))),
    'neon': dict(bg=('#1A0F3A', '#0B0620'), grid='#2D1A66', ink='#7CF7FF', p=((255, 90, 100), (70, 160, 255))),
}
# ---------------- backgrounds (512 px seamless, opaque) ----------------
def bg(t, th):
    S = 512
    c0 = np.array(hexrgb(th['bg'][0]), float); c1 = np.array(hexrgb(th['bg'][1]), float)
    n = pn(S, S, 0.02, 1); n2 = pn(S, S, 0.2, 2); n3 = pn(S, S, 0.6, 3)
    col = c0 + (c1 - c0) * n[..., None]
    g = np.array(hexrgb(th['grid']), float)
    yy, xx = np.mgrid[0:S, 0:S]
    step = 64 if t in ('paper', 'neon') else (32 if t == 'blueprint' else 128)
    line = ((xx % step) < 2) | ((yy % step) < 2)
    if t == 'blueprint':
        major = ((xx % 128) < 2) | ((yy % 128) < 2)
        col = np.where(line[..., None], col * 0.7 + g * 0.3, col); col = np.where(major[..., None], col * 0.35 + g * 0.65, col)
    elif t == 'paper':
        col = col * (0.94 + 0.10 * n2[..., None]) * (0.97 + 0.05 * n3[..., None])
        fib = np.clip((n3 - 0.78) / 0.22, 0, 1) * 0.06
        col = col * (1 - fib[..., None])
        col = np.where(line[..., None], col * 0.65 + g * 0.35, col)
    elif t == 'chalk':
        col = col * (0.88 + 0.22 * n2[..., None])
        smudge = np.clip((pn(S, S, 0.012, 9) - 0.5) * 3, 0, 1) * 0.10
        col = col + (255 - col) * smudge[..., None]
        col = col * (0.95 + 0.07 * n3[..., None])
    else:
        col = col * (0.85 + 0.3 * n2[..., None])
        gl = np.clip(1 - np.minimum(xx % step, step - xx % step) / 6.0, 0, 1) + np.clip(1 - np.minimum(yy % step, step - yy % step) / 6.0, 0, 1)
        col = col + g * (np.clip(gl, 0, 1) * 0.7)[..., None] * (0.7 + 0.5 * n2[..., None])
    sv(Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).convert('RGB'), 'bg', 'bg_%s_512.png' % t)
for t, th in TH.items(): bg(t, th)

# ---------------- stroke helper ----------------
SS = 4
def wobble_path(x0, x1, y, amp, seed, n=40):
    r = np.random.default_rng(seed)
    ph = r.uniform(0, 6.28, 3)
    xs = np.linspace(x0, x1, n)
    ys = y + amp * (np.sin(xs / 41 + ph[0]) * 0.6 + np.sin(xs / 17 + ph[1]) * 0.3 + np.sin(xs / 7 + ph[2]) * 0.1)
    return list(zip(xs, ys))
def stroke_mask(W, H, path, width, taper_ends=0.0):
    m = Image.new('L', (W * SS, H * SS), 0); d = ImageDraw.Draw(m)
    pts = [(x * SS, y * SS) for x, y in path]
    d.line(pts, fill=255, width=int(width * SS), joint='curve')
    r = width * SS / 2
    for p in (pts[0], pts[-1]):
        d.ellipse((p[0] - r, p[1] - r, p[0] + r, p[1] + r), fill=255)
    return m
LW, LH = 288, 48      # sprite size; dot centres at x=16 and x=272, y=24
X0, X1, CY = 16, 272, 24

def line_sprite(t, th, col, seed, kind='solid'):
    amp = {'paper': 1.6, 'blueprint': 0.4, 'chalk': 1.4, 'neon': 0.0}[t]
    path = wobble_path(X0, X1, CY, amp, seed)
    wid = {'paper': 12, 'blueprint': 9, 'chalk': 13, 'neon': 9}[t]
    m = stroke_mask(LW, LH, path, wid)
    a = np.array(m.resize((LW, LH), Image.LANCZOS)).astype(float) / 255
    c = np.array(col, float)
    yy, xx = np.mgrid[0:LH, 0:LW]
    n = pn(LW, LH, 0.3, seed + 5)
    img = np.zeros((LH, LW, 4))
    if t == 'paper':        # marker: slightly translucent edges, darker rim, pressed ends
        edge = np.array(m.filter(ImageFilter.MinFilter(9)).resize((LW, LH), Image.LANCZOS)).astype(float) / 255
        rgb = c * (0.78 + 0.22 * edge[..., None]) * (0.95 + 0.1 * n[..., None])
        alpha = a * (0.88 + 0.12 * n)
        img[..., :3] = rgb; img[..., 3] = alpha * 255
    elif t == 'blueprint':  # inked line: bright core, coloured halo
        core = np.array(m.filter(ImageFilter.MinFilter(7)).resize((LW, LH), Image.LANCZOS)).astype(float) / 255
        halo = np.array(m.filter(ImageFilter.GaussianBlur(10)).resize((LW, LH), Image.LANCZOS)).astype(float) / 255
        rgb = c * (1 - core[..., None] * 0.55) + 255 * core[..., None] * 0.55
        img[..., :3] = rgb; img[..., 3] = np.clip(np.maximum(a, halo * 0.5) * 255, 0, 255)
    elif t == 'chalk':      # grainy
        grain = pn(LW, LH, 0.7, seed + 8)
        rough = np.array(m.filter(ImageFilter.GaussianBlur(1.6)).resize((LW, LH), Image.LANCZOS)).astype(float) / 255
        al = np.clip((rough - 0.25) * 1.9, 0, 1) * np.clip((grain - 0.22) * 3.2, 0, 1) ** 0.6
        img[..., :3] = c * 0.65 + 255 * 0.35 * (0.6 + 0.4 * n[..., None]); img[..., 3] = al * 255
    else:                   # neon tube: white core, coloured glow
        core = np.array(m.filter(ImageFilter.MinFilter(5)).resize((LW, LH), Image.LANCZOS)).astype(float) / 255
        g1 = np.array(m.filter(ImageFilter.GaussianBlur(5 * SS)).resize((LW, LH), Image.LANCZOS)).astype(float) / 255
        g2 = np.array(m.filter(ImageFilter.GaussianBlur(11 * SS)).resize((LW, LH), Image.LANCZOS)).astype(float) / 255
        glow = np.clip(g1 * 1.6 + g2 * 0.9, 0, 1)
        rgb = c * (1 - core[..., None]) + np.array([255, 255, 255]) * core[..., None]
        img[..., :3] = rgb
        img[..., 3] = np.clip(np.maximum(a, glow * 0.75) * 255, 0, 255)
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), 'RGBA')

for t, th in TH.items():
    for p in (0, 1):
        for v in (0, 1):
            sv(line_sprite(t, th, th['p'][p], 100 + p * 7 + v * 3 + hash(t) % 5), 'lines', 'line_%s_p%d_v%d_h.png' % (t, p + 1, v + 1))
    # unplayed edge: dashed faint guide
    ink = np.array(hexrgb(th['ink']), float)
    m = Image.new('L', (LW * SS, LH * SS), 0); d = ImageDraw.Draw(m)
    for x in range(X0 + 18, X1 - 10, 26):
        d.line(((x) * SS, CY * SS, (x + 12) * SS, CY * SS), fill=255, width=4 * SS)
    a = np.array(m.resize((LW, LH), Image.LANCZOS)).astype(float) / 255 * 0.42
    em = np.zeros((LH, LW, 4)); em[..., :3] = ink; em[..., 3] = a * 255
    sv(Image.fromarray(em.astype(np.uint8)), 'lines', 'line_%s_empty_h.png' % t)
    # hover / pointer-down highlight and last-line glow (white-gold), 288x48
    for nm, col, widp, al in (('last', (255, 214, 90), 14, 1.0), ('hover', (255, 255, 255), 10, 0.7)):
        m = stroke_mask(LW, LH, [(X0, CY), (X1, CY)], widp)
        g = np.array(m.filter(ImageFilter.GaussianBlur(8 * SS)).resize((LW, LH), Image.LANCZOS)).astype(float) / 255
        gi = np.zeros((LH, LW, 4)); gi[..., :3] = col; gi[..., 3] = np.clip(g * 2.2, 0, 1) * 235 * al
        sv(Image.fromarray(gi.astype(np.uint8)), 'lines', '%s_glow_h.png' % nm)

# ---------------- dots (64 px) + selection ring ----------------
def dot(t, th, S=64, seed=1):
    W = S * SS; im = Image.new('RGBA', (W, W), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    ink = hexrgb(th['ink']); c = W / 2
    if t == 'paper':
        r = W * 0.20
        pts = [(c + (r + 5 * math.sin(a * 3 + seed)) * math.cos(a), c + (r + 5 * math.sin(a * 2 + seed * 2)) * math.sin(a)) for a in np.linspace(0, 6.283, 40)]
        d.polygon(pts, fill=ink + (255,))
        d.ellipse((c - r * .5, c - r * .6, c - r * .05, c - r * .2), fill=(255, 255, 255, 60))
    elif t == 'blueprint':
        r = W * 0.19
        d.ellipse((c - r, c - r, c + r, c + r), outline=ink + (255,), width=int(W * 0.04))
        d.ellipse((c - r * .35, c - r * .35, c + r * .35, c + r * .35), fill=ink + (255,))
        d.line((c - r * 1.5, c, c + r * 1.5, c), fill=ink + (140,), width=int(W * 0.012)); d.line((c, c - r * 1.5, c, c + r * 1.5), fill=ink + (140,), width=int(W * 0.012))
    elif t == 'chalk':
        r = W * 0.20
        for k in range(120):
            a = rs.uniform(0, 6.283); rr = r * math.sqrt(rs.uniform(0, 1)) * 1.05
            x = c + rr * math.cos(a); y = c + rr * math.sin(a); s = rs.uniform(2, 6)
            d.ellipse((x - s, y - s, x + s, y + s), fill=ink + (int(rs.uniform(120, 255)),))
    else:
        gl = Image.new('RGBA', (W, W), (0, 0, 0, 0)); gd = ImageDraw.Draw(gl)
        gd.ellipse((c - W * .30, c - W * .30, c + W * .30, c + W * .30), fill=ink + (190,))
        im = Image.alpha_composite(im, gl.filter(ImageFilter.GaussianBlur(W * 0.07)))
        d = ImageDraw.Draw(im)
        d.ellipse((c - W * .13, c - W * .13, c + W * .13, c + W * .13), fill=(235, 255, 255, 255))
    return im.resize((S, S), Image.LANCZOS)
def sel_ring(S=96, col=(255, 214, 90)):
    W = S * SS; im = Image.new('RGBA', (W, W), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.ellipse((W * .14, W * .14, W * .86, W * .86), outline=col + (255,), width=int(W * .06))
    g = im.filter(ImageFilter.GaussianBlur(W * 0.04)); im = Image.alpha_composite(g, im)
    return im.resize((S, S), Image.LANCZOS)
for t, th in TH.items(): sv(dot(t, th), 'dots', 'dot_%s_64.png' % t)
sv(sel_ring(), 'dots', 'dot_select_ring_96.png')

# ---------------- claimed-box stamps (240 px: 256 cell minus 8 margin each side) ----------------
def box_fill(t, th, p, S=240):
    W = S * SS; col = th['p'][p]
    im = Image.new('RGBA', (W, W), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    pad = W * 0.04; rad = W * 0.06
    if t == 'paper':   # marker hatching clipped to hand-wobbly square + big hand-drawn initial symbol
        m = Image.new('L', (W, W), 0); ImageDraw.Draw(m).rounded_rectangle((pad, pad, W - pad, W - pad), radius=rad, fill=255)
        h = Image.new('RGBA', (W, W), (0, 0, 0, 0)); hd = ImageDraw.Draw(h)
        for k in range(-W, W * 2, 34):
            hd.line((k, W, k + W, 0), fill=col + (95,), width=14)
        h.putalpha(ImageChops.multiply(h.getchannel('A'), m)); im = h
        d = ImageDraw.Draw(im)
    elif t == 'blueprint':
        d.rounded_rectangle((pad, pad, W - pad, W - pad), radius=rad, fill=col + (70,), outline=col + (170,), width=int(W * 0.012))
        for k in range(-W, W * 2, 60):
            d.line((k, W, k + W, 0), fill=col + (60,), width=4)
        for cx in (pad, W - pad):
            for cy in (pad, W - pad):
                d.ellipse((cx - 9, cy - 9, cx + 9, cy + 9), outline=col + (200,), width=4)
    elif t == 'chalk':
        n = pn(S, S, 0.5, 40 + p)
        m = Image.new('L', (W, W), 0); ImageDraw.Draw(m).rounded_rectangle((pad, pad, W - pad, W - pad), radius=rad, fill=255)
        base = np.zeros((S, S, 4)); base[..., :3] = col
        al = np.array(m.resize((S, S))).astype(float) / 255 * np.clip((n - 0.25) * 2.4, 0, 1) * 0.55
        base[..., 3] = al * 255
        im = Image.fromarray(base.astype(np.uint8)).resize((W, W)); d = ImageDraw.Draw(im)
    else:
        d.rounded_rectangle((pad, pad, W - pad, W - pad), radius=rad, fill=col + (55,))
        g = Image.new('RGBA', (W, W), (0, 0, 0, 0)); ImageDraw.Draw(g).rounded_rectangle((pad, pad, W - pad, W - pad), radius=rad, outline=col + (255,), width=int(W * 0.02))
        im = Image.alpha_composite(im, g.filter(ImageFilter.GaussianBlur(W * 0.012))); d = ImageDraw.Draw(im)
        d.rounded_rectangle((pad, pad, W - pad, W - pad), radius=rad, outline=col + (255,), width=int(W * 0.007))
    # emblem: P1 = X cross, P2 = ring (readable without colour)
    c = W / 2; r = W * 0.17; wd = int(W * (0.05 if t != 'neon' else 0.035))
    em = Image.new('RGBA', (W, W), (0, 0, 0, 0)); ed = ImageDraw.Draw(em)
    ec = {'paper': (th['ink'],), 'blueprint': ('#EAF4FF',), 'chalk': ('#F3F1E6',), 'neon': ('#EAFFFF',)}[t][0]
    ec = hexrgb(ec)
    if p == 0:
        ed.line((c - r, c - r, c + r, c + r), fill=ec + (230,), width=wd); ed.line((c - r, c + r, c + r, c - r), fill=ec + (230,), width=wd)
        for a in (-1, 1):
            pass
    else:
        ed.ellipse((c - r, c - r, c + r, c + r), outline=ec + (230,), width=wd)
    if t == 'neon':
        em = Image.alpha_composite(em.filter(ImageFilter.GaussianBlur(W * 0.02)), em)
    im = Image.alpha_composite(im, em)
    return im.resize((S, S), Image.LANCZOS)
for t, th in TH.items():
    for p in (0, 1):
        sv(box_fill(t, th, p), 'boxes', 'box_%s_p%d_240.png' % (t, p + 1))
print('done')
