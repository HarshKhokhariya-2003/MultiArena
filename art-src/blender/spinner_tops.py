"""Spinner Battle tops: 6 variants x 2 tints, 256x256, collision radius = 100 px (R=1.0 blender unit).
blender -b --python spinner_tops.py [-- id ...]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spinner_common import *
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
S = 256
TINTS = {'p1': ('E8483C', 'FF8A6B', '8A1E18'), 'p2': ('2F6FE0', '6FB0FF', '14337F')}

def mirror(p):
    return [(r, -d) for r, d in p]

VARIANTS = {
 'striker': (3, [(0.50, -42), (0.78, -38), (0.94, -14), (1.0, 24), (0.80, 14), (0.60, 22), (0.50, 34)], 'steel'),
 'guardian': (8, [(0.74, -17), (0.97, -13), (1.0, -8), (1.0, 8), (0.97, 13), (0.74, 17)], 'tint'),
 'cyclone': (5, [(0.52, -4), (0.80, -24), (0.97, -14), (1.0, 6), (0.86, -2), (0.66, 12), (0.52, 14)], 'steel'),
 'titan': (4, [(0.52, -30), (0.88, -34), (1.0, -26), (1.0, 26), (0.88, 34), (0.52, 30)], 'gun'),
 'phantom': (6, mirror([(0.58, -16), (0.82, -12), (1.0, 20), (0.97, 24), (0.78, 8), (0.58, 12)]), 'dark'),
 'balance': (4, None, 'brass'),
}

def build(vid, tint):
    prim, light, dark = [hexc(c) for c in TINTS[tint]]
    nb, pts, kind = VARIANTS[vid]
    steel = brushed_steel('steel', (0.55, 0.59, 0.66), 0.34)
    dsteel = brushed_steel('dsteel', (0.30, 0.33, 0.38), 0.38)
    gun = brushed_steel('gun', (0.20, 0.22, 0.26), 0.30)
    dark_c = principled('darkchrome', (0.10, 0.10, 0.14), rough=0.14, metallic=1.0)
    brass = brushed_steel('brass', (0.80, 0.62, 0.28), 0.30)
    plastic = principled('plastic', prim, rough=0.28, coat=0.8, spec=0.6)
    plastic_l = principled('plastic_l', light, rough=0.28, coat=0.8, spec=0.6)
    plastic_d = principled('plastic_d', dark, rough=0.35, coat=0.6, spec=0.5)
    blade_mat = {'steel': steel, 'tint': plastic, 'gun': gun, 'dark': dark_c, 'brass': brass}[kind]
    disc('base', 0.66, 0.0, 0.10, dsteel)
    ring('carrier', 0.74, 0.40, 0.10, 0.20, dsteel if kind != 'tint' else steel)
    for i in range(nb):
        rot = i * 360.0 / nb
        if pts:
            poly_prism('blade%d' % i, pts, 0.12, 0.27, blade_mat, bevel=0.014, rot=rot)
        else:
            a = math.radians(rot + 45)
            disc('lug%d' % i, 0.21, 0.12, 0.27, blade_mat, verts=48, x=0.79 * math.cos(a), y=0.79 * math.sin(a))
    if vid == 'guardian':
        ring('shield', 0.84, 0.72, 0.18, 0.30, steel)
    if vid == 'balance':
        ring('bring', 0.86, 0.72, 0.16, 0.24, steel)
    if vid == 'titan':
        ring('tring', 0.62, 0.52, 0.20, 0.30, steel)
    disc('plate', 0.52, 0.20, 0.30, plastic)
    ring('plate_acc', 0.50, 0.42, 0.30, 0.34, plastic_l, bevel=0.01)
    n = nb if vid != 'guardian' else 4
    for i in range(n):
        a = math.radians(i * 360.0 / n + 20)
        disc('dot%d' % i, 0.045, 0.30, 0.345, plastic_d, verts=24, bevel=0.006, x=0.34 * math.cos(a), y=0.34 * math.sin(a))
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.19, depth=0.14, location=(0, 0, 0.40))
    h = bpy.context.object
    m = h.modifiers.new('bev', 'BEVEL'); m.width = 0.014; m.segments = 3; apply_mod(h, 'bev')
    bpy.ops.object.shade_smooth(); h.data.materials.append(steel)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.115, segments=48, ring_count=24, location=(0, 0, 0.47))
    c = bpy.context.object; c.scale = (1, 1, 0.55); bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.shade_smooth(); c.data.materials.append(plastic_l)

def run(vid, tint):
    new_scene(S, S, samples=72, ss=2)
    studio_world(0.30, 0.02)
    bpy.ops.object.light_add(type='AREA', location=(0, 0, 7))
    k = bpy.context.object; k.data.energy = 110; k.data.size = 7; k.data.color = (1, 0.98, 0.95)
    bpy.ops.object.light_add(type='AREA', location=(-2.2, 2.2, 5))
    f = bpy.context.object; f.data.energy = 60; f.data.size = 1.5
    f.rotation_euler = Vector((2.2, -2.2, -5)).normalized().to_track_quat('-Z', 'Y').to_euler()
    ortho_cam(2.56, loc=(0, 0, 10))
    build(vid, tint)
    render(os.path.join(OUT, 'top_%s_%s.png' % (vid, tint)), ss=2, size=(S, S))

for vid in (argv or VARIANTS.keys()):
    for t in ('p1', 'p2'):
        run(vid, t)
