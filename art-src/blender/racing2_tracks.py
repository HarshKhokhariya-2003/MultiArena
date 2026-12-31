"""Racing Cars track textures (seamless tiles, numpy/Pillow, original). Run with ~/.venvs/multiarena/bin/python.
4 px per game unit: a 512 tile covers 128x128 units."""
import os, math
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
OUT = '/Users/harshkhokhariya/Desktop/MultiArena/multiarena-godot/assets/sprites/racing2/tracks'
os.makedirs(OUT, exist_ok=True)
N = 512

def hx(h):
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32)

def noise(n, beta, seed):
    r = np.random.default_rng(seed)
    f = np.fft.fftfreq(n)[:, None] ** 2 + np.fft.fftfreq(n)[None, :] ** 2
    f[0, 0] = 1
    spec = np.fft.fft2(r.standard_normal((n, n))) / (f ** (beta / 2))
    spec[0, 0] = 0
    a = np.fft.ifft2(spec).real
    a = (a - a.min()) / (a.max() - a.min())
    return a.astype(np.float32)

def nrm(a):
    return (a - a.mean()) / (a.std() + 1e-6)

def shade(base, n1, n2=None, amt=.12, amt2=.06):
    a = nrm(n1) * amt
    if n2 is not None:
        a = a + nrm(n2) * amt2
    return np.clip(base[None, None, :] * (1 + a[..., None]), 0, 255)

def save(a, name):
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGB' if a.shape[2] == 3 else 'RGBA').save(f"{OUT}/{name}", optimize=True)

def wrap_blobs(shape, n, rmin, rmax, seed, soft=1.0):
    """Periodic soft blobs, returns 0..1"""
    r = np.random.default_rng(seed)
    h, w = shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    a = np.zeros(shape, np.float32)
    for _ in range(n):
        cx, cy = r.uniform(0, w), r.uniform(0, h)
        rad = r.uniform(rmin, rmax)
        dx = np.minimum(np.abs(xx - cx), w - np.abs(xx - cx)); dy = np.minimum(np.abs(yy - cy), h - np.abs(yy - cy))
        a = np.maximum(a, np.clip(1 - np.sqrt(dx * dx + dy * dy) / rad, 0, 1) ** soft * r.uniform(.5, 1))
    return a

def wrap_lines(img_arr, n, seed, col, alpha, length=(40, 140), width=1.2):
    r = np.random.default_rng(seed)
    im = Image.fromarray(np.clip(img_arr, 0, 255).astype(np.uint8))
    for dx in (-N, 0, N):
        for dy in (-N, 0, N):
            pass
    lay = Image.new('RGBA', (N * 3, N * 3), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    for _ in range(n):
        x, y = r.uniform(0, N), r.uniform(0, N); ang = r.uniform(0, math.tau)
        pts = [(x, y)]
        for _k in range(6):
            ang += r.uniform(-.7, .7); l = r.uniform(*length) / 6
            x += math.cos(ang) * l; y += math.sin(ang) * l; pts.append((x, y))
        for ox in (0, N, 2 * N):
            for oy in (0, N, 2 * N):
                d.line([(px + ox - N + N, py + oy) for px, py in pts], fill=(*col, alpha), width=int(max(1, width)))
    # fold the 3x3 canvas into one tile
    arr = np.array(lay).astype(np.float32)
    tile = np.zeros((N, N, 4), np.float32)
    for i in range(3):
        for j in range(3):
            tile = np.maximum(tile, arr[j * N:(j + 1) * N, i * N:(i + 1) * N])
    return tile

def overlay_rgba(base, rgba, strength=1.0):
    a = rgba[..., 3:4] / 255. * strength
    return base * (1 - a) + rgba[..., :3] * a

# ------------------------------------------------------------------ asphalt
def asphalt(name, hexc, wear=1.0, kind='fresh', seed=1):
    base = hx(hexc)
    n1 = noise(N, 1.4, seed); n2 = noise(N, 0.4, seed + 1)
    img = shade(base, n1, n2, .05, .16)
    # fine aggregate speckles
    sp = np.random.default_rng(seed + 2).random((N, N)).astype(np.float32)
    img = img * (1 + ((sp > .965) * .22 - (sp < .04) * .18)[..., None])
    # patches (repaired tarmac) and darker rubber zones
    patch = wrap_blobs((N, N), 5, 50, 110, seed + 3, soft=.5)
    patch = (patch > .55).astype(np.float32)
    patch = np.array(Image.fromarray((patch * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.5))).astype(np.float32) / 255
    pa = (-1 if kind in ('fresh', 'grand') else 1) * .06
    img *= (1 + patch[..., None] * (pa + .05 * wear))
    # cracks
    cr = wrap_lines(img, int(7 * wear), seed + 4, (14, 14, 16), 120, (60, 180), 1)
    img = overlay_rgba(img, cr, .8 if kind != 'grand' else .35)
    if kind == 'city':
        # manhole-ish stains and oil drips
        oil = wrap_blobs((N, N), 9, 8, 26, seed + 6, soft=1.6)
        img *= (1 - oil[..., None] * .22)
    if kind == 'desert':
        dr = noise(N, 2.2, seed + 7); sand = np.clip((dr - .72) * 5, 0, 1) * .22
        img = img * (1 - sand[..., None]) + hx('D8B77C')[None, None] * sand[..., None]
    if kind == 'forest':
        lv = wrap_blobs((N, N), 26, 3, 8, seed + 8, soft=.8)
        colr = np.array([90, 70, 30], np.float32)
        img = img * (1 - lv[..., None] * .5) + colr * lv[..., None] * .5
        mo = np.clip((noise(N, 2.4, seed + 9) - .74) * 5, 0, 1) * .4
        img = img * (1 - mo[..., None]) + hx('4B6B3A')[None, None] * mo[..., None]
    if kind == 'snow':
        salt = (np.random.default_rng(seed + 10).random((N, N)) > .985).astype(np.float32)
        salt = np.array(Image.fromarray((salt * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.7))).astype(np.float32) / 255
        img = img + salt[..., None] * 160
        wet = np.clip((noise(N, 2.4, seed + 11) - .55) * 4, 0, 1) * .25
        img = img * (1 - wet[..., None]) + np.array([50, 60, 75], np.float32) * wet[..., None]
    if kind == 'grand':
        # slightly darker, polished racing line stripe pattern across rubbered patches
        rub = np.clip((noise(N, 2.6, seed + 12) - .5) * 3, 0, 1) * .16
        img *= (1 - rub[..., None])
    save(img, name)

# ------------------------------------------------------------------ grounds
def grass(name, hexc, hexc2, seed, blade=True, stripes=0, dry=0.0):
    a, b = hx(hexc), hx(hexc2)
    n1 = noise(N, 2.2, seed); n2 = noise(N, 0.9, seed + 1)
    mix = np.clip((nrm(n1) * .5 + .5), 0, 1)[..., None]
    img = a * (1 - mix) + b * mix
    img = img * (1 + nrm(n2)[..., None] * .06)
    if dry:
        dd = np.clip((noise(N, 2.8, seed + 2) - .55) * 3, 0, 1)[..., None] * dry
        img = img * (1 - dd) + hx('B59B59')[None, None] * dd
    if stripes:
        yy = np.arange(N)[:, None] / N
        st = (np.floor(yy * stripes) % 2) * .07 - .035
        img = img * (1 + st[..., None])
    if blade:
        r = np.random.default_rng(seed + 3)
        lay = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
        for _ in range(5200):
            x, y = r.uniform(0, N), r.uniform(0, N); l = r.uniform(2, 5); an = r.uniform(-.5, .5) - math.pi / 2
            tone = r.choice([0, 1]); c = (0, 0, 0, 34) if tone == 0 else (255, 255, 200, 30)
            for ox in (-N, 0, N):
                for oy in (-N, 0, N):
                    xx, yy2 = x + ox, y + oy
                    if -6 < xx < N + 6 and -6 < yy2 < N + 6:
                        d.line([(xx, yy2), (xx + math.cos(an) * l, yy2 + math.sin(an) * l)], fill=c, width=1)
        img = overlay_rgba(img, np.array(lay).astype(np.float32))
    save(img, name)

def sand(name, hexc, seed, ripple=True, stones=True):
    base = hx(hexc)
    n1 = noise(N, 2.6, seed); n2 = noise(N, 1.0, seed + 1)
    img = shade(base, n1, n2, .06, .04)
    if ripple:
        yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
        warp = noise(N, 2.4, seed + 2) * 40
        r = np.sin((yy * .55 + xx * .25 + warp) * (2 * math.pi / 32 * 2))  # ensure period divides N
        r = np.sin(((yy + warp) / N * 16 + xx / N * 6) * math.tau)
        img *= (1 + r[..., None] * .035)
    sp = np.random.default_rng(seed + 3).random((N, N)).astype(np.float32)
    img = img * (1 + ((sp > .98) * .18 - (sp < .02) * .12)[..., None])
    if stones:
        st = wrap_blobs((N, N), 40, 2, 5, seed + 4, soft=.5)
        st = (st > .7).astype(np.float32)
        img = img * (1 - st[..., None] * .18)
    save(img, name)

def snow_tile(name, hexc, seed, drift=.05, glitter=True, blue=.0):
    base = hx(hexc)
    n1 = noise(N, 2.8, seed); n2 = noise(N, 1.2, seed + 1)
    img = shade(base, n1, n2, drift, .02)
    img = img + np.array([-10, 0, 8], np.float32) * (nrm(noise(N, 2.5, seed + 3)) * .5 + .5)[..., None] * (1 + blue)
    if glitter:
        sp = np.random.default_rng(seed + 2).random((N, N))
        g = (sp > .9975).astype(np.float32)
        g = np.array(Image.fromarray((g * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.8))).astype(np.float32) / 255
        img = img + g[..., None] * 200
    save(img, name)

def gravel(name, hexc, seed, size=(1.5, 3.2)):
    base = hx(hexc)
    img = shade(base, noise(N, 1.6, seed), None, .08)
    r = np.random.default_rng(seed + 1)
    lay = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    for _ in range(9000):
        x, y = r.uniform(0, N), r.uniform(0, N); rad = r.uniform(*size)
        tone = r.uniform(.55, 1.35)
        c = tuple(int(min(255, v * tone)) for v in base) + (200,)
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                xx, yy = x + ox, y + oy
                if -5 < xx < N + 5 and -5 < yy < N + 5:
                    d.ellipse([xx - rad, yy - rad, xx + rad, yy + rad], fill=c)
                    d.arc([xx - rad, yy - rad, xx + rad, yy + rad], 200, 340, fill=(0, 0, 0, 60))
    save(overlay_rgba(img, np.array(lay).astype(np.float32)), name)

def pavers(name, hexc, seed):
    """Concrete slab pavement for the city: 4x4 slabs with joints, stains and wear."""
    base = hx(hexc)
    img = shade(base, noise(N, 1.8, seed), noise(N, .6, seed + 1), .06, .05)
    n = 4; s = N // n
    yy, xx = np.mgrid[0:N, 0:N]
    joint = ((xx % s) < 2) | ((yy % s) < 2)
    slab = (xx // s + yy // s) % 2 * .035
    tone = np.random.default_rng(seed + 2).random((n, n)) * .08 - .04
    tmap = tone[(yy // s) % n, (xx // s) % n]
    img = img * (1 + (slab + tmap)[..., None])
    img[joint] *= .55
    st = wrap_blobs((N, N), 8, 20, 60, seed + 3, soft=1.2)
    img *= (1 - st[..., None] * .1)
    save(img, name)

def packed_snow_off(name, seed):
    snow_tile(name, 'F4F9FC', seed, drift=.03, blue=.3)

# ------------------------------------------------------------------ surface zones for the road
def dirt_road(name, hexc, seed):
    base = hx(hexc)
    img = shade(base, noise(N, 2.0, seed), noise(N, .8, seed + 1), .045, .09)
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
    # tyre ruts (periodic across tile in both directions so any heading works)
    rut = np.clip(np.sin(xx / N * 4 * math.tau + noise(N, 2.8, seed + 2) * 5) * .5 + .5, 0, 1) ** 3
    img *= (1 - rut[..., None] * .08)
    pe = wrap_blobs((N, N), 120, 2, 6, seed + 3, soft=.5); pe = (pe > .65)
    img[pe] *= .8
    save(img, name)

def ice_road(name, seed):
    base = hx('B9DDF5')
    img = shade(base, noise(N, 2.4, seed), noise(N, 1.0, seed + 1), .05, .03)
    cr = wrap_lines(img, 12, seed + 2, (255, 255, 255), 150, (40, 150), 1)
    img = overlay_rgba(img, cr, .9)
    cr2 = wrap_lines(img, 8, seed + 3, (110, 160, 205), 100, (60, 160), 2)
    img = overlay_rgba(img, cr2, .6)
    save(img, name)

def snow_road(name, seed):
    img = None
    base = hx('E3ECF3')
    img = shade(base, noise(N, 2.6, seed), noise(N, 1.0, seed + 1), .045, .03)
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
    rut = np.clip(np.sin(xx / N * 4 * math.tau + noise(N, 2.8, seed + 2) * 4) * .5 + .5, 0, 1) ** 3
    img *= (1 - rut[..., None] * .06); img[..., 2] += rut * 4
    save(img, name)

# ------------------------------------------------------------------ strips
def kerb(name, ca, cb, seed, wear=.5):
    """Kerb: 64 (across, 6 units) x 128 (along, 2 stripes = 12 units, so one stripe is 6x6 units). Across runs along X, road runs along Y."""
    w, h = 64, 128
    a, b = hx(ca), hx(cb)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    st = ((yy // 64) % 2)[..., None]
    img = a * (1 - st) + b * st
    img = img * (1 + (noise(128, 1.5, seed)[:h, :w] - .5)[..., None] * .22)
    # bevel: lighter inner edge, darker outer edge, dark seam between stripes
    edge = np.clip(xx / 6, 0, 1)
    img *= (.82 + .18 * edge[..., None]) * (1 - .0)
    seam = np.minimum(yy % 64, 63 - yy % 64)
    img *= (.55 + .45 * np.clip(seam / 3, 0, 1))[..., None]
    img[:, :3] *= .8
    sc = (np.random.default_rng(seed).random((h, w)) < .035 * wear)
    img[sc] *= .55
    # tyre rubber scuffs
    rub = wrap_blobs((h, w), 5, 4, 14, seed + 1, soft=2) * wear * .35
    img *= (1 - rub[..., None])
    save(img, name)

def dash(name, hexc, seed):
    """Centre line / edge line, RGBA 16 x 128: along-the-road repeats every 32 units (dash 60%). Used for the dashed centre line.
    Solid edge lines use edge.png (16x128 solid)."""
    w, h = 16, 128
    col = hx(hexc)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    on = np.clip(((h * .8 - yy) / 2.0), 0, 1) * np.clip(yy / 2.0, 0, 1)
    across = np.clip((w / 2 - np.abs(xx - w / 2 + .5)) / 1.2, 0, 1)
    wear = np.clip(noise(128, 1.4, seed)[:h, :w] * 1.4 - .1, .5, 1)
    wear *= (np.random.default_rng(seed).random((h, w)) > .06)
    al = on * across * wear * 255
    save(np.dstack([np.tile(col, (h, w, 1)), al]), name)

def edge_line(name, hexc, seed):
    w, h = 16, 128
    col = hx(hexc)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    across = np.clip((w / 2 - np.abs(xx - w / 2 + .5)) / 1.2, 0, 1)
    wear = np.clip(noise(128, 1.2, seed)[:h, :w] * 1.5 - .1, .45, 1) * (np.random.default_rng(seed).random((h, w)) > .05)
    save(np.dstack([np.tile(col, (h, w, 1)), across * wear * 235]), name)

def barrier(name, kind, ca, cb, seed):
    """Barrier strip, RGBA 32 (across, 8 units) x 128 (along, 32 units). Top view, outer edge at x=31."""
    w, h = 32, 128
    a, b = hx(ca), hx(cb)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    img = np.zeros((h, w, 3), np.float32); al = np.ones((h, w), np.float32) * 255
    rn = noise(128, 1.4, seed)[:h, :w]
    if kind == 'armco':      # steel guard rail with posts
        img[:] = a * (1 - ((yy // 16) % 2)[..., None]) + b * ((yy // 16) % 2)[..., None]
        rail = (xx > 6) & (xx < 20)
        base = np.where(rail[..., None], img * 1.0, img * .55)
        hi = np.clip(1 - np.abs(xx - 11) / 5, 0, 1)[..., None] * 30
        img = base + hi
        al = np.where((xx > 3) & (xx < 28), 255, 0).astype(np.float32)
        post = ((yy % 32) < 4) & (xx > 18) & (xx < 28)
        img[post] = np.array([60, 62, 66]); 
    elif kind == 'wall':     # painted concrete wall (alternating colour blocks)
        blk = ((yy // 32) % 2)[..., None]
        img = a * (1 - blk) + b * blk
        top = np.clip(1 - np.abs(xx - 14) / 9, 0, 1)[..., None]
        img = img * (.78 + .3 * top)
        img *= (.6 + .4 * np.clip(np.minimum(yy % 32, 31 - yy % 32) / 2, 0, 1))[..., None]
        al = np.where((xx > 3) & (xx < 27), 255, 0).astype(np.float32)
    elif kind == 'tyres':    # tyre wall
        img[:] = np.array([24, 24, 28])
        cell = 16
        cy = (yy % cell) - cell / 2 + .5; 
        for r_i, cx in enumerate((8, 24)):
            offs = 0 if r_i == 0 else 0
            ry = ((yy + (r_i * 8)) % cell) - cell / 2 + .5
            rr = np.sqrt((xx - cx) ** 2 + ry ** 2)
            ring = (rr < 7.4)
            hole = (rr < 3.4)
            tone = np.clip(1 - rr / 8, 0, 1)
            band = (((yy + r_i * 8) // cell) % 3 == 0)[..., None]
            tc = np.where(band, a * .85, np.array([38, 38, 44], np.float32))
            img = np.where(ring[..., None], tc * (.7 + .5 * tone[..., None]), img)
            img = np.where(hole[..., None], np.array([8, 8, 10]), img)
        al = np.where((xx > 0) & (xx < 31), 255, 0).astype(np.float32)
    elif kind == 'fence':    # wooden fence rail
        board = ((yy // 32) % 2)[..., None]
        img = a * (1 - board) + b * board
        grain = (np.sin(xx * 1.9 + rn * 8) * .5 + .5)[..., None]
        img = img * (.85 + .2 * grain)
        post = ((yy % 64) < 7)
        img[post] = b * .6
        al = np.where((xx > 8) & (xx < 24), 255, 0).astype(np.float32)
    elif kind == 'snowbank':
        img[:] = hx('F2F7FB')
        bump = np.clip(1 - np.abs(xx - 16) / 14, 0, 1) * (.8 + .4 * rn)
        img = img * (.8 + .22 * bump[..., None]) + np.array([0, 4, 10])
        stripe = ((yy // 32) % 2) * (np.abs(xx - 4) < 2.5)
        img[stripe.astype(bool)] = a
        al = np.clip(255 * np.clip((bump * 1.4), 0, 1) ** .5 * 1.3, 0, 255)
    elif kind == 'hay':      # desert sand-bag/wood barrier
        blk = ((yy // 32) % 2)[..., None]
        img = a * (1 - blk) + b * blk
        img = img * (.8 + .35 * rn[..., None]) * (.75 + .3 * np.clip(1 - np.abs(xx - 14) / 10, 0, 1))[..., None]
        sg = (yy % 32) < 2
        img[sg] *= .55
        al = np.where((xx > 3) & (xx < 28), 255, 0).astype(np.float32)
    # outer shadow side
    sh = np.clip((xx - 26) / 6, 0, 1)
    a2 = np.maximum(al, 80 * sh)
    img = np.where((al < 10)[..., None], 0, img)
    # feather
    al = np.array(Image.fromarray(a2.astype(np.uint8)).filter(ImageFilter.GaussianBlur(.6))).astype(np.float32)
    save(np.dstack([np.clip(img, 0, 255), al]), name)

def finish_tile(name):
    """Chequer, 2x2 cells of 32 px (8 units) -> 64x64, wear/rubber. Tile across the road; one tile = 16 units."""
    s = 32
    yy, xx = np.mgrid[0:64, 0:64]
    chk = (((xx // s) + (yy // s)) % 2)[..., None]
    img = np.array([244, 244, 240], np.float32) * (1 - chk) + np.array([26, 27, 31], np.float32) * chk
    img *= (1 + (noise(64, 1.4, 3) - .5)[..., None] * .18)
    img *= (.8 + .2 * np.clip(np.minimum(xx % s, s - 1 - xx % s) / 1.5, 0, 1))[..., None]
    save(img, name)

def grid_slot(name):
    """Starting-grid slot box (RGBA 128x64): a white painted bracket, 32x16 units, car sits inside; faded paint."""
    w, h = 128, 64
    lay = Image.new('RGBA', (w * 4, h * 4), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    c = (240, 240, 236, 235)
    t = 3 * 4
    d.rectangle([8 * 4, 6 * 4, 72 * 4, 6 * 4 + t], fill=c)
    d.rectangle([8 * 4, h * 4 - 6 * 4 - t, 72 * 4, h * 4 - 6 * 4], fill=c)
    d.rectangle([8 * 4, 6 * 4, 8 * 4 + t, h * 4 - 6 * 4], fill=c)
    im = np.array(lay.resize((w, h), Image.LANCZOS)).astype(np.float32)
    im[..., 3] *= np.clip(noise(128, 1.2, 9)[:h, :w] * 1.5 + .3, .45, 1)
    save(im, name)

# ------------------------------------------------------------------ the six tracks
THEMES = {
 'rookie': dict(ground=('4FA24A', '47953F'), off='6DBB5C', asphalt='43464F', line='F2F2F2', ka='E63946', kb='FFFFFF', ba='E8E8E8', bb='C23B3B'),
 'city': dict(asphalt='3A3D45', line='FFD84A', ka='FFFFFF', kb='7A7F8A', ba='F2F2F2', bb='FF8A3D'),
 'desert': dict(asphalt='4A4642', line='F5E6C8', ka='C0532B', kb='F5E6C8', ba='B8683A', bb='8C4A27', dirt='B07C45'),
 'forest': dict(asphalt='4A4B50', line='E8E4D0', ka='7A5A3A', kb='B49468', ba='7A5A3A', bb='4E3A24'),
 'snow': dict(asphalt='5A6270', line='FFFFFF', ka='2D7FD3', kb='FFFFFF', ba='2D7FD3', bb='FFFFFF'),
 'grand': dict(asphalt='35373D', line='FFFFFF', ka='E63946', kb='FFFFFF', ba='FFFFFF', bb='1D3F8C'),
}
# rookie
grass('rookie_ground.png', '4FA24A', '47953F', 101)
grass('rookie_off.png', '6DBB5C', '63B055', 102, stripes=0)
asphalt('rookie_asphalt.png', '43464F', 1.0, 'fresh', 103)
# city
pavers('city_ground.png', '6C7078', 111)
gravel('city_off.png', '8A8F98', 112, (1.2, 2.6))
asphalt('city_asphalt.png', '3A3D45', 1.3, 'city', 113)
# desert
sand('desert_ground.png', 'D9A862', 121)
sand('desert_off.png', 'E2BB78', 122, ripple=True, stones=True)
asphalt('desert_asphalt.png', '4A4642', 1.2, 'desert', 123)
dirt_road('desert_dirt.png', 'B07C45', 124)
# forest
grass('forest_ground.png', '2F6B3A', '295E33', 131, dry=.0)
grass('forest_off.png', '3F7F48', '37733F', 132)
asphalt('forest_asphalt.png', '4A4B50', 1.1, 'forest', 133)
# snow
snow_tile('snow_ground.png', 'E8F1F8', 141, drift=.035)
packed_snow_off('snow_off.png', 142)
asphalt('snow_asphalt.png', '5A6270', .9, 'snow', 143)
snow_road('snow_snow.png', 144)
ice_road('snow_ice.png', 145)
# grand
grass('grand_ground.png', '3C5A3F', '365239', 151, stripes=4)
grass('grand_off.png', '5C8A5F', '55825A', 152, stripes=8)
asphalt('grand_asphalt.png', '35373D', .6, 'grand', 153)
for k, t in THEMES.items():
    kerb(f'{k}_kerb.png', t['ka'], t['kb'], hash(k) % 1000 + 1)
    dash(f'{k}_dash.png', t['line'], 5)
    edge_line(f'{k}_edge.png', t['line'], 6)
barrier('rookie_barrier.png', 'armco', 'E8E8E8', 'C23B3B', 21)
barrier('city_barrier.png', 'wall', 'F2F2F2', 'FF8A3D', 22)
barrier('desert_barrier.png', 'hay', 'B8683A', '8C4A27', 23)
barrier('forest_barrier.png', 'fence', '7A5A3A', '4E3A24', 24)
barrier('snow_barrier.png', 'snowbank', '2D7FD3', 'FFFFFF', 25)
barrier('grand_barrier.png', 'tyres', 'FFFFFF', '1D3F8C', 26)
finish_tile('finish_chequer.png')
grid_slot('grid_slot.png')
print('tracks ok')
