"""Hungry Hippos post. ~/.venvs/multiarena/bin/python arcade2_post_hh.py"""
import shutil
from arcade2_postlib import *
G = 'hungry_hippos'
RAW = f'{SCR}'
os.makedirs(os.path.join(OUT, G), exist_ok=True)
HIP = [dict(body='F27A7A', dark='C94F4F', belly='FAC0C0'), dict(body='7AA8F0', dark='4F7FCB', belly='B5D0FA')]
# heads / bodies / marbles / trays copy-through with trim-safe naming
for p in (1, 2):
    for n in ('open0', 'open1', 'open2', 'open3', 'open4', 'open5', 'happy', 'sad'):
        shutil.copy(f'{RAW}/hh/head_p{p}_{n}.png', os.path.join(OUT, G, f'head_p{p}_{n}.png'))
    shutil.copy(f'{RAW}/hhs/body_p{p}.png', os.path.join(OUT, G, f'body_p{p}.png'))
    shutil.copy(f'{RAW}/hhs/tray_p{p}.png', os.path.join(OUT, G, f'tray_p{p}.png'))
for i in range(7):
    shutil.copy(f'{RAW}/hhm/marble_{i}.png', os.path.join(OUT, G, f'marble_{i}.png'))
shutil.copy(f'{RAW}/hhm/marble_gold.png', os.path.join(OUT, G, 'marble_gold.png'))
# marble soft shadow (96px)
save(glow_blob((96, 96), lambda d: d.ellipse([14, 20, 82, 88], fill=255), 4, (0, 0, 0), 0.5), G, 'marble_shadow.png')
# neck: 180x64 tileable vertically, shaded like a cylinder with soft wrinkle rings; one per player
for p, pal in enumerate(HIP, 1):
    W, H = 180, 64
    xx = (np.mgrid[0:H, 0:W][1] + 0.5) / W * 2 - 1
    yy = np.mgrid[0:H, 0:W][0] / H
    body, dark, belly = hexa(pal['body']), hexa(pal['dark']), hexa(pal['belly'])
    nz = np.sqrt(np.clip(1 - xx ** 2, 0, 1))
    lam = np.clip(0.35 + 0.65 * nz - 0.25 * xx, 0, 1.15)
    ring = 0.5 + 0.5 * np.cos(yy * 2 * np.pi * 2)
    n = tile_noise(64, 1.5, 7 + p)
    noise = np.asarray(Image.fromarray((n * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC), float) / 255
    k = lam * (0.93 + 0.07 * ring[..., None][..., 0]) + 0.05 * (noise - 0.5)
    col = body[None, None, :] * k[..., None]
    side = np.clip((np.abs(xx) - 0.72) / 0.28, 0, 1)
    col = col * (1 - side[..., None] * 0.45) + dark[None, None, :] * side[..., None] * 0.45
    cen = np.clip(1 - np.abs(xx) / 0.5, 0, 1) ** 2 * 0.22
    col = col * (1 - cen[..., None]) + belly[None, None, :] * cen[..., None]
    arr = np.dstack([np.clip(col, 0, 255), np.where(np.abs(xx) < 1, 255, 0)]).astype(np.uint8)
    im = Image.fromarray(arr, 'RGBA')
    # soft side AA
    mask = np.clip((1 - np.abs(xx)) * W / 2, 0, 1) * 255
    im.putalpha(Image.fromarray(mask.astype(np.uint8)))
    save(im, G, f'neck_p{p}.png')
# bowls: add felt/grain/vignette/emblem details on top of the Blender render
def radial(n, cx, cy):
    yy, xx = np.mgrid[0:n, 0:n]
    return np.hypot(xx + 0.5 - cx, yy + 0.5 - cy), np.arctan2(yy + 0.5 - cy, xx + 0.5 - cx)
N = 1120
r, th = radial(N, N / 2, N / 2)
Rf = 470.0
for look in ('wood', 'candy', 'ice'):
    src = Image.open(f'{RAW}/hhs/bowl_{look}.png').convert('RGBA')
    arr = np.asarray(src, float)
    rgb = arr[..., :3]
    floor = (r < Rf - 6)
    rim = (r > Rf + 6) & (r < Rf + 52)
    # vignette inside bowl: darker towards rim, soft centre light
    vg = 1 - 0.20 * np.clip((r - 250) / 230.0, 0, 1) ** 1.6
    rgb = np.where(floor[..., None], rgb * vg[..., None], rgb)
    if look == 'wood':
        # felt fibres on floor + grain streaks around the rim
        n1 = np.asarray(Image.fromarray((tile_noise(256, 0.8, 21) * 255).astype(np.uint8)).resize((N, N), Image.BICUBIC), float) / 255
        rgb = np.where(floor[..., None], rgb * (0.94 + 0.12 * n1)[..., None], rgb)
        # rim grain: noise along angle (stretched), varying with radius
        g = tile_noise(512, 1.0, 5)
        ang = ((th + np.pi) / (2 * np.pi) * 512).astype(int) % 512
        rad = ((r - Rf) / 52 * 512 * 0.12).astype(int) % 512
        gv = g[rad, ang]
        gv2 = tile_noise(512, 6, 6)[(rad * 3) % 512, (ang // 8) % 512]
        gk = (0.86 + 0.20 * gv + 0.10 * gv2)
        rgb = np.where(rim[..., None], rgb * gk[..., None], rgb)
    if look == 'ice':
        n2 = np.asarray(Image.fromarray((tile_noise(256, 6, 3, 3) * 255).astype(np.uint8)).resize((N, N), Image.BICUBIC), float) / 255
        rgb = np.where(floor[..., None], rgb * (0.95 + 0.1 * n2)[..., None] + 6 * n2[..., None], rgb)
    out = np.dstack([np.clip(rgb, 0, 255), arr[..., 3]]).astype(np.uint8)
    im = Image.fromarray(out, 'RGBA')
    # faint centre ring guides (game draws its own; these are subtle printed lines)
    ov = Image.new('RGBA', im.size)
    d = ImageDraw.Draw(ov)
    for rr_, al in ((Rf * 0.5, 30), (Rf * 0.22, 36)):
        d.ellipse([N / 2 - rr_, N / 2 - rr_, N / 2 + rr_, N / 2 + rr_], outline=(255, 255, 255, al), width=4)
    im = Image.alpha_composite(im, ov)
    save(im, G, f'bowl_{look}.png')
# fx: chomp burst strip (8 x 256) white-gold, sparkle strip for gold marbles (6 x 192), crumbs: ring flash
strip = Image.new('RGBA', (256 * 8, 256))
for f in range(8):
    t = f / 7.0
    fr = Image.new('RGBA', (256, 256))
    d = ImageDraw.Draw(fr)
    rr_ = 26 + 100 * t
    d.ellipse([128 - rr_, 128 - rr_, 128 + rr_, 128 + rr_], outline=(255, 255, 255, int(235 * (1 - t) ** 0.8)), width=max(2, int(15 * (1 - t))))
    rng = np.random.default_rng(2)
    for k in range(12):
        a_ = 2 * math.pi * k / 12 + 0.2 + 0.1 * rng.random()
        r0 = 28 + 80 * t; r1 = r0 + 30 * (1 - t) + 6
        d.polygon([(128 + math.cos(a_) * r0 - 4 * (1 - t), 128 + math.sin(a_) * r0), (128 + math.cos(a_) * r1, 128 + math.sin(a_) * r1), (128 + math.cos(a_) * r0 + 4 * (1 - t), 128 + math.sin(a_) * r0)], fill=(255, 240, 180, int(255 * (1 - t))))
    fr = Image.alpha_composite(fr.filter(ImageFilter.GaussianBlur(3)), fr)
    strip.paste(fr, (256 * f, 0))
save(strip, G, 'chomp_burst_strip.png')
strip = Image.new('RGBA', (192 * 6, 192))
for f in range(6):
    t = f / 5.0
    fr = Image.new('RGBA', (192, 192))
    d = ImageDraw.Draw(fr)
    for k in range(5):
        a_ = 2 * math.pi * k / 5 + 0.4
        rr = 22 + 60 * t
        cx, cy = 96 + math.cos(a_) * rr, 96 + math.sin(a_) * rr
        s = (18 - 10 * t) * (0.6 + 0.4 * math.sin(math.pi * min(1, t * 1.6)))
        d.polygon([(cx, cy - s), (cx + s * 0.26, cy - s * 0.26), (cx + s, cy), (cx + s * 0.26, cy + s * 0.26), (cx, cy + s), (cx - s * 0.26, cy + s * 0.26), (cx - s, cy), (cx - s * 0.26, cy - s * 0.26)], fill=(255, 232, 120, int(255 * (1 - t * 0.7))))
    fr = Image.alpha_composite(fr.filter(ImageFilter.GaussianBlur(2.5)), fr)
    strip.paste(fr, (192 * f, 0))
save(strip, G, 'gold_sparkle_strip.png')
