"""Casual 2: procedural backgrounds and 9-slice panels (Pillow + NumPy) for Memory Match tables, RPS stages, Quick Tap stages.
Run: ~/.venvs/multiarena/bin/python casual2_bg.py   Output: multiarena-godot/assets/sprites/casual2/<game>/bg_<id>.png, panel_<id>.png
Backgrounds are 540x1200 opaque (stretch to the 1080x2409 viewport, 2x). Everything here is Pillow-procedural (not Blender)."""
import os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(os.path.join(HERE, '..', '..', 'multiarena-godot', 'assets', 'sprites', 'casual2'))
W, H = 540, 1200


def hx(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float)


def vgrad(top, bot, w=W, h=H):
    t = np.linspace(0, 1, h)[:, None, None]
    a = hx(top)[None, None, :] * (1 - t) + hx(bot)[None, None, :] * t
    return np.broadcast_to(a, (h, w, 3)).copy()


def noise(w, h, scale, seed, octaves=4):
    rng = np.random.RandomState(seed)
    acc = np.zeros((h, w))
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        s = max(2, int(scale / (2 ** o)))
        small = rng.rand(h // s + 2, w // s + 2)
        im = Image.fromarray((small * 255).astype(np.uint8)).resize((w + s * 2, h + s * 2), Image.BICUBIC)
        acc += np.asarray(im, float)[:h, :w] / 255.0 * amp
        tot += amp
        amp *= 0.5
    return acc / tot


def to_im(a):
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGB').convert('RGBA')


def vignette(a, k=0.35):
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    r = np.sqrt(((xx - a.shape[1] / 2) / (a.shape[1] * 0.75)) ** 2 + ((yy - a.shape[0] / 2) / (a.shape[0] * 0.65)) ** 2)
    return a * (1 - k * np.clip(r, 0, 1.2)[..., None] ** 2)


def glow_layer(im, fn, blur, amount=1.0):
    """draw glow shapes on a layer, blur, add."""
    flush()
    L = Image.new('RGBA', im.size, (0, 0, 0, 0))
    fn(ImageDraw.Draw(L))
    g = L.filter(ImageFilter.GaussianBlur(blur))
    im.alpha_composite(g)
    im.alpha_composite(L)



_pending = []


class Over:
    """ImageDraw that composites (RGBA overwrite on an RGBA image would not blend). Flushed lazily."""
    def __init__(self, im):
        flush()
        self.im = im
        self.layer = Image.new('RGBA', im.size, (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.layer)
        _pending.append(self)

    def __getattr__(self, k):
        return getattr(self.d, k)


def flush():
    while _pending:
        o = _pending.pop(0)
        o.im.alpha_composite(o.layer)


def deco(kind, top, bot, panel):
    a = vgrad(top, bot)
    rng = np.random.RandomState(abs(hash(kind)) % 9999)
    d = None
    if kind == 'dots':  # halftone burst
        yy, xx = np.mgrid[0:H, 0:W]
        step = 22
        gx, gy = (xx % step) - step / 2, (yy % step) - step / 2
        dist = np.sqrt((xx - W / 2) ** 2 + (yy - H * 0.38) ** 2) / (H * 0.6)
        rad = np.clip(1 - dist, 0, 1) * 7.5
        m = (np.sqrt(gx ** 2 + gy ** 2) < rad)[..., None]
        a = np.where(m, a * 0.78 + 255 * 0.0 + hx(top) * 0.35, a)
        ang = np.arctan2(yy - H * 0.38, xx - W / 2)
        rays = (np.sin(ang * 14) > 0.55)[..., None] * 0.07
        a = a + 255 * rays * np.clip(1 - dist, 0, 1)[..., None]
        a = vignette(a, 0.5)
    elif kind == 'circuit':
        a = vignette(a, 0.5)
        d = to_im(a)
        lay = Image.new('RGBA', (W, H))
        r2 = np.random.RandomState(7)
        def f(dr):
            for _ in range(70):
                x, y = int(r2.randint(0, W // 18)) * 18, int(r2.randint(0, H // 18)) * 18
                col = (53, 240, 210, 150) if r2.rand() < 0.6 else (240, 82, 210, 130)
                pts = [(x, y)]
                for _ in range(r2.randint(2, 5)):
                    if r2.rand() < 0.5:
                        x += int(r2.choice([-1, 1])) * 18 * int(r2.randint(1, 5))
                    else:
                        y += int(r2.choice([-1, 1])) * 18 * int(r2.randint(1, 8))
                    pts.append((x, y))
                dr.line(pts, fill=col, width=2, joint='curve')
                dr.ellipse((pts[-1][0] - 4, pts[-1][1] - 4, pts[-1][0] + 4, pts[-1][1] + 4), outline=col, width=2)
        glow_layer(d, f, 3)
    elif kind == 'stripes' and bot in ('0B3A21',):  # sports pitch
        yy = np.arange(H)[:, None, None]
        band = ((yy // 100) % 2)
        a = a * (1 - 0.10 * band) + 12 * band
        d = to_im(vignette(a, 0.4))
        dr = Over(d)
        wl = (255, 255, 255, 120)
        dr.rectangle((40, 40, W - 40, H - 40), outline=wl, width=4)
        dr.line((40, H // 2, W - 40, H // 2), fill=wl, width=4)
        dr.ellipse((W // 2 - 110, H // 2 - 110, W // 2 + 110, H // 2 + 110), outline=wl, width=4)
        dr.rectangle((W // 2 - 150, 40, W // 2 + 150, 190), outline=wl, width=4)
        dr.rectangle((W // 2 - 150, H - 190, W // 2 + 150, H - 40), outline=wl, width=4)
    elif kind == 'stripes':  # wallpaper
        xx = np.arange(W)[None, :, None]
        band = ((xx // 45) % 2)
        a = a * (1 - 0.09 * band) + 255 * 0.05 * band
        a = vignette(a, 0.3)
        d = to_im(a)
        dr = Over(d)
        for x in range(0, W, 90):
            dr.line((x, 0, x, H), fill=(255, 255, 255, 40), width=2)
    elif kind == 'stars':
        n = noise(W, H, 160, 5)
        cloud = np.clip((n - 0.45) * 3.0, 0, 1)[..., None]
        a = a + cloud * np.array([40, 30, 90])[None, None, :]
        a = vignette(a, 0.5)
        d = to_im(a)
        dr = Over(d)
        for _ in range(260):
            x, y, s = rng.randint(0, W), rng.randint(0, H), rng.choice([1, 1, 1, 2, 2, 3])
            c = int(rng.randint(150, 255))
            dr.ellipse((x - s / 2, y - s / 2, x + s / 2, y + s / 2), fill=(c, c, 255, 220))
        glow_layer(d, lambda g: [g.ellipse((x - 3, y - 3, x + 3, y + 3), fill=(255, 255, 255, 230)) for x, y in zip(rng.randint(0, W, 12), rng.randint(0, H, 12))], 4)
    elif kind == 'hazard':
        n = noise(W, H, 6, 3, 2)
        a = a * (0.94 + 0.12 * n[..., None])
        d = to_im(vignette(a, 0.35))
        dr = Over(d)
        for y0, y1 in ((0, 54), (H - 54, H)):
            dr.rectangle((0, y0, W, y1), fill=(245, 196, 40, 255))
            for x in range(-80, W + 80, 54):
                dr.polygon([(x, y1), (x + 27, y1), (x + 27 + (y1 - y0), y0), (x + (y1 - y0), y0)], fill=(25, 26, 30, 255))
        for x in range(40, W, 100):
            for y in range(120, H - 100, 100):
                dr.ellipse((x - 6, y - 6, x + 6, y + 6), fill=(70, 74, 82, 255), outline=(20, 22, 26, 255))
                dr.arc((x - 6, y - 6, x + 6, y + 6), 200, 290, fill=(190, 195, 205, 255))
    elif kind == 'spots':
        a = vignette(a, 0.5)
        d = to_im(a)
        lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        dr = ImageDraw.Draw(lay)
        for cx, col in ((W * 0.2, (255, 214, 120)), (W * 0.5, (255, 255, 255)), (W * 0.8, (255, 120, 200))):
            dr.polygon([(cx - 8, 0), (cx + 8, 0), (cx + 150, H * 0.8), (cx - 150, H * 0.8)], fill=col + (34,))
        d.alpha_composite(lay.filter(ImageFilter.GaussianBlur(10)))
        dr = Over(d)
        for x in range(0, W, 54):
            dr.rectangle((x, 0, x + 26, 70), fill=(0, 0, 0, 60))
    elif kind == 'ropes':
        n = noise(W, H, 4, 2, 2)
        a = a * (0.95 + 0.10 * n[..., None])
        d = to_im(vignette(a, 0.4))
        dr = Over(d)
        for y0, y1, col in ((40, 54, (240, 82, 77)), (74, 88, (246, 241, 231)), (108, 122, (240, 82, 77)), (H - 122, H - 108, (240, 82, 77)), (H - 88, H - 74, (246, 241, 231)), (H - 54, H - 40, (240, 82, 77))):
            dr.rectangle((0, y0 + 6, W, y1 + 6), fill=(0, 0, 0, 70))
            dr.rectangle((0, y0, W, y1), fill=col + (255,))
            dr.rectangle((0, y0, W, y0 + 4), fill=(255, 255, 255, 110))
        dr.rectangle((0, 160, 14, H - 160), fill=(255, 255, 255, 25))
    elif kind == 'grid':
        if bot == '0A0420':  # neon synth grid
            d = to_im(vignette(a, 0.4))
            lay = Image.new('RGBA', (W, H))
            def f(g):
                hz = int(H * 0.45)
                for i in range(1, 16):
                    y = hz + (H - hz) * (i / 15) ** 2
                    g.line((0, y, W, y), fill=(240, 82, 210, 150), width=2)
                for k in range(-12, 13):
                    g.line((W / 2 + k * 24, hz, W / 2 + k * 130, H), fill=(53, 240, 210, 120), width=2)
                g.line((0, hz, W, hz), fill=(53, 240, 210, 220), width=3)
            glow_layer(d, f, 3)
        else:  # lab tiles
            d = to_im(vignette(a, 0.4))
            dr = Over(d)
            for x in range(0, W, 60):
                dr.line((x, 0, x, H), fill=(255, 255, 255, 32), width=2)
            for y in range(0, H, 60):
                dr.line((0, y, W, y), fill=(255, 255, 255, 32), width=2)
            for x in range(0, W, 60):
                for y in range(0, H, 60):
                    if (x * 7 + y * 13) % 5 == 0:
                        dr.rectangle((x + 4, y + 4, x + 56, y + 56), fill=(255, 255, 255, 12))
    elif kind == 'bricks':
        n = noise(W, H, 5, 11, 3)
        a = a * (0.8 + 0.4 * n[..., None])
        d = to_im(vignette(a, 0.5))
        dr = Over(d)
        for j, y in enumerate(range(0, H, 40)):
            dr.line((0, y, W, y), fill=(0, 0, 0, 120), width=3)
            for x in range(-(j % 2) * 40, W, 80):
                dr.line((x, y, x, y + 40), fill=(0, 0, 0, 110), width=3)
                dr.line((x + 3, y + 3, x + 76, y + 3), fill=(255, 235, 200, 22), width=2)
    elif kind == 'planks':
        r5 = np.random.RandomState(12)
        g = Image.fromarray((r5.rand(H // 40, W * 2) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)
        g2 = Image.fromarray((r5.rand(H // 6, W // 2) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)
        grain = (np.asarray(g, float) / 255) * 0.65 + (np.asarray(g2, float) / 255) * 0.35
        pl = np.arange(W)[None, :] // 90
        tone = (np.sin(pl * 12.9898 + 1.3) * 43758.5453) % 1.0
        sh = 0.84 + 0.30 * tone
        # board ends: staggered horizontal joints
        a = a * (sh[..., None] * (0.80 + 0.40 * grain[..., None]))
        d = to_im(vignette(a, 0.45))
        dr = Over(d)
        for x in range(0, W, 90):
            dr.line((x, 0, x, H), fill=(0, 0, 0, 150), width=3)
            dr.line((x + 3, 0, x + 3, H), fill=(255, 220, 170, 34), width=2)
            y = int(((math.sin(x * 0.37) + 1) * 0.5) * 600) + 200
            for yy_ in (y, y + 560):
                dr.line((x, yy_, x + 90, yy_), fill=(0, 0, 0, 120), width=3)
    elif kind == 'veins':
        n = noise(W, H, 90, 21, 5)
        v = np.abs(np.sin(n * 22 + noise(W, H, 40, 22, 4) * 6))
        vein = (np.clip(1 - v * 6, 0, 1) ** 2)[..., None]
        a = a * (0.93 + 0.12 * n[..., None]) - vein * 40
        d = to_im(vignette(a, 0.25))
    elif kind == 'panels':
        a = vignette(a, 0.45)
        d = to_im(a)
        dr = Over(d)
        for x in range(0, W, 135):
            dr.line((x, 0, x, H), fill=(0, 0, 0, 110), width=4)
            dr.line((x + 4, 0, x + 4, H), fill=(120, 160, 255, 28), width=2)
        for y in range(0, H, 150):
            dr.line((0, y, W, y), fill=(0, 0, 0, 110), width=4)
        lay = Image.new('RGBA', (W, H))
        r3 = np.random.RandomState(4)
        glow_layer(d, lambda g: [g.ellipse((x - 3, y - 3, x + 3, y + 3), fill=(90, 220, 255, 255)) for x, y in zip(r3.randint(10, W, 40) // 135 * 135 + 20, r3.randint(10, H, 40) // 150 * 150 + 20)], 3)
    elif kind == 'waves':
        n = noise(W, H, 40, 31, 3)
        yy = np.arange(H)[:, None, None]
        wv = np.sin(yy / 14.0 + n[..., None] * 8)
        a = a * (1 + 0.05 * wv) + 255 * 0.05 * np.clip(wv - 0.8, 0, 1) * 5
        d = to_im(vignette(a, 0.25))
        dr = Over(d)
        r4 = np.random.RandomState(6)
        for _ in range(26):
            x, y = r4.randint(0, W), r4.randint(0, H)
            dr.arc((x - 40, y - 8, x + 40, y + 8), 200, 340, fill=(255, 255, 255, 90), width=3)
    flush()
    if d is None:
        d = to_im(a)
    return d.convert('RGB')


def panel(color, name, size=256, margin=84, rad=44, sh=22):
    """Rounded felt/steel panel, 9-slice: slice margin = `margin` px. Transparent margin of `sh` px holds the drop shadow."""
    S = 2
    s = size * S
    base = np.array(hx(color))
    n = noise(s, s, 6 * S, 41, 3)
    yy = np.linspace(0, 1, s)[:, None, None]
    tex = base[None, None, :] * (0.84 + 0.22 * n[..., None]) * (1.06 - 0.12 * yy)
    body = Image.fromarray(np.clip(tex, 0, 255).astype(np.uint8), 'RGB').convert('RGBA')
    m = Image.new('L', (s, s), 0)
    dm = ImageDraw.Draw(m)
    box = (sh * S, sh * S - 4 * S, s - sh * S, s - sh * S - 4 * S)
    dm.rounded_rectangle(box, rad * S, fill=255)
    out = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    shd = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    ImageDraw.Draw(shd).rounded_rectangle((box[0], box[1] + 8 * S, box[2], box[3] + 8 * S), rad * S, fill=(0, 0, 0, 140))
    out.alpha_composite(shd.filter(ImageFilter.GaussianBlur(7 * S)))
    out.paste(body, (0, 0), m)
    # inner bevel: highlight top-left rim, shadow bottom-right rim
    rim = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    dr = ImageDraw.Draw(rim)
    dr.rounded_rectangle(box, rad * S, outline=(255, 255, 255, 70), width=3 * S)
    dr.rounded_rectangle((box[0] + 5 * S, box[1] + 5 * S, box[2] - 5 * S, box[3] - 5 * S), (rad - 5) * S, outline=(0, 0, 0, 55), width=2 * S)
    dr.rounded_rectangle(box, rad * S, outline=(15, 10, 25, 200), width=2 * S)
    out.alpha_composite(rim)
    hl = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    ImageDraw.Draw(hl).rounded_rectangle((box[0] + 10 * S, box[1] + 8 * S, box[2] - 10 * S, box[1] + 60 * S), 30 * S, fill=(255, 255, 255, 26))
    out.alpha_composite(Image.composite(hl, Image.new('RGBA', (s, s)), m))
    return out.resize((size, size), Image.LANCZOS)


MM = {  # MmEnv.ENVS
    'wood': ('planks', '7B4B26', '4B2A14', '1F5C45'), 'marble': ('veins', 'E8E6EE', 'B7B1CC', '4A4670'),
    'room': ('stripes', 'F2C18A', 'D98A5A', '7A3B2E'), 'station': ('panels', '1B2540', '0B1020', '263459'),
    'island': ('waves', '5CC8F0', '2D8FB8', 'D9BF78'), 'neon': ('grid', '1A0B3A', '0A0420', '2A1058')}
RPS = {  # RpsData.STAGES
    'classic': ('dots', 'E83E8C', '7A1D4E', '5A1238'), 'boxing': ('ropes', '2A3A66', '141B33', '1B2547'),
    'lab': ('grid', '1E7F86', '0C3A40', '0F4A52'), 'medieval': ('bricks', '6B5A48', '2D2519', '3C3224'),
    'neon': ('grid', '2A1658', '0B0820', '170C3A'), 'space': ('stars', '172A5E', '050914', '0B1535')}
QT = {  # QtConfig.STAGES
    'arcade': ('dots', 'FF4B4B', '7A1C2E', '4A1020'), 'circuit': ('circuit', '1D1160', '070420', '100A38'),
    'sports': ('stripes', '1F8A4C', '0B3A21', '0F4A2A'), 'space': ('stars', '172A5E', '050914', '0B1535'),
    'factory': ('hazard', '6A6F7A', '262A31', '30343C'), 'stage': ('spots', '5A2A8C', '1A0B33', '2A1250')}


def main():
    for game, tab in (('memory_match', MM), ('rps', RPS), ('quick_tap', QT)):
        for k, (kind, top, bot, pan) in tab.items():
            d = deco(kind, top, bot, pan)
            p = os.path.join(OUT, game, f'bg_{k}.png')
            d.save(p, optimize=True)
            panel(pan, k).save(os.path.join(OUT, game, f'panel_{k}.png'), optimize=True)
            print(p, os.path.getsize(p) // 1024, 'KB')


if __name__ == '__main__':
    main()
