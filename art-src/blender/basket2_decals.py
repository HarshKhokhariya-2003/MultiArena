"""Backboard face decals (732x420 = 1.83 x 1.05 m at 400 px/m) + pane masks, plain Python (Pillow+NumPy).
  ~/.venvs/multiarena/bin/python basket2_decals.py   -> scratch bb2/board_<court>.png (colour) and boardmask_<court>.png (alpha: 255 opaque, lower = glass)
Court ids/colours from BbData.COURTS. Arena/rooftop/neon = glass panes, street = painted steel plate, beach = painted wood planks."""
import os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
TMP = '/private/tmp/claude-501/s/955192614905/scratchpad/bb2'
W, H = 732, 420; PPM = 400.0
COURTS = {  # board colour, trim colour, kind, glass alpha
 'arena': ('#F4F7FF', '#E8501C', 'glass', 0.40), 'street': ('#D9DEE6', '#2B2D42', 'steel', 1.0),
 'rooftop': ('#F2F4F7', '#1E4FD9', 'glass', 0.42), 'neon': ('#1A1038', '#FF3DA1', 'glass_dark', 0.62),
 'beach': ('#FFFFFF', '#00A6A6', 'wood', 1.0)}
def hexc(h): h = h.lstrip('#'); return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))
def make(cid):
    bc, tc, kind, ga = COURTS[cid]; bc = np.array(hexc(bc), np.float32); tcc = hexc(tc)
    rng = np.random.RandomState(7)
    img = np.ones((H, W, 3), np.float32) * bc
    if kind == 'steel':
        n = np.array(Image.fromarray(rng.randn(H // 2, W // 2).astype(np.float32)).resize((W, H), Image.BICUBIC))
        img *= (1 + 0.012 * n)[..., None]
        yy = np.linspace(0, 1, H)[:, None]; img *= (0.96 + 0.06 * np.sin(yy * 20 + rng.rand()))[..., None]
    if kind == 'wood':
        for k in range(0, W, 61):
            img[:, k:k + 2] *= 0.82
        g = np.array(Image.fromarray(rng.randn(H // 4, W // 40).astype(np.float32)).resize((W, H), Image.BICUBIC))
        img *= (1 + 0.03 * g)[..., None]; img[..., 2] *= 0.985
    if kind == 'glass':
        # faint silvery-blue tint with soft diagonal sheen
        xx, yy = np.meshgrid(np.linspace(0, 1, W), np.linspace(0, 1, H))
        sh = np.clip(1 - np.abs((xx * 0.9 + yy * 0.5) % 1.0 - 0.28) / 0.06, 0, 1) * 0.10
        img = img * 0.97 + sh[..., None] * 255 * 0.6
    if kind == 'glass_dark':
        xx, yy = np.meshgrid(np.linspace(0, 1, W), np.linspace(0, 1, H))
        img = img * (0.8 + 0.5 * yy[..., None] * 0.4) + np.array([20, 8, 40]) * np.clip(1 - np.abs(xx - yy * 0.5 - 0.35) / 0.07, 0, 1)[..., None]
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).convert('RGB')
    mask = Image.new('L', (W, H), int(255 * ga))
    d = ImageDraw.Draw(im); dm = ImageDraw.Draw(mask)
    P = lambda m: int(m * PPM)
    # aluminium / painted frame all round (opaque)
    fw = P(0.05)
    fcol = {'glass': (214, 220, 232), 'glass_dark': (46, 32, 84), 'steel': (150, 156, 168), 'wood': (232, 232, 226)}[kind]
    d.rectangle([0, 0, W, H], outline=fcol, width=fw); dm.rectangle([0, 0, W, H], outline=255, width=fw)
    d.rectangle([fw - 2, fw - 2, W - fw + 1, H - fw + 1], outline=tuple(int(c * 0.6) for c in fcol), width=2)
    # trim border line inside the frame (opaque) + shooter's square
    t = P(0.022); o = fw + P(0.03)
    d.rectangle([o, o, W - o, H - o], outline=tcc, width=t); dm.rectangle([o, o, W - o, H - o], outline=255, width=t)
    cx = W // 2; rim_y = H - P(0.15)       # rim height is 0.15 m above the board bottom edge
    sq = [cx - P(0.30), rim_y - P(0.45), cx + P(0.30), rim_y]
    d.rectangle(sq, outline=tcc, width=t + 2); dm.rectangle(sq, outline=255, width=t + 2)
    if kind == 'glass_dark':   # neon tube glow around trim
        gl = Image.new('RGB', (W, H), (0, 0, 0)); gd = ImageDraw.Draw(gl)
        gd.rectangle([o, o, W - o, H - o], outline=tcc, width=t * 2); gd.rectangle(sq, outline=tcc, width=t * 2)
        gl = gl.filter(ImageFilter.GaussianBlur(7))
        a = np.array(im).astype(np.float32) + np.array(gl).astype(np.float32) * 0.9
        im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
        d = ImageDraw.Draw(im); d.rectangle([o, o, W - o, H - o], outline=(255, 235, 245), width=max(2, t // 3)); d.rectangle(sq, outline=(255, 235, 245), width=max(2, t // 3))
    if kind == 'steel':
        for (x, y) in [(o + 16, o + 16), (W - o - 16, o + 16), (o + 16, H - o - 16), (W - o - 16, H - o - 16), (cx, o + 16), (cx, H - o - 16)]:
            d.ellipse([x - 5, y - 5, x + 5, y + 5], fill=(110, 116, 128), outline=(70, 74, 84))
        # worn paint scuffs
        for _ in range(40):
            x, y = rng.randint(0, W), rng.randint(0, H); d.line([x, y, x + rng.randint(4, 22), y + rng.randint(-3, 3)], fill=(176, 182, 192), width=1)
    mask = mask.point(lambda v: v)
    im.save(f'{TMP}/board_{cid}.png'); mask.save(f'{TMP}/boardmask_{cid}.png')
if __name__ == '__main__':
    for c in COURTS: make(c); print(c)
