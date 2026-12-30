"""(sumo2 variant: vertical shikiri-sen, finer grain, rake bands) Top-down sumo dohyo arena, 1024x1024. 100 px = 1 Blender unit. Usage: blender -b --python sumo_arena.py -- <out.png> [samples]"""
import bpy, math, sys, os, random
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sumo_char import hexlin
rad = math.radians
random.seed(7)
argv = sys.argv[sys.argv.index('--') + 1:]
out = argv[0]; SAMPLES = int(argv[1]) if len(argv) > 1 else 64
for o in list(bpy.data.objects): bpy.data.objects.remove(o)

R_BASE, R_MOUND, R_SAND, R_BALE, BALE_W = 5.05, 4.72, 4.42, 4.12, 0.56
R_INNER = R_BALE - BALE_W / 2 + 0.02  # playable radius inside rope  (~3.86 -> 386 px)

def newmat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    return m, m.node_tree.nodes, m.node_tree.links

def noise_mat(name, c1, c2, scale, rough, bump=0.4, bscale=None, extra=None):
    m, n, l = newmat(name)
    bsdf = n['Principled BSDF']
    tc = n.new('ShaderNodeTexCoord')
    nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = 8
    ramp = n.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (*hexlin(c1), 1); ramp.color_ramp.elements[1].color = (*hexlin(c2), 1)
    l.new(tc.outputs['Object'], nz.inputs['Vector']); l.new(nz.outputs['Fac'], ramp.inputs['Fac'])
    l.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])
    bn = n.new('ShaderNodeTexNoise'); bn.inputs['Scale'].default_value = bscale or scale * 6; bn.inputs['Detail'].default_value = 10
    l.new(tc.outputs['Object'], bn.inputs['Vector'])
    bm = n.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = bump; bm.inputs['Distance'].default_value = 0.05
    l.new(bn.outputs['Fac'], bm.inputs['Height']); l.new(bm.outputs['Normal'], bsdf.inputs['Normal'])
    bsdf.inputs['Roughness'].default_value = rough
    return m

def cyl(name, r, h, z, m, verts=96):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=(0, 0, z))
    o = bpy.context.active_object; o.name = name; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return o

# base: stone slab ring
stone = noise_mat('stone', '#6E6A66', '#9A948B', 3.0, 0.8, 0.5)
cyl('base', R_BASE, 0.3, 0.15, stone)
n_sl = 30
slabm = noise_mat('slab', '#7B766F', '#A8A196', 4.0, 0.75, 0.5)
for i in range(n_sl):
    a = 2 * math.pi * i / n_sl
    rr = (R_BASE + R_MOUND) / 2 + 0.0
    bpy.ops.mesh.primitive_cube_add(size=1, location=(rr * math.cos(a), rr * math.sin(a), 0.32), rotation=(0, 0, a))
    o = bpy.context.active_object; o.scale = (R_BASE - R_MOUND + 0.02, 2 * math.pi * rr / n_sl - 0.07, 0.14); o.data.materials.append(slabm)
    o.rotation_euler.z = a + random.uniform(-0.01, 0.01)
    bev = o.modifiers.new('b', 'BEVEL'); bev.width = 0.03; bev.segments = 2
# clay mound (raised) with slight bevelled edge
clay = noise_mat('clay', '#6F5340', '#8F6E54', 2.5, 0.85, 0.6)
mound = cyl('mound', R_MOUND, 0.45, 0.4, clay)
bev = mound.modifiers.new('b', 'BEVEL'); bev.width = 0.08; bev.segments = 4
# sand surface
m, n, l = newmat('sand')
bsdf = n['Principled BSDF']; tc = n.new('ShaderNodeTexCoord')
nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 3.0; nz.inputs['Detail'].default_value = 6
ramp = n.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].color = (*hexlin('#C4A168'), 1); ramp.color_ramp.elements[1].color = (*hexlin('#E8D3A2'), 1)
l.new(tc.outputs['Object'], nz.inputs['Vector']); l.new(nz.outputs['Fac'], ramp.inputs['Fac']); l.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])
# swept rings: wave texture (rings) distorted by noise, plus fine grain
wv = n.new('ShaderNodeTexWave'); wv.wave_type = 'RINGS'; wv.rings_direction = 'Z'; wv.inputs['Scale'].default_value = 5.5
wv.inputs['Distortion'].default_value = 1.6; wv.inputs['Detail'].default_value = 1.5; wv.inputs['Detail Scale'].default_value = 1.2
l.new(tc.outputs['Object'], wv.inputs['Vector'])
# sweep arcs: second wave on a rotated/offset coordinate for brush swirls
mp = n.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (1.3, -0.9, 0); l.new(tc.outputs['Object'], mp.inputs['Vector'])
wv2 = n.new('ShaderNodeTexWave'); wv2.wave_type = 'RINGS'; wv2.rings_direction = 'Z'; wv2.inputs['Scale'].default_value = 1.1; wv2.inputs['Distortion'].default_value = 1.0
l.new(mp.outputs['Vector'], wv2.inputs['Vector'])
mix = n.new('ShaderNodeMath'); mix.operation = 'MULTIPLY'; l.new(wv.outputs['Fac'], mix.inputs[0]); l.new(wv2.outputs['Fac'], mix.inputs[1])
gr = n.new('ShaderNodeTexNoise'); gr.inputs['Scale'].default_value = 520; gr.inputs['Detail'].default_value = 3
add = n.new('ShaderNodeMath'); add.operation = 'ADD'; l.new(mix.outputs['Value'], add.inputs[0]); l.new(gr.outputs['Fac'], add.inputs[1])
l.new(tc.outputs['Object'], gr.inputs['Vector'])
bm = n.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = 1.0; bm.inputs['Distance'].default_value = 0.09
l.new(add.outputs['Value'], bm.inputs['Height']); l.new(bm.outputs['Normal'], bsdf.inputs['Normal'])
bsdf.inputs['Roughness'].default_value = 0.95
cyl('sand', R_SAND, 0.5, 0.5, m, 128)
# centre lines (shikiri-sen)
chalk = noise_mat('chalk', '#F4EEDD', '#FFFFFF', 8, 0.9, 0.1)
for sx in (-1, 1):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(sx * 0.46, 0, 0.755))
    o = bpy.context.active_object; o.scale = (0.07, 0.95, 0.02); o.data.materials.append(chalk)
    bev = o.modifiers.new('b', 'BEVEL'); bev.width = 0.01
# tawara (straw bales)
sm, sn, sl = newmat('straw')
sb = sn['Principled BSDF']; stc = sn.new('ShaderNodeTexCoord')
swv = sn.new('ShaderNodeTexWave'); swv.wave_type = 'BANDS'; swv.bands_direction = 'Z'; swv.inputs['Scale'].default_value = 7
swv.inputs['Distortion'].default_value = 3; swv.inputs['Detail'].default_value = 2
sl.new(stc.outputs['Object'], swv.inputs['Vector'])
sramp = sn.new('ShaderNodeValToRGB'); sramp.color_ramp.elements[0].color = (*hexlin('#A9822F'), 1); sramp.color_ramp.elements[1].color = (*hexlin('#E0BE62'), 1)
sl.new(swv.outputs['Fac'], sramp.inputs['Fac']); sl.new(sramp.outputs['Color'], sb.inputs['Base Color'])
sbm = sn.new('ShaderNodeBump'); sbm.inputs['Strength'].default_value = 1.0; sbm.inputs['Distance'].default_value = 0.05
sl.new(swv.outputs['Fac'], sbm.inputs['Height']); sl.new(sbm.outputs['Normal'], sb.inputs['Normal'])
sb.inputs['Roughness'].default_value = 0.8
ropem = noise_mat('tie', '#5B4220', '#7A5A30', 10, 0.8, 0.5)
NB = 20
for i in range(NB):
    a = 2 * math.pi * i / NB
    off = 0.12 if i % (NB // 4) == 0 else 0.0   # four 'tokudawara' bales protrude
    rr = R_BALE + off
    blen = 2 * math.pi * R_BALE / NB
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=1, depth=1, location=(rr * math.cos(a), rr * math.sin(a), 0.82), rotation=(math.pi / 2, 0, a))
    o = bpy.context.active_object
    o.scale = (BALE_W / 2, BALE_W / 2 * 0.95, 1)
    # local Z is the axis; after rot it's the tangent. depth scaling along local Z:
    o.scale = (BALE_W / 2, BALE_W / 2, blen * 0.9)
    for p in o.data.polygons: p.use_smooth = True
    o.data.materials.append(sm)
    bev = o.modifiers.new('b', 'BEVEL'); bev.width = 0.2; bev.segments = 4
    # straw ties at both ends of each bale
    for t in (-0.36, 0.0, 0.36):
        bpy.ops.mesh.primitive_torus_add(major_radius=1.02, minor_radius=0.06, major_segments=24, minor_segments=8)
        tt = bpy.context.active_object; tt.parent = o; tt.location = (0, 0, t); tt.data.materials.append(ropem)
        tt.scale = (1, 1, 0.22)
for o in bpy.data.objects:
    if o.type == 'MESH':
        pass

sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True
sc.render.resolution_x = sc.render.resolution_y = 1024
sc.render.film_transparent = True
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
bg = world.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.65, 0.7, 0.8, 1); bg.inputs['Strength'].default_value = 0.8
def sun(name, pos, energy, angle, color):
    ld = bpy.data.lights.new(name, 'SUN'); ld.energy = energy; ld.angle = rad(angle); ld.color = color
    o = bpy.data.objects.new(name, ld); sc.collection.objects.link(o)
    o.rotation_euler = (Vector((0, 0, 0)) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
sun('key', (-4, 4, 7), 3.6, 14, (1, 0.96, 0.9))
sun('fill', (4, -3, 5), 0.6, 40, (0.8, 0.88, 1))
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 10.24
co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); co.location = (0, 0, 20); sc.camera = co
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
print('R_INNER_PX', R_INNER * 100)
