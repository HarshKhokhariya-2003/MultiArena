"""Line Them Up post. ~/.venvs/multiarena/bin/python arcade2_post_ltu.py"""
import shutil
from arcade2_postlib import *
G = 'line_them_up'
RAW = f'{SCR}/ltu'
LOOKS = {'wood': dict(board='C79A5E', cell='E2BC84', edge='8A5A2B'), 'slate': dict(board='55678C', cell='7D90B8', edge='2B3858'), 'candy': dict(board='F7F0F8', cell='FFFFFF', edge='D07BB0')}
# discs (+ plain variants for the player palette's "no symbol" use)
for c in ('red', 'blue', 'green', 'yellow'):
    for suf in ('', '_plain'):
        shutil.copy(f'{RAW}/disc_{c}{suf}.png', os.path.join(OUT, G, f'disc_{c}{suf}.png')) if os.path.isdir(os.path.join(OUT, G)) else None
# disc shadow 192
sh = glow_blob((192, 192), lambda d: d.ellipse([24, 30, 168, 174], fill=255), 7, (0, 0, 0), 0.55)
save(sh, G, 'disc_shadow.png')
# cell sockets (160px = one cell; plate inset 8px) + alt (darker checker)
S = 160
for look, p in LOOKS.items():
    for alt in (0, 1):
        base = hexa(p['cell']) * (0.88 if alt else 1.0)
        if look == 'candy' and alt: base = hexa('F6DCEA')
        yy, xx = np.mgrid[0:S, 0:S]
        plate = rr_mask((S, S), (8, 8, S - 8, S - 8), 28)
        cx = cy = S / 2
        d = np.hypot(xx - cx + 0.5, yy - cy + 0.5)
        hole_r = S * 0.40
        # plate: subtle top-left light gradient
        g = 1.04 - 0.10 * ((xx + yy) / (2 * S))
        arr = np.zeros((S, S, 4), float)
        arr[..., :3] = base[None, None, :] * g[..., None]
        # hole: recessed: dark rim shadow upper-left, light lip lower-right
        hole = np.clip(hole_r + 0.5 - d, 0, 1)
        ang_light = ((xx - cx) * -0.7 + (yy - cy) * -0.7) / (d + 1e-6)  # +1 toward upper-left
        inner = np.clip(1 - d / hole_r, 0, 1)
        wall = np.clip((d - hole_r * 0.78) / (hole_r * 0.22), 0, 1)  # near wall
        hole_col = hexa({'wood':'5E3D1F','slate':'2F3C58','candy':'E7A9CB'}[look]) * (0.9 if alt else 1.0)
        wall_shade = 1.0 - 0.55 * wall * np.clip(ang_light * 0.5 + 0.55, 0, 1)
        hc = hole_col[None, None, :] * wall_shade[..., None]
        arr[..., :3] = arr[..., :3] * (1 - hole[..., None]) + hc * hole[..., None]
        # outer lip highlight ring lower-right of hole
        lip = np.clip(1 - np.abs(d - hole_r - 2.0) / 2.2, 0, 1) * np.clip(-ang_light * 0.5 + 0.5, 0, 1)
        arr[..., :3] = arr[..., :3] + lip[..., None] * 60
        arr[..., 3] = np.asarray(plate, float)
        im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGBA')
        save(im, G, f'cell_{look}{"_alt" if alt else ""}.png')
# board frames (9-slice, border 76 of 256; hollow centre)
for look in LOOKS:
    im = Image.open(f'{RAW}/frame_{look}.png')
    save(im, G, f'frame_{look}.png')
# board fill textures (tileable 256)
n = 256
yy, xx = np.mgrid[0:n, 0:n]
fills = {}
b = tile_noise(n, 1.2, 1)
w1 = tile_noise(n, 30, 2)
# wood: horizontal streaks
streak = np.asarray(Image.fromarray((tile_noise(n, 1.0, 3) * 255).astype(np.uint8)).resize((n, n)), float) / 255
rng = np.random.default_rng(5)
rows = rng.random((n, 1))
rows = np.asarray(Image.fromarray((rows * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8)), float) / 255
wood = 0.80 + 0.25 * (0.6 * rows + 0.4 * tile_noise(n, 5, 4)) + 0.03 * (b - 0.5)
fills['wood'] = (hexa('C79A5E'), wood)
slate = 0.9 + 0.22 * (tile_noise(n, 14, 6, 3) - 0.5) + 0.05 * (b - 0.5)
fills['slate'] = (hexa('55678C'), slate)
dots = np.zeros((n, n))
for cx in (64, 192):
    for cy in (64, 192):
        dots += np.clip(1 - np.hypot(xx - cx, yy - cy) / 18.0, 0, 1)
for cx, cy in ((0, 0), (128, 128), (256, 0), (0, 256), (256, 256)):
    dots += np.clip(1 - np.hypot(xx - cx, yy - cy) / 18.0, 0, 1) * 0
candy = 1.0 - 0.05 * np.clip(dots, 0, 1) + 0.015 * (b - 0.5)
fills['candy'] = (hexa('F7F0F8'), candy)
for look, (col, k) in fills.items():
    arr = np.zeros((n, n, 4))
    arr[..., :3] = col[None, None, :] * k[..., None]
    arr[..., 3] = 255
    save(Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGBA').convert('RGB'), G, f'fill_{look}.png')
# win line glow: 256x64 horizontal capsule, white-gold (tint, scale x to line length, rotate)
im = glow_blob((256, 64), lambda d: d.rounded_rectangle([20, 22, 236, 42], 10, fill=255), 7, (255, 236, 160), 1.3)
core = glow_blob((256, 64), lambda d: d.rounded_rectangle([28, 28, 228, 36], 4, fill=255), 2, (255, 255, 255), 1.0)
im = Image.alpha_composite(im, core)
save(im, G, 'win_line.png')
# win ring 192: gold ring + soft halo (draw behind/around a disc)
def ring(d):
    d.ellipse([18, 18, 174, 174], outline=255, width=11)
r1 = glow_blob((192, 192), ring, 5, (255, 214, 90), 1.5)
r2 = glow_blob((192, 192), lambda d: d.ellipse([18, 18, 174, 174], outline=255, width=4), 1, (255, 250, 220), 1.0)
save(Image.alpha_composite(r1, r2), G, 'win_ring.png')
# last-move marker ring (thin)
save(glow_blob((192, 192), lambda d: d.ellipse([14, 14, 178, 178], outline=255, width=6), 1.6, (255, 214, 90), 1.0), G, 'last_ring.png')
# sparkle burst frames 6 x 192 for a scored line (strip)
strip = Image.new('RGBA', (192 * 6, 192))
for f in range(6):
    t = f / 5.0
    fr = Image.new('RGBA', (192, 192))
    rng = np.random.default_rng(11)
    d = ImageDraw.Draw(fr)
    for k in range(12):
        a = 2 * math.pi * k / 12 + 0.2
        r0 = 30 + 62 * t
        r1_ = r0 + 14 * (1 - t) + 4
        d.line([96 + math.cos(a) * r0, 96 + math.sin(a) * r0, 96 + math.cos(a) * r1_, 96 + math.sin(a) * r1_], fill=(255, 226, 120, int(255 * (1 - t))), width=int(7 * (1 - t) + 2))
    fr = fr.filter(ImageFilter.GaussianBlur(0.6))
    strip.paste(fr, (192 * f, 0))
save(strip, G, 'burst_strip.png')
