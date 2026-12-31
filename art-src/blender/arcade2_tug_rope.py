"""Tug of War rope tiles (vertical, seamless, 64x128 = 0.64 x 1.28 units) + marker discs (192px).
blender -b --python arcade2_tug_rope.py -- <rawdir>"""
import bpy, sys, os, math
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arcade2_lib import *
raw = args()[0]
os.makedirs(raw, exist_ok=True)
LOOKS = {'meadow': ('B07A3F', 'F0524D'), 'beach': ('8A5A2B', '397FE8'), 'snow': ('6B4A2E', 'F0524D')}
P = 1.28
for look, (rc, mc) in LOOKS.items():
    reset(128, 256, samples=96)
    studio(0.6)
    bpy.context.scene.view_settings.exposure = -0.5
    base = lin(rc)
    m = mat('rope', (*base, 1), rough=0.8, sheen=0.5)
    noise_bump(m, 220.0, 0.9)
    m2 = mat('rope2', tuple(c * 0.6 for c in base) + (1,), rough=0.85)
    noise_bump(m2, 220.0, 0.9)
    L = P * 5
    N = 40 * 5
    for s in range(3):
        ph = 2 * math.pi * s / 3
        cu = bpy.data.curves.new('c%d' % s, 'CURVE')
        cu.dimensions = '3D'
        cu.bevel_depth = 0.135
        cu.bevel_resolution = 6
        sp = cu.splines.new('POLY')
        sp.points.add(N * 4 - 1)
        for i in range(N * 4):
            t = -L / 2 + L * i / (N * 4 - 1)
            ang = 2 * math.pi * t / P + ph
            sp.points[i].co = (0.145 * math.cos(ang), t, 0.145 * math.sin(ang) + 0.2, 1)
        o = bpy.data.objects.new('strand%d' % s, cu)
        bpy.context.scene.collection.objects.link(o)
        o.data.materials.append(m if s != 1 else m2)
        # strand fibre lines: twisted sub-grooves via a thin darker twin
    # core
    cu = bpy.data.curves.new('core', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.12
    sp = cu.splines.new('POLY'); sp.points.add(1)
    sp.points[0].co = (0, -L / 2, 0.2, 1); sp.points[1].co = (0, L / 2, 0.2, 1)
    o = bpy.data.objects.new('core', cu); bpy.context.scene.collection.objects.link(o); o.data.materials.append(m2)
    # camera: window exactly one period, 0.64 wide: ortho scale applies to the larger side (height)
    ortho(P * 2, (0, 0, 10), (0, 0, 0))  # 256 px tall render -> 1.28*2 ... see crop below
    bpy.context.scene.camera.data.ortho_scale = 2.56  # 256 px = 2.56 u -> 100 px / unit horizontally 128 px = 1.28 u
    # camera sees y in [-1.28, 1.28]; seamless pick: crop later to y in [-0.64, 0.64]
    render(os.path.join(raw, f'rope_{look}_wide.png'))
    # marker disc
    reset(192, 192, samples=96)
    studio(0.6)
    bpy.context.scene.view_settings.exposure = -0.5
    mc_l = lin(mc)
    body = mat('mk', (*mc_l, 1), rough=0.2, coat=1.0, coat_rough=0.03)
    dark = mat('mkd', tuple(c * 0.4 for c in mc_l) + (1,), rough=0.3, coat=0.5)
    gold = mat('gold', (*lin('F5C34D'), 1), rough=0.25, metal=0.6, coat=0.6)
    d0 = cyl('base', (0, 0, 0), 0.92, 0.22, dark, seg=96); bevel(d0, 0.06, 4)
    d1 = cyl('top', (0, 0, 0.12), 0.80, 0.22, body, seg=96); bevel(d1, 0.09, 5)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.52, minor_radius=0.07, location=(0, 0, 0.26), major_segments=64, minor_segments=16)
    assign(bpy.context.object, gold); smooth(bpy.context.object)
    d2 = cyl('cap', (0, 0, 0.26), 0.36, 0.14, body, seg=64); bevel(d2, 0.05, 3)
    # pole base (flag is composited separately)
    d3 = cyl('pole', (0.36, 0.0, 0.30), 0.05, 0.12, gold, seg=24)
    ortho(1.92, (0, 0, 10), (0, 0, 0))
    render(os.path.join(raw, f'marker_{look}.png'))
