"""Triple Match post."""
import shutil
from arcade2_postlib import *
G = 'triple_match'
RAW = f'{SCR}/tm'
KINDS = [('circle', 'F0524D'), ('triangle', 'F5C34D'), ('square', '397FE8'), ('star', 'F58A3C'), ('diamond', '39B87F'), ('heart', 'E05CB0'), ('hex', '7959CF')]
THEMES = {'mint': 'F4FBEF', 'night': 'E7ECFA', 'sunset': 'FFF3E4'}
S = 192
# gems with a thin dark contour for readability on light tiles
for i, (sh, hx) in enumerate(KINDS):
    im = Image.open(f'{RAW}/gem_{sh}.png').convert('RGBA')
    a = im.split()[3]
    grown = a.filter(ImageFilter.MaxFilter(5))
    ol = Image.new('RGBA', im.size, shade(tuple(int(v) for v in hexa(hx)), 0.45) + (255,))
    ol.putalpha(grown)
    out = Image.alpha_composite(ol, im)
    save(out, G, f'gem_{i}_{sh}.png')
# one soft contact shadow (use under every gem, offset ~ (0, 0.05 r))
save(glow_blob((S, S), lambda d: d.ellipse([22, 34, 170, 178], fill=255), 8, (0, 0, 0), 0.38), G, 'gem_shadow.png')
# plates (rounded tile bodies)
for th, hx in THEMES.items():
    base = hexa(hx)
    yy, xx = np.mgrid[0:S, 0:S]
    m = np.asarray(rr_mask((S, S), (1, 1, S - 1, S - 1), 30), float) / 255
    inner = np.asarray(rr_mask((S, S), (6, 6, S - 7, S - 14), 26), float) / 255
    g = 1.0 - 0.10 * (yy / S) ** 1.5
    arr = np.zeros((S, S, 4))
    edge = base * 0.80
    face = base[None, None, :] * g[..., None]
    arr[..., :3] = edge[None, None, :] * (1 - inner[..., None]) + face * inner[..., None]
    # top gloss
    gl = np.asarray(rr_mask((S, S), (14, 10, S - 14, 52), 22), float) / 255 * 0.30
    arr[..., :3] = arr[..., :3] * (1 - gl[..., None]) + 255 * gl[..., None]
    arr[..., 3] = m * 255
    save(Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGBA'), G, f'plate_{th}.png')
# selected / matched glow: 256 canvas, plate occupies centre 192
def glow(col, w):
    ring = glow_blob((256, 256), lambda d: d.rounded_rectangle([32, 32, 224, 224], 30, outline=255, width=w), 7, col, 1.5)
    core = glow_blob((256, 256), lambda d: d.rounded_rectangle([32, 32, 224, 224], 30, outline=255, width=max(3, w // 2)), 0.8, (255, 255, 255), 0.9)
    return Image.alpha_composite(ring, core)
save(glow((255, 208, 70), 9), G, 'glow_selected.png')
save(glow((110, 235, 140), 9), G, 'glow_matched.png')
# combo burst: 8 frames x 256 (starburst ring + sparkles), gold/white
strip = Image.new('RGBA', (256 * 8, 256))
for f in range(8):
    t = f / 7.0
    fr = Image.new('RGBA', (256, 256))
    d = ImageDraw.Draw(fr)
    rng = np.random.default_rng(3)
    # shock ring
    r = 30 + 100 * t
    d.ellipse([128 - r, 128 - r, 128 + r, 128 + r], outline=(255, 226, 130, int(255 * (1 - t) ** 0.8)), width=max(2, int(14 * (1 - t))))
    # rays
    for k in range(14):
        a = 2 * math.pi * k / 14 + 0.15
        r0 = 20 + 85 * t
        r1 = r0 + 40 * (1 - t) ** 0.7 + 6
        d.line([128 + math.cos(a) * r0, 128 + math.sin(a) * r0, 128 + math.cos(a) * r1, 128 + math.sin(a) * r1], fill=(255, 245, 190, int(255 * (1 - t))), width=int(9 * (1 - t) + 2))
    # 4-point sparkles
    for k in range(6):
        a = 2 * math.pi * k / 6 + 0.5
        rr = 40 + 78 * t + rng.random() * 10
        cx, cy = 128 + math.cos(a) * rr, 128 + math.sin(a) * rr
        s = (14 + 6 * math.sin(math.pi * t)) * (1 - 0.5 * t)
        d.polygon([(cx, cy - s), (cx + s * 0.28, cy - s * 0.28), (cx + s, cy), (cx + s * 0.28, cy + s * 0.28), (cx, cy + s), (cx - s * 0.28, cy + s * 0.28), (cx - s, cy), (cx - s * 0.28, cy - s * 0.28)], fill=(255, 255, 255, int(255 * (1 - t * 0.8))))
    glowl = fr.filter(ImageFilter.GaussianBlur(3))
    fr = Image.alpha_composite(glowl, fr)
    strip.paste(fr, (256 * f, 0))
save(strip, G, 'combo_burst_strip.png')
# trays (9-slice)
for th in THEMES:
    shutil.copy(f'{SCR}/tray/tray_tm_{th}.png', os.path.join(OUT, G, f'tray_{th}.png'))
