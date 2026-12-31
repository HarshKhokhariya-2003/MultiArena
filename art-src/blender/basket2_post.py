"""Assemble/generate Basketball Shoot 2 sprites (plain Python: Pillow + NumPy).
  ~/.venvs/multiarena/bin/python basket2_post.py [balls hoop net fx]
Blender scratch renders (basket2_ball.py, basket2_hoop.py) -> strips; net frames and effects are Pillow-procedural (supersampled 4x)."""
import os, sys, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(os.path.join(HERE, '..', '..', 'multiarena-godot', 'assets', 'sprites', 'basket2'))
TMP = '/private/tmp/claude-501/s/955192614905/scratchpad/bb2'
BALLS = ['classic', 'midnight', 'crimson', 'ocean', 'golden', 'neon', 'galaxy', 'frost']
COURTS = ['arena', 'street', 'rooftop', 'neon', 'beach']
def save(im, name): im.save(os.path.join(OUT, name), optimize=True); print('wrote', name, im.size)

def balls():
    for b in BALLS:
        strip = Image.new('RGBA', (96 * 24, 96))
        for k in range(24): strip.paste(Image.open(f'{TMP}/ball_{b}_{k:02d}.png').convert('RGBA'), (96 * k, 0))
        save(strip, f'ball_{b}.png')
    # soft contact/ground shadow: black radial blob, tint/alpha in code
    W, H = 128, 48; yy, xx = np.mgrid[0:H, 0:W]
    d = np.sqrt(((xx - W / 2 + .5) / (W / 2)) ** 2 + ((yy - H / 2 + .5) / (H / 2)) ** 2)
    a = np.clip(1 - d, 0, 1) ** 1.6 * 255
    im = np.zeros((H, W, 4), np.uint8); im[..., 3] = a.astype(np.uint8); save(Image.fromarray(im), 'ball_shadow.png')

def hoop():
    for c in ('orange', 'green'):
        for h in ('back', 'front'): save(Image.open(f'{TMP}/hoop_rim_{c}_{h}.png'), f'rim_{h}_{c}.png')
        save(Image.open(f'{TMP}/hoop_bracket_{c}.png'), f'bracket_{c}.png')
    for cid in COURTS:
        im = Image.open(f'{TMP}/hoop_board_{cid}.png').convert('RGBA')
        m = Image.open(f'{TMP}/boardmask_{cid}.png').resize((366, 210), Image.LANCZOS)
        full = Image.new('L', im.size, 0); full.paste(m, (9, 9))
        full = full.filter(ImageFilter.GaussianBlur(0.6))
        a = np.array(im)[..., 3].astype(np.float32) * np.array(full).astype(np.float32) / 255
        arr = np.array(im); arr[..., 3] = a.astype(np.uint8)
        arr[..., 3] = np.clip(a, 0, 255).astype(np.uint8)
        save(Image.fromarray(arr), f'board_{cid}.png')
        save(Image.open(f'{TMP}/hoop_pole_{cid}.png'), f'pole_{cid}.png')

# ---------------- net ----------------
NW, NH = 112, 112; CXN, TOPN = 56.0, 8.0   # rim centre = (56, 8) px; net hangs 0.45 m = 90 px
TOPR, BOTR, DEPTH, ROWS, NSTR = 0.2286 * 200, 0.10 * 200, 0.45 * 200, 14, 10
def net_frame(sway=0.0, bulge_f=None, bulge=0.0, stretch=0.0, flare=0.0, SS=4):
    W, H = NW * SS, NH * SS
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    def pt(k, j, twist):
        f = j / (ROWS - 1)
        r = TOPR + (BOTR - TOPR) * f
        if bulge_f is not None: r += bulge * math.exp(-((f - bulge_f) / 0.18) ** 2) * (1 - 0.3 * f)
        r += flare * f * f
        a = 2 * math.pi * k / NSTR + f * 1.1 * twist
        x = CXN + math.cos(a) * r + sway * f ** 1.4
        y = TOPN + (DEPTH + stretch) * f * (1 + 0.0) + math.sin(a) * r * 0.055
        return (x * SS, y * SS), math.sin(a)
    for layer in (0, 1):      # far strands (sin<0 is near the camera in the game's view: dimmer far strands first)
        for k in range(NSTR):
            for tw in (1.0, -1.0):
                pts = [pt(k, j, tw) for j in range(ROWS)]
                s = np.mean([p[1] for p in pts])
                if (s > 0) != (layer == 0): continue
                col = (255, 255, 255, 230) if layer == 1 else (205, 212, 225, 150)
                wd = int((1.7 if layer == 1 else 1.2) * SS)
                d.line([p[0] for p in pts], fill=col, width=wd, joint='curve')
    # knots at the strand/ring crossings and rim loops at top
    for k in range(NSTR):
        p, s = pt(k, 0, 1.0); d.ellipse([p[0] - 1.6 * SS, p[1] - 1.6 * SS, p[0] + 1.6 * SS, p[1] + 1.6 * SS], fill=(255, 255, 255, 255))
    # soft darkening toward the bottom for depth (keeps net readable on bright floors)
    im = im.filter(ImageFilter.GaussianBlur(0.35 * SS))
    return im.resize((NW, NH), Image.LANCZOS)
def net():
    # idle + swish sway: damped oscillation of the lower net (px at the hem), 8 frames
    amps = [0, 9, -7, 5, -3.5, 2, -1, 0.5]
    strip = Image.new('RGBA', (NW * 8, NH))
    for i, a in enumerate(amps): strip.paste(net_frame(sway=a, stretch=abs(a) * 0.15), (NW * i, 0))
    save(strip, 'net_sway.png')
    # ball passes through: bulge travels down the net then the hem flares and recovers, 8 frames
    cfg = [(0.05, 8, 0, 0), (0.22, 14, 2, 0), (0.42, 16, 4, 0), (0.62, 16, 7, 1), (0.82, 14, 10, 4), (1.0, 8, 12, 6), (0.9, 0, 6, 3), (0.0, 0, 2, 1)]
    strip = Image.new('RGBA', (NW * 8, NH))
    for i, (f, b, st, fl) in enumerate(cfg):
        strip.paste(net_frame(sway=[0, 0, 0, 1, -3, 4, -2, 1][i], bulge_f=f if b else None, bulge=b, stretch=st, flare=fl), (NW * i, 0))
    save(strip, 'net_pass.png')
    save(net_frame(), 'net_idle.png')

# ---------------- effects ----------------
def glow(sz, col, rad):
    im = Image.new('RGBA', (sz, sz), col + (0,)); yy, xx = np.mgrid[0:sz, 0:sz]
    d = np.sqrt((xx - sz / 2) ** 2 + (yy - sz / 2) ** 2) / rad
    a = (np.clip(1 - d, 0, 1) ** 2 * 255).astype(np.uint8)
    arr = np.zeros((sz, sz, 4), np.uint8); arr[..., :3] = col; arr[..., 3] = a
    return Image.fromarray(arr)
def fx():
    rng = np.random.RandomState(11)
    # rim-hit spark: 8 frames 96x96, white-yellow, centred (additive blend recommended)
    S, SS = 96, 3; strip = Image.new('RGBA', (S * 8, S))
    dirs = [(rng.rand() * 2 * math.pi, 0.6 + 0.8 * rng.rand()) for _ in range(14)]
    for i in range(8):
        t = i / 7.0; im = Image.new('RGBA', (S * SS, S * SS), (0, 0, 0, 0)); d = ImageDraw.Draw(im); c = S * SS / 2
        fade = max(0.0, 1 - t ** 1.5)
        for a, sp in dirs:
            r0 = (6 + 30 * t * sp) * SS; r1 = r0 + (10 * (1 - t) + 3) * SS
            d.line([c + math.cos(a) * r0, c + math.sin(a) * r0 + 14 * t * t * SS, c + math.cos(a) * r1, c + math.sin(a) * r1 + 14 * t * t * SS],
                   fill=(255, 226, 140, int(255 * fade)), width=max(1, int((3.2 * (1 - t) + 1) * SS)))
        # flash star
        fl = max(0.0, 1 - t * 2.2)
        if fl > 0:
            for a in (0, math.pi / 2, math.pi / 4, 3 * math.pi / 4):
                L = (24 if a in (0, math.pi / 2) else 15) * SS * (0.6 + 0.4 * fl)
                d.line([c - math.cos(a) * L, c - math.sin(a) * L, c + math.cos(a) * L, c + math.sin(a) * L], fill=(255, 255, 255, int(255 * fl)), width=int(3 * SS))
            d.ellipse([c - 9 * SS * fl, c - 9 * SS * fl, c + 9 * SS * fl, c + 9 * SS * fl], fill=(255, 255, 255, int(255 * fl)))
        im = im.filter(ImageFilter.GaussianBlur(0.8 * SS)).resize((S, S), Image.LANCZOS)
        im = Image.alpha_composite(glow(S, (255, 190, 90), 30 * (1 - t * 0.5)).point(lambda v: int(v * 0.55 * fade)) if False else Image.new('RGBA', (S, S)), im)
        strip.paste(im, (S * i, 0))
    save(strip, 'fx_rim_spark.png')
    # score burst: 12 frames 192x192: ring shockwave + radial rays + sparkles (white/gold; tint with modulate)
    S, SS = 192, 2; strip = Image.new('RGBA', (S * 12, S))
    rays = [(2 * math.pi * k / 16 + rng.rand() * 0.15, 0.7 + 0.5 * rng.rand()) for k in range(16)]
    spk = [(rng.rand() * 2 * math.pi, 0.5 + rng.rand() * 0.9, 2 + rng.rand() * 3) for _ in range(22)]
    for i in range(12):
        t = i / 11.0; im = Image.new('RGBA', (S * SS, S * SS), (0, 0, 0, 0)); d = ImageDraw.Draw(im); c = S * SS / 2
        e = 1 - (1 - t) ** 2.2; fade = max(0.0, 1 - t ** 1.6)
        R = (12 + 76 * e) * SS
        d.ellipse([c - R, c - R, c + R, c + R], outline=(255, 214, 90, int(255 * fade)), width=max(1, int((10 * (1 - t) + 1.5) * SS)))
        R2 = R * 0.72
        d.ellipse([c - R2, c - R2, c + R2, c + R2], outline=(255, 255, 255, int(190 * fade)), width=max(1, int(3 * (1 - t) * SS) + 1))
        for a, sp in rays:
            r0 = (18 + 40 * e * sp) * SS; r1 = r0 + (20 * (1 - t) + 2) * SS
            d.line([c + math.cos(a) * r0, c + math.sin(a) * r0, c + math.cos(a) * r1, c + math.sin(a) * r1], fill=(255, 236, 160, int(240 * fade)), width=max(1, int(4 * (1 - t) * SS) + 1))
        for a, sp, sz in spk:
            r = (20 + 70 * e * sp) * SS; x = c + math.cos(a) * r; y = c + math.sin(a) * r + 20 * t * t * SS * sp
            s_ = sz * SS * (1 - t * 0.6)
            d.polygon([(x, y - s_ * 2), (x + s_ * 0.5, y - s_ * 0.5), (x + s_ * 2, y), (x + s_ * 0.5, y + s_ * 0.5), (x, y + s_ * 2), (x - s_ * 0.5, y + s_ * 0.5), (x - s_ * 2, y), (x - s_ * 0.5, y - s_ * 0.5)], fill=(255, 255, 255, int(255 * fade)))
        im = im.filter(ImageFilter.GaussianBlur(0.7 * SS)).resize((S, S), Image.LANCZOS)
        strip.paste(im, (S * i, 0))
    save(strip, 'fx_score_burst.png')
    # soft round glow (net swish flash / neon halos)
    save(glow(128, (255, 240, 200), 62), 'fx_glow.png')

if __name__ == '__main__':
    steps = sys.argv[1:] or ['balls', 'hoop', 'net', 'fx']
    for s in steps: globals()[s]()
