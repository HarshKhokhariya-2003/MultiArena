"""Number Clash post."""
import shutil
from arcade2_postlib import *
G = 'number_clash'
RAW = f'{SCR}/nc'
THEMES = {'ocean': ('EAF0FF', '26327A'), 'grape': ('F3EBFF', '4B2490'), 'ember': ('FFF0E2', '8A2E14')}
BAND = ["F5C34D", "F58A3C", "F0524D", "E05CB0", "9B5BE0", "397FE8", "35C9D6", "39B87F"]
for th in THEMES:
    for st in ('normal', 'selected', 'matched', 'locked'):
        shutil.copy(f'{RAW}/tile_{th}_{st}.png', os.path.join(OUT, G, f'tile_{th}_{st}.png'))
    shutil.copy(f'{SCR}/tray/tray_nc_{th}.png', os.path.join(OUT, G, f'plate_{th}.png'))
# digit atlas 5x5 cells of 192 (values 1..25 row-major), per theme: ink digits, engraved look
f = font(150)
for th, (tile, ink) in THEMES.items():
    at = Image.new('RGBA', (192 * 5, 192 * 5))
    for v in range(1, 26):
        cell = Image.new('RGBA', (192, 192))
        # light lip (below-right), main ink, soft top inner shade
        lip = Image.new('L', (192, 192), 0)
        ImageDraw.Draw(lip).text((96 + 2, 147 + 3), str(v), font=f, fill=255, anchor='ms')
        cell.alpha_composite(Image.merge('RGBA', (Image.new('L', (192, 192), 255),) * 3 + (lip.point(lambda p: int(p * 0.75)),)))
        m = Image.new('L', (192, 192), 0)
        ImageDraw.Draw(m).text((96, 147), str(v), font=f, fill=255, anchor='ms')
        inkc = hexa(ink)
        yy = np.mgrid[0:192, 0:192][0]
        g = 1.18 - 0.35 * np.clip((yy - 60) / 100.0, 0, 1)
        arr = np.zeros((192, 192, 4))
        arr[..., :3] = np.clip(inkc[None, None, :] * g[..., None], 0, 255)
        arr[..., 3] = np.asarray(m, float)
        cell.alpha_composite(Image.fromarray(arr.astype(np.uint8), 'RGBA'))
        at.paste(cell, (((v - 1) % 5) * 192, ((v - 1) // 5) * 192))
    save(at, G, f'digits_{th}.png')
# band dots (glossy gems, 64px)
def orb(hx, S=64, ss=4):
    N = S * ss
    yy, xx = np.mgrid[0:N, 0:N] / N * 2 - 1
    r = np.hypot(xx, yy)
    inside = np.clip((0.94 - r) * N / 2, 0, 1)
    base = hexa(hx)
    nz = np.sqrt(np.clip(1 - r ** 2, 0, 1))
    lam = np.clip(-0.45 * xx - 0.55 * yy + 0.7 * nz, 0, 1)
    c = base[None, None, :] * (0.45 + 0.75 * lam[..., None])
    hl = np.exp(-(((xx + 0.32) ** 2 + (yy + 0.38) ** 2) / 0.02)) * 0.85
    c = c + hl[..., None] * 255
    rim = np.clip((r - 0.78) / 0.16, 0, 1)
    c = c * (1 - 0.35 * rim[..., None])
    arr = np.dstack([np.clip(c, 0, 255), inside * 255]).astype(np.uint8)
    return Image.fromarray(arr, 'RGBA').resize((S, S), Image.LANCZOS)
for i, b in enumerate(BAND):
    save(orb(b), G, f'band_{i + 1}.png')
save(orb('F0524D', 96), G, 'badge_p1.png')
save(orb('3A82F0', 96), G, 'badge_p2.png')
# panels: dark glass 9-slice 192x124 (margin 48 x, 0 y)
def panel(w, h, line):
    S = 2
    m = rr_mask((w, h), (1, 1, w - 1, h - 1), 34)
    yy = np.mgrid[0:h, 0:w][0] / h
    arr = np.zeros((h, w, 4))
    top, bot = hexa('2A2F4A'), hexa('12152A')
    arr[..., :3] = top[None, None, :] * (1 - yy[..., None]) + bot[None, None, :] * yy[..., None]
    gl = np.asarray(rr_mask((w, h), (10, 6, w - 10, h * 0.42), 26), float) / 255 * 0.10
    arr[..., :3] += gl[..., None] * 255
    arr[..., 3] = np.asarray(m, float)
    im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGBA')
    ring = Image.new('RGBA', (w, h))
    mk = rr_mask((w, h), (1, 1, w - 1, h - 1), 34)
    mk2 = rr_mask((w, h), (5, 5, w - 5, h - 5), 30)
    rim = ImageChops.subtract(mk, mk2)
    ring = Image.new('RGBA', (w, h), line + (255,)); ring.putalpha(rim.point(lambda p: int(p * 0.85)))
    return Image.alpha_composite(im, ring)
save(panel(256, 124, (245, 195, 77)), G, 'panel_target.png')
save(panel(256, 124, (255, 255, 255)), G, 'panel_sum.png')
# claim button states (9-slice 256x120 margins 60/0)
def button(top, bot, edge):
    w, h = 256, 120
    m = rr_mask((w, h), (1, 1, w - 1, h - 1), 60)
    yy = np.mgrid[0:h, 0:w][0] / h
    arr = np.zeros((h, w, 4))
    t, b = hexa(top), hexa(bot)
    arr[..., :3] = t[None, None, :] * (1 - yy[..., None]) + b[None, None, :] * yy[..., None]
    gl = np.asarray(rr_mask((w, h), (14, 8, w - 14, h * 0.45), 44), float) / 255 * 0.28
    arr[..., :3] += gl[..., None] * 255
    arr[..., 3] = np.asarray(m, float)
    im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGBA')
    rim = ImageChops.subtract(m, rr_mask((w, h), (6, 6, w - 6, h - 6), 54))
    ring = Image.new('RGBA', (w, h), edge + (255,)); ring.putalpha(rim)
    return Image.alpha_composite(im, ring)
save(button('9CF0B4', '34B766', (230, 255, 236)), G, 'claim_ready.png')
save(button('6C7497', '454C6E', (190, 198, 224)), G, 'claim_idle.png')
save(button('F2806E', 'B83A3A', (255, 214, 206)), G, 'claim_locked.png')
# claim burst strip (green + gold) 8 x 256
strip = Image.new('RGBA', (256 * 8, 256))
for fi in range(8):
    t = fi / 7.0
    fr = Image.new('RGBA', (256, 256))
    d = ImageDraw.Draw(fr)
    r = 24 + 104 * t
    d.ellipse([128 - r, 128 - r, 128 + r, 128 + r], outline=(120, 240, 160, int(255 * (1 - t) ** 0.8)), width=max(2, int(16 * (1 - t))))
    for k in range(10):
        a = 2 * math.pi * k / 10 + 0.3
        r0 = 20 + 80 * t; r1 = r0 + 38 * (1 - t) + 6
        d.line([128 + math.cos(a) * r0, 128 + math.sin(a) * r0, 128 + math.cos(a) * r1, 128 + math.sin(a) * r1], fill=(255, 236, 150, int(255 * (1 - t))), width=int(10 * (1 - t) + 2))
    for k in range(8):
        a = 2 * math.pi * k / 8 + 0.1
        rr = 30 + 90 * t
        cx, cy = 128 + math.cos(a) * rr, 128 + math.sin(a) * rr
        s = 9 * (1 - t) + 2
        d.ellipse([cx - s, cy - s, cx + s, cy + s], fill=(255, 255, 255, int(255 * (1 - t))))
    fr = Image.alpha_composite(fr.filter(ImageFilter.GaussianBlur(3)), fr)
    strip.paste(fr, (256 * fi, 0))
save(strip, G, 'claim_burst_strip.png')
# wrong-claim flash: red X over a soft red disc 192
im = glow_blob((192, 192), lambda d: d.ellipse([30, 30, 162, 162], fill=255), 14, (240, 70, 70), 0.9)
d = ImageDraw.Draw(im)
d.line([58, 58, 134, 134], fill=(255, 235, 230, 255), width=16); d.line([134, 58, 58, 134], fill=(255, 235, 230, 255), width=16)
save(im, G, 'wrong_flash.png')
