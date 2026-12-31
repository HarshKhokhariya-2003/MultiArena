"""Spinner Battle arena 1024x1024 top-down: playable radius 148 game units = 400 px (2.7027 px/unit).
blender -b --python spinner_arena.py"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spinner_common import *
S = 1024
new_scene(S, S, samples=96, ss=1)
studio_world(0.22, 0.03, (0.75, 0.85, 1.0))
bpy.context.scene.render.film_transparent = True
# key sun top-left, soft; fill area from the opposite side
sun((0.5, -0.6, -0.8), 3.0, 0.18, (1.0, 0.97, 0.92))
bpy.ops.object.light_add(type='AREA', location=(0, 0, 9))
a = bpy.context.object; a.data.energy = 220; a.data.size = 9; a.data.color = (0.85, 0.9, 1.0)
ortho_cam(10.24, loc=(0, 0, 12))

# lathe profile (radius in units of 100px, z)
prof = [(0.0, -0.16), (1.5, -0.145), (3.0, -0.10), (3.9, -0.035), (4.0, -0.02), (4.06, 0.0),  # concave dish
        (4.12, 0.10), (4.18, 0.34), (4.24, 0.50),                                             # inner wall
        (4.30, 0.57), (4.45, 0.60), (4.58, 0.57), (4.64, 0.50),                               # rounded lip
        (4.68, 0.20), (4.70, -0.05), (4.95, -0.12), (5.12, -0.14)]                            # outer flank + base skirt
bm = bmesh.new()
vs = [bm.verts.new((r, 0, z)) for r, z in prof]
for i in range(len(vs) - 1):
    bm.edges.new((vs[i], vs[i + 1]))
bmesh.ops.spin(bm, geom=list(bm.verts) + list(bm.edges), cent=(0, 0, 0), axis=(0, 0, 1), angle=math.tau, steps=192, use_merge=True)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new('arena'); bm.to_mesh(me); bm.free()
o = bpy.data.objects.new('arena', me); bpy.context.collection.objects.link(o)
bpy.context.view_layer.objects.active = o
for p in me.polygons: p.use_smooth = True

# material: dark blue steel, concentric brushing + scratches + wear
m = bpy.data.materials.new('floor'); m.use_nodes = True
nt = m.node_tree; N = nt.nodes; L = nt.links
b = N['Principled BSDF']
tc = N.new('ShaderNodeTexCoord')
wv = N.new('ShaderNodeTexWave'); wv.wave_type = 'RINGS'; wv.rings_direction = 'Z'
wv.inputs['Scale'].default_value = 7.0; wv.inputs['Distortion'].default_value = 0.6
wv.inputs['Detail'].default_value = 6.0; wv.inputs['Detail Scale'].default_value = 5.0
L.new(tc.outputs['Object'], wv.inputs['Vector'])
fine = N.new('ShaderNodeTexWave'); fine.wave_type = 'RINGS'; fine.rings_direction = 'Z'
fine.inputs['Scale'].default_value = 60.0; fine.inputs['Distortion'].default_value = 2.0
fine.inputs['Detail'].default_value = 3.0
L.new(tc.outputs['Object'], fine.inputs['Vector'])
nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 3.0; nz.inputs['Detail'].default_value = 8
L.new(tc.outputs['Object'], nz.inputs['Vector'])
# scratches: stretched voronoi-ish noise at random orientation
mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (70, 2.0, 1); mp.inputs['Rotation'].default_value = (0, 0, 0.6)
L.new(tc.outputs['Object'], mp.inputs[0])
sc_n = N.new('ShaderNodeTexNoise'); sc_n.inputs['Scale'].default_value = 3.0; sc_n.inputs['Detail'].default_value = 3
L.new(mp.outputs[0], sc_n.inputs[0])
sc_r = N.new('ShaderNodeMapRange'); sc_r.inputs['From Min'].default_value = 0.70; sc_r.inputs['From Max'].default_value = 0.78
L.new(sc_n.outputs['Fac'], sc_r.inputs[0])
cr = N.new('ShaderNodeValToRGB')
cr.color_ramp.elements[0].color = (0.020, 0.030, 0.050, 1); cr.color_ramp.elements[1].color = (0.075, 0.095, 0.13, 1)
mixf = N.new('ShaderNodeMath'); mixf.operation = 'ADD'
L.new(wv.outputs['Fac'], mixf.inputs[0]); L.new(nz.outputs['Fac'], mixf.inputs[1])
mulf = N.new('ShaderNodeMath'); mulf.operation = 'MULTIPLY'; mulf.inputs[1].default_value = 0.5
L.new(mixf.outputs[0], mulf.inputs[0])
L.new(mulf.outputs[0], cr.inputs['Fac'])
# scratches lighten the colour
mixc = N.new('ShaderNodeMix'); mixc.data_type = 'RGBA'; mixc.inputs[7].default_value = (0.28, 0.34, 0.43, 1)
L.new(sc_r.outputs[0], mixc.inputs[0]); L.new(cr.outputs[0], mixc.inputs[6])
mixc.inputs[0].default_value = 0.0
L.new(sc_r.outputs[0], mixc.inputs[0])
L.new(mixc.outputs[2], b.inputs['Base Color'])
rmp = N.new('ShaderNodeMapRange'); rmp.inputs['To Min'].default_value = 0.28; rmp.inputs['To Max'].default_value = 0.5
L.new(nz.outputs['Fac'], rmp.inputs[0]); L.new(rmp.outputs[0], b.inputs['Roughness'])
b.inputs['Metallic'].default_value = 0.75
bmp = N.new('ShaderNodeBump'); bmp.inputs['Strength'].default_value = 0.12; bmp.inputs['Distance'].default_value = 0.01
add = N.new('ShaderNodeMath'); add.operation = 'ADD'
L.new(fine.outputs['Fac'], add.inputs[0]); L.new(sc_r.outputs[0], add.inputs[1])
L.new(add.outputs[0], bmp.inputs['Height']); L.new(bmp.outputs[0], b.inputs['Normal'])
o.data.materials.append(m)

# subtle accent: thin steel-blue groove ring on the floor at the playable edge, and rim highlight band
def groove(r0, r1, z, color, rough=0.3, metal=1.0):
    mm = principled('g', color, rough=rough, metallic=metal)
    bpy.ops.mesh.primitive_cylinder_add(vertices=192, radius=r1, depth=0.02, location=(0, 0, z))
    g = bpy.context.object
    c = disc('c', r0, z - 0.1, z + 0.1, mm, 192, bevel=0)
    boolean_cut(g, [c]); bpy.data.objects.remove(c, do_unlink=True)
    bpy.ops.object.shade_smooth(); g.data.materials.append(mm)
groove(3.96, 4.00, -0.015, hexc('4F6A8C'), 0.25)   # playable-edge marker (r=400px)
groove(1.46, 1.49, -0.145, hexc('34465E'), 0.3)    # inner target ring
groove(0.56, 0.60, -0.158, hexc('34465E'), 0.3)
# raised bolt heads on the outer skirt
bm2 = hexc('8C97A6')
for i in range(12):
    ang = math.radians(i * 30 + 15)
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.085, depth=0.05, location=(5.0 * math.cos(ang), 5.0 * math.sin(ang), -0.10))
    bt = bpy.context.object; bpy.ops.object.shade_smooth(); bt.data.materials.append(principled('bolt', (0.5, 0.54, 0.6), 0.35, 1.0))

render(os.path.join(OUT, 'arena.png'), ss=1)
