"""Basketball equirect body skins (512x256 deliverable + 1024x512 scratch albedo/height/emit), plain Python (NumPy+Pillow).
Convention = games/pool/ball_sphere.gdshader: u = 0.5 - atan2(v.z, v.y)/2pi, t = acos(v.x)/pi (pole axis = body x).
  ~/.venvs/multiarena/bin/python basket2_tex.py
Pebbles are 3D cellular noise sampled on the sphere (no pole pinching); seams are analytic circles."""
import os, math
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(os.path.join(HERE, '..', '..', 'multiarena-godot', 'assets', 'sprites', 'basket2'))
TMP = '/private/tmp/claude-501/s/955192614905/scratchpad/bb2'
BALLS = {  # id: (primary, seam, accent, pattern) from BbData.BALLS
 'classic': ('#F28A2E', '#1B1B1B', '#FFC48A', 'classic'), 'midnight': ('#22242B', '#C9CED8', '#5A6070', 'panel'),
 'crimson': ('#C8283A', '#FFFFFF', '#FF8A96', 'stripe'), 'ocean': ('#2A74D6', '#E8F3FF', '#8CC0FF', 'panel'),
 'golden': ('#E8B730', '#6B4300', '#FFF0A6', 'classic'), 'neon': ('#15171F', '#39FF88', '#FF3DA1', 'neon'),
 'galaxy': ('#34196B', '#E7B8FF', '#FFD9A8', 'galaxy'), 'frost': ('#DDF1FF', '#3C86B8', '#9ED6FF', 'frost')}
def hexc(h): h = h.lstrip('#'); return np.array([int(h[i:i+2], 16) / 255 for i in (0, 2, 4)], np.float32)
def dirs(W, H):
    j, i = np.mgrid[0:H, 0:W]
    th = (j + 0.5) / H * math.pi; ph = (0.5 - (i + 0.5) / W) * 2 * math.pi
    return np.stack([np.cos(th), np.sin(th) * np.cos(ph), np.sin(th) * np.sin(ph)], -1).astype(np.float32)
def hash3(ix, iy, iz, k):
    h = (ix * 73856093) ^ (iy * 19349663) ^ (iz * 83492791) ^ (k * 2654435761)
    h = (h ^ (h >> 13)) * 1274126177
    h = h ^ (h >> 16)
    return (h & 0xFFFF).astype(np.float32) / 65535.0
def voronoi(p):
    ip = np.floor(p).astype(np.int64); f = p - ip
    d1 = np.full(p.shape[:-1], 9.0, np.float32); d2 = d1.copy()
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                ix, iy, iz = ip[..., 0] + dx, ip[..., 1] + dy, ip[..., 2] + dz
                o = np.stack([hash3(ix, iy, iz, 1) + dx, hash3(ix, iy, iz, 2) + dy, hash3(ix, iy, iz, 3) + dz], -1)
                d = np.sqrt(((o - f) ** 2).sum(-1))
                m = d < d1; d2 = np.where(m, d1, np.minimum(d2, d)); d1 = np.where(m, d, d1)
    return d1, d2
def ring(v, n, off, half):
    n = np.array(n, np.float32); rho = math.sqrt(max(1e-4, 1 - off * off))
    d = np.abs((v * n).sum(-1) - off) / rho
    return np.clip(1.0 - (d - half) / (half * 0.55 + 1e-4), 0, 1) * (d < half * 3.2)
def sm(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def make(bid, W=1024, H=512):
    pr, se, ac, pat = [hexc(c) if c.startswith('#') else c for c in BALLS[bid]]
    v = dirs(W, H)
    rng = np.random.RandomState(abs(hash(bid)) % 9999)
    d1, d2 = voronoi(v * 58.0)
    peb = sm(0.0, 0.30, d2 - d1)                     # 1 on pebble dome, 0 in the grooves
    mott = voronoi(v * 6.0)[0]
    base = np.ones((H, W, 3), np.float32) * pr
    base *= (0.94 + 0.10 * (1 - mott))[..., None]
    emit = np.zeros((H, W, 3), np.float32)
    seam = np.zeros((H, W), np.float32)
    hw = 0.030
    A = 0.9; ca, sa = math.cos(A), math.sin(A); O = -ca * 0.62 + sa * 0.78
    for n, off in (((1, 0, 0), 0.0), ((0, 1, 0), 0.0), ((0, -ca, sa), O), ((0, ca, sa), O)):
        seam = np.maximum(seam, ring(v, n, off, hw))
    if pat == 'stripe':
        band = ring(v, (1, 0, 0), 0.0, 0.17)
        base = base * (1 - band[..., None]) + ac * band[..., None]
    if pat == 'frost':
        for o in (0.45, -0.45):
            b = ring(v, (1, 0, 0), o, 0.06); base = base * (1 - b[..., None]) + ac * b[..., None]
        sp = (hash3((v[..., 0] * 90).astype(np.int64), (v[..., 1] * 90).astype(np.int64), (v[..., 2] * 90).astype(np.int64), 7) > 0.985)
        base = np.where(sp[..., None], np.minimum(1, base + 0.15), base)
    if pat == 'galaxy':
        neb = voronoi(v * 3.0)[0]; neb2 = voronoi(v * 7.0 + 11)[0]
        c2 = np.array([0.55, 0.20, 0.62], np.float32)
        base = base * (1 - 0.35 * sm(0.2, 1.1, neb2)[..., None]) + c2 * (0.5 * sm(0.5, 1.0, 1 - neb)[..., None])
        cell = voronoi(v * 26.0)  # stars: tiny dots inside random cells
        st = (cell[0] < 0.07) & (hash3(*(np.floor(v * 26.0).astype(np.int64)[..., k] for k in range(3)), 9) > 0.55)
        base = np.where(st[..., None], ac * 0.95 + 0.05, base)
        st2 = cell[0] < 0.05
        base = np.where((st2 & (hash3(*(np.floor(v * 26.0).astype(np.int64)[..., k] for k in range(3)), 4) > 0.8))[..., None], se, base)
    if pat == 'neon':
        for n, col in (((1, 0, 0), se), ((0, 1, 0), ac), ((0, 0, 1), se)):
            g = ring(v, n, 0.0, 0.085) * 0.55
            emit += g[..., None] * col * 0.5
        base = base + emit * 0.35
    # pebbles: darken grooves slightly, lighten domes; seams drawn on top
    shade = (0.80 + 0.20 * peb) if pat in ('classic', 'panel', 'stripe', 'neon', 'frost') else (0.965 + 0.035 * peb)
    base = base * shade[..., None]
    sd = ring(v, (1, 0, 0), 0.0, hw * 0.0 + 0.0)  # placeholder to keep shape
    sc = np.clip(seam * 1.05, 0, 1)[..., None]
    base = base * (1 - sc) + se * sc
    if pat == 'neon': emit = emit + sc * se * 0.9
    # seam groove darkening edge
    edge = np.clip(ring(v, (1, 0, 0), 0.0, hw * 1.9) * 0 , 0, 1)
    height = np.clip(0.55 + 0.45 * peb - 0.55 * np.clip(seam * 1.4, 0, 1), 0, 1)
    return np.clip(base, 0, 1), np.clip(emit, 0, 1), height
def u8(a): return Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))
if __name__ == '__main__':
    for b in BALLS:
        alb, emit, hgt = make(b)
        u8(alb).save(f'{TMP}/skin_{b}.png'); u8(hgt).save(f'{TMP}/height_{b}.png'); u8(emit).save(f'{TMP}/emit_{b}.png')
        im = u8(alb).resize((512, 256), Image.LANCZOS).convert('RGB')
        if b == 'classic': im.save(os.path.join(OUT, 'basketball_equirect.png'), optimize=True)
        im.save(os.path.join(OUT, f'basketball_equirect_{b}.png'), optimize=True); print(b)
