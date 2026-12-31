"""Hungry Hippos marbles (96px, marble diameter = 80% of canvas; game MR=24 => diameter 48 units => draw at 60 units, scale 0.625)."""
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arcade2_lib import *
raw = args()[0]
os.makedirs(raw, exist_ok=True)
COLS = ["F0524D", "3A82F0", "39B87F", "9B5BE0", "F58A3C", "35C9D6", "F0629F"]


def swirl_mat(name, hx, ribbon=(1, 1, 1), seed=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Rotation'].default_value = (0.7 + seed, 0.3, 0.2 * seed)
    mp.inputs['Scale'].default_value = (1.0, 1.0, 1.0)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    wv = nt.nodes.new('ShaderNodeTexWave')
    wv.wave_type = 'BANDS'; wv.bands_direction = 'X'
    wv.inputs['Scale'].default_value = 0.75
    wv.inputs['Distortion'].default_value = 2.6
    wv.inputs['Detail'].default_value = 1.0
    nt.links.new(mp.outputs['Vector'], wv.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.90
    ramp.color_ramp.elements[1].position = 0.945
    ramp.color_ramp.elements[0].color = (*lin(hx), 1)
    ramp.color_ramp.elements[1].color = (*ribbon, 1)
    nt.links.new(wv.outputs['Fac'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.08
    b.inputs['Coat Weight'].default_value = 1.0
    b.inputs['Coat Roughness'].default_value = 0.02
    return m


for i, hx in enumerate(COLS + ['F5C23A']):
    reset(96, 96, samples=96)
    studio(0.6)
    bpy.context.scene.view_settings.exposure = -0.55
    if i == 7:
        m = mat('gold', (*lin('F5C23A'), 1), rough=0.3, metal=0.55, coat=1.0, emit=lin('B8860B'), emit_str=0.6)
        sphere('m', (0, 0, 0), 1.0, m, seg=64)
        # raised star
        pts = []
        for k in range(10):
            a = math.pi / 2 + 2 * math.pi * k / 10
            r = 0.55 if k % 2 == 0 else 0.24
            pts.append((r * math.cos(a), r * math.sin(a)))
        st = poly_prism('star', pts, 0.88, 1.02, mat('star', (*lin('FFFBE0'), 1), rough=0.2, emit=lin('FFF0A0'), emit_str=1.5), bev=0.02, bev_seg=2)
    else:
        sphere('m', (0, 0, 0), 1.0, swirl_mat('sw', hx, (0.97, 0.97, 0.95), i * 0.37), seg=64)
    ortho(2.5, (0, 0, 10), (0, 0, 0))
    render(os.path.join(raw, f'marble_{i}.png' if i < 7 else 'marble_gold.png'))
