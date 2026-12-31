"""Line Them Up board frames (9-slice source 256x256, border 76px, hollow centre).  blender -b --python arcade2_ltu_board.py -- <rawdir>"""
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arcade2_lib import *
import common as C
raw = args()[0]
os.makedirs(raw, exist_ok=True)
for look in ('wood', 'slate', 'candy'):
    reset(256, 256, samples=64)
    studio(0.5)
    bpy.context.scene.view_settings.exposure = -0.5
    sc = 2.56  # 1 unit = 100px
    if look == 'wood':
        m = C.wood_material('w', dark='#7A4A22', light='#C79A5E', freq=26.0, rough=0.35, axis='X', seed=1.3, distort=3.0)
        m2 = mat('trim', lin('A8723F'), rough=0.35, coat=0.6)
    elif look == 'slate':
        m = mat('s', lin('55678C'), rough=0.55, coat=0.3); noise_bump(m, 60.0, 0.08)
        m2 = mat('trim', lin('2B3858'), rough=0.4, coat=0.5)
    else:
        m = mat('c', lin('FF9CCB'), rough=0.2, coat=1.0, coat_rough=0.03)
        m2 = mat('trim', lin('FFFFFF'), rough=0.2, coat=1.0)
    outer = rounded_box('o', 2.56, 2.56, 0.30, 0.52, (0, 0, 0), m, seg=8)
    # hollow centre: cutter
    cutter = rounded_box('cut', 2.56 - 2 * 0.76 + 0.0, 2.56 - 2 * 0.76, 1.0, 0.16, (0, 0, 0.3), None, seg=2)
    mod = outer.modifiers.new('b', 'BOOLEAN'); mod.operation = 'DIFFERENCE'; mod.object = cutter; mod.solver = 'EXACT'
    bpy.context.view_layer.objects.active = outer; outer.select_set(True)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(cutter)
    # inner lip ring (accent line) near the inner edge
    lip = rounded_box('lip', 2.56 - 2 * 0.70, 2.56 - 2 * 0.70, 0.34, 0.2, (0, 0, 0), m2, seg=2)
    cut2 = rounded_box('cut2', 2.56 - 2 * 0.77, 2.56 - 2 * 0.77, 1.0, 0.15, (0, 0, 0), None, seg=2)
    mod = lip.modifiers.new('b', 'BOOLEAN'); mod.operation = 'DIFFERENCE'; mod.object = cut2; mod.solver = 'EXACT'
    bpy.context.view_layer.objects.active = lip; lip.select_set(True)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(cut2)
    flat_smooth(outer); flat_smooth(lip)
    ortho(sc, (0, 0, 10), (0, 0, 0))
    render(os.path.join(raw, f'frame_{look}.png'))
