"""Assemble rotors from Blender blade renders (Pillow), ball shadow, and procedural FX strips (Pillow). Run with the venv python."""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from golf2_lib import *
TMP = "/private/tmp/claude-501/s/955192614905/scratchpad/g2/blades"
P = 3.0

def rotors():
    for c, L, n in (("snow", 62, 3), ("temple", 66, 3), ("temple", 80, 4), ("neon", 50, 2), ("sky", 58, 2)):
        b = Image.open(os.path.join(TMP, "blade_%s_%d_%d.png" % (c, n, L))).convert('RGBA')
        S = int(2 * (L + 8) * P); S += S % 2
        cx = cy = S // 2
        rot = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        ox = int(6 * 0 + 0)  # hub centre of blade image is at x = 6 units*P from left
        hub_x = int(6.0 * P)
        for i in range(n):
            lay = Image.new('RGBA', (S, S), (0, 0, 0, 0))
            lay.alpha_composite(b, (cx - hub_x, cy - b.size[1] // 2))
            lay = lay.rotate(-360.0 * i / n, resample=Image.BICUBIC, center=(cx, cy))
            rot.alpha_composite(lay)
        # hub disc (metal, 5 units radius)
        ss = 4; hub = Image.new('RGBA', (S * ss // 4, S * ss // 4), (0, 0, 0, 0))
        r = int(5.2 * P)
        yy, xx = np.mgrid[-r - 2:r + 3, -r - 2:r + 3]; d = np.sqrt(xx ** 2 + yy ** 2)
        sh = 0.55 + 0.45 * np.clip(1 - np.sqrt((xx + r * 0.35) ** 2 + (yy + r * 0.35) ** 2) / (r * 1.3), 0, 1)
        col = np.dstack([sh * 0.78, sh * 0.8, sh * 0.85])
        rim = np.clip(1 - np.abs(d - r + 1) / 1.5, 0, 1)
        col = col * (1 - rim[..., None] * 0.55)
        hubim = to_img(col, np.clip(r + 0.5 - d, 0, 1))
        rot.alpha_composite(hubim, (cx - hubim.size[0] // 2, cy - hubim.size[1] // 2))
        save(rot, "obj/rotor_%s_%d_blades_len%d.png" % (c, n, L))

def ball_shadow():
    S = 64; yy, xx = np.mgrid[0:S, 0:S]; d = np.sqrt((xx - S / 2 + .5) ** 2 + (yy - S / 2 + .5) ** 2)
    a = np.clip(1 - d / 26, 0, 1) ** 1.6 * 0.55
    save(to_img(np.zeros((S, S, 3)), a), "ball/ball_shadow.png")

def blur_img(im, r):
    return im.filter(ImageFilter.GaussianBlur(r))

def fx():
    S = 128
    # splash: 4 frames (expanding ring, crown, droplets)
    frames = []
    rng = np.random.default_rng(5)
    drops = [(rng.uniform(0, math.tau), rng.uniform(0.6, 1.0)) for _ in range(12)]
    for f in range(4):
        t = (f + 0.5) / 4.0
        im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im, 'RGBA')
        c = S / 2
        R = 10 + 40 * t; al = int(255 * (1 - t * 0.7))
        for w, col in ((7, (255, 255, 255, int(al * 0.35))), (4, (230, 248, 255, al)), (1, (120, 200, 240, al))):
            d.ellipse([c - R, c - R, c + R, c + R], outline=col, width=w)
        R2 = R * 0.55
        d.ellipse([c - R2, c - R2, c + R2, c + R2], outline=(255, 255, 255, int(al * 0.7)), width=3)
        for a, k in drops:
            rr = (14 + 40 * t * k); h = math.sin(t * math.pi) * 14 * k
            x, y = c + math.cos(a) * rr, c + math.sin(a) * rr * 0.9 - h
            r = 5.0 * (1 - t * 0.6)
            d.ellipse([x - r, y - r, x + r, y + r], fill=(235, 250, 255, int(al)))
            d.ellipse([x - r * 0.4 - 1, y - r * 0.6, x, y - r * 0.1], fill=(255, 255, 255, int(al)))
        if f < 2:
            jr = 12 + 14 * t
            for k in range(10):
                a = k * math.tau / 10 + 0.3; x0, y0 = c + math.cos(a) * 6, c + math.sin(a) * 6
                d.line([x0, y0, c + math.cos(a) * jr, c + math.sin(a) * jr - 16 * (1 - t)], fill=(240, 252, 255, 230), width=4)
        frames.append(blur_img(im, 0.6))
    strip = Image.new('RGBA', (S * 4, S), (0, 0, 0, 0))
    for i, im in enumerate(frames): strip.paste(im, (i * S, 0))
    save(strip, "fx/splash_4.png")
    # hole-in sparkle: 6 frames
    frames = []
    for f in range(6):
        t = (f + 0.5) / 6.0
        im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im, 'RGBA'); c = S / 2
        al = int(255 * (1 - t) ** 0.8)
        R = 8 + 46 * t
        d.ellipse([c - R, c - R, c + R, c + R], outline=(255, 236, 140, int(al * 0.8)), width=3)
        for k in range(8):
            a = k * math.tau / 8 + t * 0.6; L = 10 + 40 * t; w = 5 * (1 - t) + 1
            x, y = c + math.cos(a) * L, c + math.sin(a) * L
            d.polygon([(x, y - 9 * (1 - t) - 3), (x + w * 1.1, y), (x, y + 9 * (1 - t) + 3), (x - w * 1.1, y)], fill=(255, 245, 190, al))
            d.polygon([(x - 9 * (1 - t) - 3, y), (x, y + w * 1.1), (x + 9 * (1 - t) + 3, y), (x, y - w * 1.1)], fill=(255, 245, 190, al))
        g = Image.new('RGBA', (S, S), (0, 0, 0, 0)); ImageDraw.Draw(g).ellipse([c - 18, c - 18, c + 18, c + 18], fill=(255, 230, 120, int(al * 0.55)))
        im = Image.alpha_composite(blur_img(g, 8), im)
        frames.append(im)
    strip = Image.new('RGBA', (S * 6, S), (0, 0, 0, 0))
    for i, im in enumerate(frames): strip.paste(im, (i * S, 0))
    save(strip, "fx/hole_sparkle_6.png")
    # sand puff: 5 frames, soft round puffs expanding and fading, drifting up-right (light to lower right shading)
    frames = []
    rng = np.random.default_rng(9)
    pf = [(rng.uniform(0, math.tau), rng.uniform(0.3, 1.0), rng.uniform(0.7, 1.2)) for _ in range(9)]
    for f in range(5):
        t = (f + 0.4) / 5.0
        im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); c = S / 2
        for a, k, sz in pf:
            lay = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
            x = c + math.cos(a) * 34 * t * k; y = c + math.sin(a) * 28 * t * k - 14 * t
            r = (9 + 18 * t) * sz; al = int(215 * (1 - t) ** 1.2)
            d.ellipse([x - r + 2, y - r + 3, x + r + 2, y + r + 3], fill=(176, 142, 80, int(al * 0.8)))
            d.ellipse([x - r, y - r, x + r, y + r], fill=(233, 209, 150, al))
            d.ellipse([x - r * 0.7, y - r * 0.8, x + r * 0.2, y - r * 0.05], fill=(250, 238, 200, int(al * 0.7)))
            im = Image.alpha_composite(im, blur_img(lay, 2.2))
        frames.append(im)
    strip = Image.new('RGBA', (S * 5, S), (0, 0, 0, 0))
    for i, im in enumerate(frames): strip.paste(im, (i * S, 0))
    save(strip, "fx/sand_puff_5.png")

if __name__ == "__main__":
    rotors(); ball_shadow(); fx(); print("post ok")
