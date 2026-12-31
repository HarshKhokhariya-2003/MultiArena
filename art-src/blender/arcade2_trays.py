"""9-slice trays (192x192, border 48px, filled recessed floor) for Triple Match + Number Clash.
blender -b --python arcade2_trays.py -- <rawdir>"""
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arcade2_lib import *
raw = args()[0]
os.makedirs(raw, exist_ok=True)
T = {'tm_mint': ('3E8E57', '2B6B40'), 'tm_night': ('7B8BD0', '39457F'), 'tm_sunset': ('B2445A', '7E2A3D'),
     'nc_ocean': ('1B2B80', '121C5A'), 'nc_grape': ('3C1C78', '2A1055'), 'nc_ember': ('7A2A14', '541A0C')}
for name, (rim, floor) in T.items():
    reset(192, 192, samples=64)
    studio(0.5)
    bpy.context.scene.view_settings.exposure = -0.4
    mr = mat('rim', lin(rim), rough=0.25, coat=1.0, coat_rough=0.04)
    mf = mat('floor', lin(floor), rough=0.5, coat=0.2)
    S = 1.92
    outer = rounded_box('o', S, S, 0.34, 0.72, (0, 0, 0), mr, seg=8)
    inner = rounded_box('i', S - 0.96, S - 0.96, 1.0, 0.26, (0, 0, 0.28), None, seg=2)
    mod = outer.modifiers.new('b', 'BOOLEAN'); mod.operation = 'DIFFERENCE'; mod.object = inner; mod.solver = 'EXACT'
    bpy.context.view_layer.objects.active = outer; outer.select_set(True)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(inner)
    flat_smooth(outer)
    fl = rounded_box('f', S - 0.7, S - 0.7, 0.2, 0.24, (0, 0, -0.04), mf, seg=2)
    flat_smooth(fl)
    ortho(S, (0, 0, 10), (0, 0, 0))
    render(os.path.join(raw, f'tray_{name}.png'))
