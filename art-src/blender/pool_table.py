"""Pool table, top-down, 1024x2048 portrait. Pixel layout (origin top-left):
 table outer 0..1024 x 96..1952 (transparent padding above/below), wood rail 52px, cushion 44px,
 cloth playing rect x 96..928, y 192..1856 (832x1664 = exactly 1:2)."""
import bpy, sys, os, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.path.join(ROOT, 'multiarena-godot', 'assets', 'sprites', 'pool')
W, H = 1024, 2048
SS = int(os.environ.get('SS', 1)); SAMPLES = int(os.environ.get('SAMPLES', 48))
def wx(p): return (p - W / 2) / PX
def wy(p): return (H / 2 - p) / PX
new_scene(W, H, samples=SAMPLES, ss=SS)
world((0.8, 0.86, 1.0), 0.5)
sun((0.5, -0.5, -0.85), 3.4, 0.2)
ortho_cam(H / PX, loc=(0, 0, 20))

CL = (96, 192, 928, 1856)          # cloth rect px (x0,y0,x1,y1)
OUTER = (0, 96, 1024, 1952)
WOOD = 52; CUSH = 44
ZW = 0.55; ZC = 0.0
CORNER_R = 46; SIDE_R = 42
pockets = [(88, 184, CORNER_R), (936, 184, CORNER_R), (88, 1864, CORNER_R), (936, 1864, CORNER_R),
           (84, 1024, SIDE_R), (940, 1024, SIDE_R)]

# ---------- materials
felt = bpy.data.materials.new('felt'); felt.use_nodes = True
nt = felt.node_tree; b = nt.nodes['Principled BSDF']; l = nt.links
tc = nt.nodes.new('ShaderNodeTexCoord')
big = nt.nodes.new('ShaderNodeTexNoise'); big.inputs['Scale'].default_value = 0.9; big.inputs['Detail'].default_value = 3
fine = nt.nodes.new('ShaderNodeTexNoise'); fine.inputs['Scale'].default_value = 260; fine.inputs['Detail'].default_value = 2
wvx = nt.nodes.new('ShaderNodeTexWave'); wvx.bands_direction = 'X'; wvx.inputs['Scale'].default_value = 70; wvx.inputs['Distortion'].default_value = 0.4
wvy = nt.nodes.new('ShaderNodeTexWave'); wvy.bands_direction = 'Y'; wvy.inputs['Scale'].default_value = 70; wvy.inputs['Distortion'].default_value = 0.4
weave = nt.nodes.new('ShaderNodeMath'); weave.operation = 'ADD'
l.new(tc.outputs['Object'], big.inputs['Vector']); l.new(tc.outputs['Object'], fine.inputs['Vector'])
l.new(tc.outputs['Object'], wvx.inputs['Vector']); l.new(tc.outputs['Object'], wvy.inputs['Vector'])
l.new(wvx.outputs['Fac'], weave.inputs[0]); l.new(wvy.outputs['Fac'], weave.inputs[1])
cr = nt.nodes.new('ShaderNodeValToRGB')
cr.color_ramp.elements[0].color = (*hexc('#165A3C'), 1); cr.color_ramp.elements[1].color = (*hexc('#1E6C49'), 1)
cr.color_ramp.elements[0].position = 0.25; cr.color_ramp.elements[1].position = 0.75
l.new(big.outputs['Fac'], cr.inputs['Fac'])
mixc = nt.nodes.new('ShaderNodeMix'); mixc.data_type = 'RGBA'; mixc.blend_type = 'MULTIPLY'
mixc.inputs['Factor'].default_value = 0.35
fcr = nt.nodes.new('ShaderNodeValToRGB')
fcr.color_ramp.elements[0].color = (0.85, 0.85, 0.85, 1); fcr.color_ramp.elements[1].color = (1.1, 1.1, 1.1, 1)
l.new(fine.outputs['Fac'], fcr.inputs['Fac'])
l.new(cr.outputs['Color'], mixc.inputs['A']); l.new(fcr.outputs['Color'], mixc.inputs['B'])
l.new(mixc.outputs['Result'], b.inputs['Base Color'])
bmw = nt.nodes.new('ShaderNodeBump'); bmw.inputs['Strength'].default_value = 0.25; bmw.inputs['Distance'].default_value = 0.01
l.new(weave.outputs[0], bmw.inputs['Height'])
bmf = nt.nodes.new('ShaderNodeBump'); bmf.inputs['Strength'].default_value = 0.5; bmf.inputs['Distance'].default_value = 0.01
l.new(fine.outputs['Fac'], bmf.inputs['Height']); l.new(bmw.outputs[0], bmf.inputs['Normal'])
l.new(bmf.outputs[0], b.inputs['Normal'])
b.inputs['Roughness'].default_value = 0.95
b.inputs['Sheen Weight'].default_value = 0.8; b.inputs['Sheen Roughness'].default_value = 0.4

cush_mat = principled('cushion', hexc('#0F4F32'), 0.9)
leather = principled('leather', hexc('#0E0C0B'), 0.45, coat=0.3)
nl = leather.node_tree; bb = nl.nodes['Principled BSDF']
ln = nl.nodes.new('ShaderNodeTexNoise'); ln.inputs['Scale'].default_value = 140; ln.inputs['Detail'].default_value = 4
lb = nl.nodes.new('ShaderNodeBump'); lb.inputs['Strength'].default_value = 0.6
nl.links.new(ln.outputs['Fac'], lb.inputs['Height']); nl.links.new(lb.outputs[0], bb.inputs['Normal'])
pearl = principled('pearl', hexc('#F3EEDF'), 0.2, coat=0.8)
black = principled('pit', (0.004, 0.004, 0.005), 0.9)
brass = principled('brass', hexc('#D9A441'), 0.28, metallic=1.0)
wood_v = wood_material('walnut_v', '#22110A', '#5A3318', freq=4.0, rough=0.30, axis='Y', seed=1.0, distort=3.0, band_scale=0.7)
wood_h = wood_material('walnut_h', '#22110A', '#5A3318', freq=4.0, rough=0.30, axis='X', seed=3.3, distort=3.0, band_scale=0.7)

# ---------- pit floors
for i, (px_, py_, r) in enumerate(pockets):
    cylinder('pit%d' % i, wx(px_), wy(py_), -0.9, -0.8, (r + 4) / PX, black)

# ---------- cloth (thin slab, pocket holes)
x0, y0, x1, y1 = CL
cloth = box('cloth', wx(x0 - 20), wx(x1 + 20), wy(y1 + 20), wy(y0 - 20), -0.08, ZC, 0, felt)
cutters = [cylinder('c%d' % i, wx(p[0]), wy(p[1]), -1.2, 1.5, p[2] / PX) for i, p in enumerate(pockets)]
boolean_cut(cloth, cutters)

# ---------- wood rails (butt-jointed: long rails full length, short rails between)
ox0, oy0, ox1, oy1 = OUTER
rails = [
    ('rail_l', ox0, ox0 + WOOD, oy0, oy1, wood_v), ('rail_r', ox1 - WOOD, ox1, oy0, oy1, wood_v),
    ('rail_t', ox0 + WOOD, ox1 - WOOD, oy0, oy0 + WOOD, wood_h), ('rail_b', ox0 + WOOD, ox1 - WOOD, oy1 - WOOD, oy1, wood_h)]
for name, a, bx, c, d, m in rails:
    o = box(name, wx(a), wx(bx), wy(d), wy(c), -0.5, ZW, 0.07, m, seg=5)
    boolean_cut(o, cutters)

for c in cutters:
    bpy.data.objects.remove(c, do_unlink=True)

# ---------- cushions (trapezoid plan, sloped rubber top)
def cushion(name, nose_pts, back_pts, nose_z=0.20, back_z=0.50):
    """nose_pts/back_pts: [(x,y),(x,y)] in px, ordered along the rail."""
    import bmesh
    me = bpy.data.meshes.new(name); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    v = [(wx(p[0]), wy(p[1]), 0.0) for p in nose_pts] + [(wx(p[0]), wy(p[1]), 0.0) for p in back_pts[::-1]]
    top = [(v[0][0], v[0][1], nose_z), (v[1][0], v[1][1], nose_z), (v[2][0], v[2][1], back_z), (v[3][0], v[3][1], back_z)]
    verts = v + top
    faces = [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    me.from_pydata(verts, [], faces); me.update()
    bpy.context.view_layer.objects.active = o
    o.data.materials.append(cush_mat)
    bm = o.modifiers.new('bev', 'BEVEL'); bm.width = 0.04; bm.segments = 4; bm.limit_method = 'ANGLE'
    apply_mod(o, 'bev')
    bpy.ops.object.shade_smooth()
    return o
def mir(p, mx, my):
    return ((W - p[0]) if mx else p[0], (2048 - p[1]) if my else p[1])
# left upper half, then mirror for the 6 cushions
L = ([(96, 232), (96, 975)], [(52, 214), (52, 995)])
T = ([(136, 192), (888, 192)], [(118, 148), (906, 148)])
for mx in (0, 1):
    for my in (0, 1):
        n = [mir(p, mx, my) for p in L[0]]; bk = [mir(p, mx, my) for p in L[1]]
        cushion('cl%d%d' % (mx, my), n, bk)
for my in (0, 1):
    n = [mir(p, 0, my) for p in T[0]]; bk = [mir(p, 0, my) for p in T[1]]
    cushion('ct%d' % my, n, bk)

# ---------- pocket rims (leather torus) + brass studs
for i, (px_, py_, r) in enumerate(pockets):
    bpy.ops.mesh.primitive_torus_add(major_radius=(r + 7) / PX, minor_radius=9 / PX, major_segments=64, minor_segments=20,
                                     location=(wx(px_), wy(py_), ZW - 0.02))
    t = bpy.context.object; t.scale.z = 0.5; t.data.materials.append(leather); bpy.ops.object.shade_smooth()
    for k in range(8):
        a = k * math.pi / 4 + 0.39
        bpy.ops.mesh.primitive_uv_sphere_add(radius=3.6 / PX, segments=16, ring_count=8,
                                             location=(wx(px_) + math.cos(a) * (r + 7) / PX, wy(py_) + math.sin(a) * (r + 7) / PX, ZW + 0.06))
        s = bpy.context.object; s.scale.z = 0.6; s.data.materials.append(brass); bpy.ops.object.shade_smooth()

# ---------- diamond sights
def diamond(x, y, s=8.0, horiz=False):
    bpy.ops.mesh.primitive_cylinder_add(vertices=4, radius=1, depth=1, location=(wx(x), wy(y), ZW + 0.006))
    d = bpy.context.object; d.scale = ((s * 1.15, s * 0.62) if horiz else (s * 0.62, s * 1.15))[0:1] + ((s * 1.15, s * 0.62) if horiz else (s * 0.62, s * 1.15))[1:2] + (0.014,)
    d.scale = (d.scale[0] / PX, d.scale[1] / PX, 0.014)
    d.data.materials.append(pearl)
    bm_ = d.modifiers.new('bv', 'BEVEL'); bm_.width = 0.003; bm_.segments = 2
    bpy.ops.object.transform_apply(scale=True); apply_mod(d, 'bv')
    bpy.ops.object.shade_smooth(); return d
dia = []
for k in (1, 2, 3):
    for yy in (192 + (1024 - 192) * k / 4, 1024 + (1856 - 1024) * k / 4):
        dia += [(26, yy), (W - 26, yy)]
    dia += [(96 + 832 * k / 4, 122), (96 + 832 * k / 4, 2048 - 122)]
for (x, y) in dia:
    diamond(x, y, horiz=(y in (122, 1926)))

# ---------- gold inlay line on rail top (subtle)
for name, a, bx, c, d_ in [('inl_l', 14, 16, 220, 1828), ('inl_r', W - 16, W - 14, 220, 1828)]:
    box(name, wx(a), wx(bx), wy(d_), wy(c), ZW - 0.002, ZW + 0.004, 0.002, brass)

render(os.path.join(OUT, 'table.png'), ss=SS, size=(W, H))
save_blend(os.path.join(ROOT, 'art-src', 'blend', 'pool_table.blend'))
