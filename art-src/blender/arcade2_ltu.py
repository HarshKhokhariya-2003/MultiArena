"""Line Them Up discs. blender -b --python arcade2_ltu.py -- <rawdir>  -> disc_<col>.png / disc_<col>_plain.png (192px)"""
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arcade2_lib import *
raw = args()[0]
os.makedirs(raw, exist_ok=True)
COLS = {'red': 'F0524D', 'blue': '397FE8', 'green': '39B87F', 'yellow': 'F5C34D'}
GLY = {'red': 'circle', 'blue': 'square', 'green': 'triangle', 'yellow': 'diamond'}
S = 2 * 192 / 168.0


def glyph(kind, r, z0, z1, m):
    if kind == 'circle':
        n = 48
        pts = [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n)) for i in range(n)]
    elif kind == 'square':
        k = r * 0.9
        pts = [(-k, -k), (k, -k), (k, k), (-k, k)]
    elif kind == 'triangle':
        pts = [(0, r * 1.1), (-r * 1.05, -r * 0.8), (r * 1.05, -r * 0.8)]
    else:
        pts = [(0, r * 1.25), (r * 1.0, 0), (0, -r * 1.25), (-r * 1.0, 0)]
    return poly_prism('gl', pts, z0, z1, m, bev=0.025, bev_seg=3)


for name, hx in COLS.items():
    for plain in (False, True):
        reset(192, 192, samples=64)
        studio(0.5); bpy.context.scene.view_settings.exposure = -0.6
        base = lin(hx)
        body = mat('body', (*base, 1), rough=0.22, coat=1.0, coat_rough=0.03, spec=0.6)
        rim_m = mat('rim', tuple(min(1, c * 1.25 + 0.03) for c in base), rough=0.18, coat=1.0, coat_rough=0.03)
        dark = mat('dark', tuple(c * 0.55 for c in base), rough=0.3, coat=0.8)
        white = mat('white', (0.95, 0.95, 0.93, 1), rough=0.25, coat=1.0)
        d = cyl('disc', (0, 0, 0), 1.0, 0.30, body, seg=96)
        bevel(d, 0.12, 5)
        # raised outer rim ring
        bpy.ops.mesh.primitive_torus_add(major_radius=0.9, minor_radius=0.075, location=(0, 0, 0.15), major_segments=96, minor_segments=24)
        t = bpy.context.object
        assign(t, rim_m)
        smooth(t)
        # recessed inner face
        inner = cyl('inner', (0, 0, 0.145), 0.72, 0.03, dark, seg=96)
        inner2 = cyl('inner2', (0, 0, 0.158), 0.70, 0.03, body, seg=96)
        bevel(inner2, 0.015, 2)
        if not plain:
            glyph(GLY[name], 0.36, 0.16, 0.215, white)
        # light from upper-left over a top-down camera
        ortho(S, (0, 0, 10), (0, 0, 0))
        render(os.path.join(raw, f'disc_{name}{"_plain" if plain else ""}.png'))
