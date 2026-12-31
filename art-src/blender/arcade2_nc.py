"""Number Clash tiles. blender -b --python arcade2_nc.py -- <rawdir> -> tile_<theme>_<state>.png (333x303; 1 px = 0.667 game unit)"""
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arcade2_lib import *
raw = args()[0]
os.makedirs(raw, exist_ok=True)
THEMES = {'ocean': 'EAF0FF', 'grape': 'F3EBFF', 'ember': 'FFF0E2'}
W, H = 3.33, 3.03
STATES = {'normal': (None, 1.0), 'selected': ('F5C34D', 1.0), 'matched': ('6BE08B', 1.0), 'locked': ('9AA0B0', 0.78)}
for th, hx in THEMES.items():
    for st, (rimc, dim) in STATES.items():
        reset(333, 303, samples=64)
        studio(0.5)
        bpy.context.scene.view_settings.exposure = -0.62
        base = [c * dim for c in lin(hx)]
        if st == 'locked':
            g = sum(base) / 3
            base = [g * 0.7 + c * 0.3 for c in base]
        face = mat('face', (*base, 1), rough=0.35, coat=0.8, coat_rough=0.08)
        rimc_l = lin(rimc) if rimc else [c * 0.72 for c in base]
        rim = mat('rim', (*rimc_l, 1), rough=0.22, coat=1.0, coat_rough=0.04)
        rw = 0.20 if rimc else 0.09
        body = rounded_box('b', W - 0.02, H - 0.02, 0.30, 0.46, (0, 0, 0), rim, seg=8)
        flat_smooth(body)
        # inset face slab (a touch higher than the rim for a raised look)
        fc = rounded_box('f', W - 0.02 - 2 * rw, H - 0.02 - 2 * rw, 0.30, 0.46 - rw * 0.7, (0, 0, 0.045), face, seg=6)
        flat_smooth(fc)
        # slightly crowned face: bevel shading from the modifier. add a thin glossy highlight bar
        ortho(3.4, (0, 0, 10), (0, 0, 0))
        render(os.path.join(raw, f'tile_{th}_{st}.png'))
