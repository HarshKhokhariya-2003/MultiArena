"""Decorative props + in-field obstacle sprites, 128x128, tilted-top-down. blender -b --python snake2_props.py [-- name ...]
Obstacle sprites: snake2_obstacle_<arena>.png (the disc fills ~100px of 128; scale to 2*r*1.28 game units).
Props: snake2_prop_<name>.png (outside the playable cells)."""
import bpy, sys, os, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from snake2_lib import *
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
want = lambda k: (not argv) or (k in argv)
N = 128
def scene(dark=False, scale=1.2):
    new_scene(N, N, samples=SAMPLES + 16, ss=SS)
    if dark:
        world((0.35, 0.3, 0.6), 0.5); sun((0.45, -0.55, -0.85), 2.6, 0.18); 
    else:
        lights(3.4, 0.45, 25)
    tilt_cam(scale, 24, target=(0, 0, 0.3))
    shadow_catcher(30, 0)
def out(n): return os.path.join(OUT, 'snake2_%s.png' % n)

def rock(name, c1, c2, seed=1, size=(0.5, 0.5, 0.34), rough=0.85, bump=1.0, subd=3, noise_scale=2.2, disp=0.18, cap=None):
    rnd = random.Random(seed)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subd, radius=1, location=(0, 0, 0))
    o = bpy.context.object
    for v in o.data.vertices:
        d = 1 + rnd.uniform(-1, 1) * 0.0
        v.co = (v.co.x, v.co.y, v.co.z)
    tex = bpy.data.textures.new('rk', 'CLOUDS'); tex.noise_scale = noise_scale
    md = o.modifiers.new('d', 'DISPLACE'); md.texture = tex; md.strength = disp; md.mid_level = 0.5
    apply_mod(o, 'd')
    o.scale = size; bpy.ops.object.transform_apply(scale=True)
    o.location = (0, 0, size[2] * 0.7)
    o.data.materials.append(mat_rock(name, c1, c2, rough, bump))
    bpy.ops.object.shade_smooth()
    if cap:
        ellipsoid('cap', (0, 0, size[2] * 1.25), (size[0] * 0.78, size[1] * 0.78, size[2] * 0.4), principled('cap', hexc(cap), 0.6))
    return o

def mat_rock(name, c1, c2, rough, bump):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 6; n.inputs['Detail'].default_value = 8
    nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
    nt.links.new(MIX(nt, n.outputs['Fac'], (*hexc(c1), 1), (*hexc(c2), 1)), b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = bump; bm.inputs['Distance'].default_value = 0.05
    nt.links.new(n.outputs['Fac'], bm.inputs['Height']); nt.links.new(bm.outputs[0], b.inputs['Normal'])
    return m

def finish(name): render(out(name), ss=SS, size=(N, N))

if want('prop_rock_a'): scene(); rock('r', '#6E6B63', '#A6A298', 3, (0.50, 0.44, 0.36)); finish('prop_rock_a')
if want('prop_rock_b'): scene(); rock('r', '#5E5C58', '#908C84', 8, (0.55, 0.38, 0.28)); rock('r2', '#6E6B63', '#A6A298', 5, (0.22, 0.2, 0.16)).location = (0.35, -0.2, 0.1); finish('prop_rock_b')
if want('prop_rock_sand'): scene(); rock('r', '#9A7A4C', '#CDA66A', 4, (0.50, 0.42, 0.34)); finish('prop_rock_sand')
if want('prop_snowrock'): scene(); rock('r', '#6C86A0', '#A8BED0', 6, (0.50, 0.44, 0.34), cap='#F4FBFF'); finish('prop_snowrock')
if want('prop_asteroid'): scene(True); rock('a', '#3E3650', '#6E6486', 9, (0.50, 0.44, 0.40), 0.7, 1.4, 4, 2.0, 0.3); finish('prop_asteroid')

if want('prop_bush'):
    scene(); rnd = random.Random(4); m = mat_noise = None
    bm = bpy.data.materials.new('bush'); bm.use_nodes = True; nt = bm.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 10; n.inputs['Detail'].default_value = 6
    nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
    nt.links.new(MIX(nt, n.outputs['Fac'], (*hexc('#2A7A36'), 1), (*hexc('#6CCB66'), 1)), b.inputs['Base Color']); b.inputs['Roughness'].default_value = 0.7
    bmp = nt.nodes.new('ShaderNodeBump'); bmp.inputs['Strength'].default_value = 0.8; nt.links.new(n.outputs['Fac'], bmp.inputs['Height']); nt.links.new(bmp.outputs[0], b.inputs['Normal'])
    for i in range(22):
        a = rnd.uniform(0, 6.28); d = rnd.uniform(0, 0.28); r = rnd.uniform(0.17, 0.27)
        ellipsoid('b', (d * math.cos(a), d * math.sin(a), 0.22 + rnd.uniform(0, 0.25)), (r, r, r * 0.9), bm, seg=20, rings=12)
    finish('prop_bush')

def flowers(name, cols, seed):
    scene(scale=1.0); rnd = random.Random(seed)
    leaf = principled('leaf', hexc('#3FA14F'), 0.5)
    for k in range(5):
        a = rnd.uniform(0, 6.28); d = rnd.uniform(0.0, 0.28) if k else 0.0
        x, y = d * math.cos(a), d * math.sin(a)
        for j in range(3):
            ellipsoid('l', (x + 0.14 * math.cos(a + j * 2.1), y + 0.14 * math.sin(a + j * 2.1), 0.03), (0.12, 0.05, 0.02), leaf, rot=(0, 0, a + j * 2.1))
        pm = principled('pet', hexc(cols[k % len(cols)]), 0.4, coat=0.2)
        for j in range(6):
            t = j * 1.047
            ellipsoid('p', (x + 0.085 * math.cos(t), y + 0.085 * math.sin(t), 0.09), (0.075, 0.045, 0.028), pm, rot=(0, 0, t), seg=14, rings=8)
        ellipsoid('c', (x, y, 0.11), (0.05, 0.05, 0.035), principled('cen', hexc('#FFC21F'), 0.4))
    finish(name)
if want('prop_flowers_red'): flowers('prop_flowers_red', ['#FF4B6E', '#FF7AA8', '#FFFFFF'], 2)
if want('prop_flowers_yellow'): flowers('prop_flowers_yellow', ['#FFD23F', '#FFFFFF', '#FFB02E'], 5)

if want('prop_cactus'):
    scene(scale=1.4); cm = principled('cac', hexc('#3E9A52'), 0.6)
    me = bpy.data.meshes.new('c'); import bmesh
    prof = [(0.0, 0.0), (0.14, 0.12), (0.26, 0.3), (0.28, 0.5), (0.22, 0.75), (0.0, 0.84)]
    o = lathe('cac', [(z, r) for r, z in prof], cm, seg=48)   # axis Y; rotate so it stands on Z
    o.rotation_euler = (math.pi / 2, 0, 0)
    for v in o.data.vertices:
        ang = math.atan2(v.co.z, v.co.x); k = 1 + 0.12 * math.cos(10 * ang); v.co.x *= k; v.co.z *= k
    ellipsoid('fl', (0.05, 0.03, 0.86), (0.08, 0.08, 0.04), principled('fl', hexc('#FF5CA8'), 0.4))
    finish('prop_cactus')
if want('prop_ice'):
    scene(scale=1.3); im = principled('ice', hexc('#8FD0F5'), 0.08, coat=1.0, spec=0.9)
    for (x, y, h, r, tl) in [(0, 0, 0.9, 0.17, 6), (0.22, 0.05, 0.6, 0.12, -8), (-0.2, -0.04, 0.5, 0.11, 10), (0.04, 0.2, 0.45, 0.1, -12)]:
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=r, radius2=r * 0.15, depth=h, location=(x, y, h / 2), rotation=(math.radians(tl), math.radians(-tl * 0.6), 0))
        o = bpy.context.object; o.data.materials.append(im); bpy.ops.object.shade_flat()
    finish('prop_ice')
if want('prop_crystal'):
    scene(True, 1.3); im = principled('cr', hexc('#9A6BFF'), 0.1, coat=1.0, spec=0.9)
    nt = im.node_tree; bsd = nt.nodes['Principled BSDF']; bsd.inputs['Emission Color'].default_value = (*hexc('#7A4BFF'), 1); bsd.inputs['Emission Strength'].default_value = 1.0
    for (x, y, h, r, tl) in [(0, 0, 0.9, 0.16, 8), (0.2, 0.06, 0.55, 0.11, -10), (-0.2, -0.03, 0.5, 0.1, 12)]:
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=r, radius2=r * 0.1, depth=h, location=(x, y, h / 2), rotation=(math.radians(tl), math.radians(-tl * 0.6), 0))
        o = bpy.context.object; o.data.materials.append(im); bpy.ops.object.shade_flat()
    finish('prop_crystal')
if want('prop_pylon'):
    scene(True, 1.3); hull = principled('h', hexc('#14123A'), 0.3, metallic=0.8); gl = emission('g', hexc('#2DE2E6'), 5.0)
    box('pyl', -0.22, 0.22, -0.22, 0.22, 0, 0.62, 0.04, hull)
    for sx in (-1, 1):
        for sy in (-1, 1):
            box('e', sx * 0.2 - 0.02, sx * 0.2 + 0.02, sy * 0.2 - 0.02, sy * 0.2 + 0.02, 0.02, 0.6, 0, gl)
    box('top', -0.14, 0.14, -0.14, 0.14, 0.62, 0.66, 0.0, gl)
    finish('prop_pylon')

# ---- obstacles (in-field discs). circle of diameter ~100px (1.0 BU) centred
def obst_scene(dark=False): scene(dark, 1.28)
if want('obstacle_neon'):
    obst_scene(True)
    hull = principled('h', hexc('#2A0F28'), 0.3, metallic=0.8); gl = emission('g', hexc('#FF2D95'), 4.0)
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.48, depth=0.18, location=(0, 0, 0.09)); o = bpy.context.object; o.data.materials.append(hull); bpy.ops.object.shade_smooth()
    bpy.ops.mesh.primitive_torus_add(major_radius=0.40, minor_radius=0.035, location=(0, 0, 0.2)); o = bpy.context.object; o.data.materials.append(gl); bpy.ops.object.shade_smooth()
    ellipsoid('core', (0, 0, 0.32), (0.26, 0.26, 0.24), principled('co', hexc('#FF8AC8'), 0.15, coat=1.0))
    ellipsoid('cg', (0, 0, 0.32), (0.2, 0.2, 0.18), gl)
    finish('obstacle_neon')
if want('obstacle_desert'):
    scene(); rock('r', '#8C7B66', '#BBA78A', 12, (0.48, 0.48, 0.42), 0.9, 1.2); finish('obstacle_desert')
if want('obstacle_frozen'):
    scene(); im = principled('ice', hexc('#6DB4E0'), 0.1, coat=1.0, spec=0.9)
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.46, depth=0.7, location=(0, 0, 0.35), rotation=(0, 0, 0.3)); o = bpy.context.object; o.data.materials.append(im)
    md = o.modifiers.new('b', 'BEVEL'); md.width = 0.07; md.segments = 3; apply_mod(o, 'b'); bpy.ops.object.shade_smooth()
    ellipsoid('cap', (0, 0, 0.7), (0.38, 0.38, 0.11), principled('sn', hexc('#F4FBFF'), 0.7))
    finish('obstacle_frozen')
if want('obstacle_space'):
    scene(True); rock('a', '#4A4260', '#8C84A0', 21, (0.50, 0.48, 0.40), 0.7, 1.6, 4, 2.0, 0.28)
    ellipsoid('cr', (0.15, 0.1, 0.38), (0.12, 0.12, 0.03), principled('cr', hexc('#2A2438'), 0.9))
    finish('obstacle_space')
