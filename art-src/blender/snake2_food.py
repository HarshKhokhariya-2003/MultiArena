"""Food (4) + power-up (5) orbs, 128x128, plus soft shadow. blender -b --python snake2_food.py [-- name ...]"""
import bpy, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from snake2_lib import *
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
want = lambda k: (not argv) or (k in argv)
N = 128

def scene():
    new_scene(N, N, samples=SAMPLES + 16, ss=SS)
    lights(3.4, 0.35, 25)
    tilt_cam(1.16, 28, target=(0, 0, 0.42))

def out(n): return os.path.join(OUT, 'snake2_%s.png' % n)

def apple(name, body_hex, leaf_hex, metal=False):
    scene()
    if metal:
        m = principled('body', hexc(body_hex), 0.25, coat=0.7, spec=0.8, Emission_Strength=0.0)
        m.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (*hexc('#FFB000'), 1); m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0.35
    else:
        m = principled('body', hexc(body_hex), 0.3, coat=0.5, spec=0.5)
    el = [('BALL', (-0.2, 0, 0.0), 1.0, (0.62, 0.62, 0.62), 2.0), ('BALL', (0.2, 0, 0.0), 1.0, (0.62, 0.62, 0.62), 2.0),
          ('BALL', (0, 0.0, 0.0), 1.0, (0.64, 0.6, 0.6), 2.0)]
    mb = bpy.data.metaballs.new('ap')
    ap = ellipsoid('apple', (0, 0, 0.42), (0.47, 0.47, 0.42), m, seg=64, rings=40)
    # dimple at top: squash a little with a cutting sphere-free approach -> lattice-less: scale z + lathe stem hole via shading only
    stem = principled('stem', hexc('#5A3C1E'), 0.6)
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.03, depth=0.30, location=(0.03, 0.0, 0.88), rotation=(0, math.radians(12), 0)); o = bpy.context.object; o.data.materials.append(stem); bpy.ops.object.shade_smooth()
    leaf = principled('leaf', hexc(leaf_hex), 0.4, coat=0.2)
    ellipsoid('leaf', (0.19, 0.04, 0.92), (0.17, 0.075, 0.018), leaf, rot=(0, math.radians(-12), math.radians(20)))
    ellipsoid('dim', (0, 0, 0.84), (0.14, 0.14, 0.04), principled('dim', tint(hexc(body_hex), 0.35), 0.6))
    render(out(name), ss=SS, size=(N, N))

def energy():
    scene()
    shell = principled('shell', hexc('#3DD6FF'), 0.08, coat=1.0, spec=0.8)
    ellipsoid('orb', (0, 0, 0.42), (0.44, 0.44, 0.42), shell, seg=64, rings=40)
    core = emission('core', hexc('#BFF4FF'), 1.2)
    bolt = [(0.06, 0.34), (-0.16, -0.02), (-0.02, -0.02), (-0.08, -0.34), (0.16, 0.06), (0.02, 0.06), (0.12, 0.34)]
    bolt = [(x * 0.9, y * 0.9) for x, y in [(0.07, 0.36), (-0.17, -0.03), (-0.01, -0.03), (-0.07, -0.36), (0.17, 0.05), (0.02, 0.05), (0.14, 0.36)]]
    poly_prism('bolt', [(0.05, 0.30), (-0.15, -0.02), (-0.02, -0.02), (-0.07, -0.30), (0.15, 0.04), (0.02, 0.04), (0.10, 0.30)], 0.80, 0.86, principled('bw', hexc('#FFFFFF'), 0.3, coat=0.6), bevel=0.012)
    ellipsoid('glow', (0, 0, 0.42), (0.36, 0.36, 0.34), core)
    render(out('food_energy'), ss=SS, size=(N, N))

def crystal():
    scene()
    m = principled('cry', hexc('#B96BFF'), 0.12, coat=0.9, spec=0.9)
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Emission Color'].default_value = (*hexc('#8A3DFF'), 1); b.inputs['Emission Strength'].default_value = 0.6
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1, location=(0, 0, 0.5))
    o = bpy.context.object; o.scale = (0.40, 0.40, 0.56); o.data.materials.append(m)
    bpy.ops.object.shade_flat()
    # facet the shape: cut a hex gem silhouette by using a cylinder-based gem
    bpy.data.objects.remove(o)
    pts = [(0, 0.5), (0.36, 0.2), (0.36, -0.1), (0, -0.5), (-0.36, -0.1), (-0.36, 0.2)]
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.34, radius2=0.0, depth=0.62, location=(0, 0, 0.75), rotation=(0, 0, math.radians(22)))
    top = bpy.context.object; top.data.materials.append(m); bpy.ops.object.shade_flat()
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.34, radius2=0.0, depth=0.80, location=(0, 0, 0.24), rotation=(math.pi, 0, math.radians(22)))
    bot = bpy.context.object; bot.data.materials.append(m); bpy.ops.object.shade_flat()
    ellipsoid('spk', (-0.16, -0.10, 0.8), (0.05, 0.05, 0.02), emission('sp', (1, 1, 1), 6.0))
    render(out('food_crystal'), ss=SS, size=(N, N))

def power(kind, hexcol, emblem):
    scene()
    m = principled('orb', hexc(hexcol), 0.3, coat=0.6, spec=0.6)
    ellipsoid('orb', (0, 0, 0.42), (0.46, 0.46, 0.42), m, seg=64, rings=40)
    ring = principled('rim', hexc('#FFFFFF'), 0.25, coat=0.5)
    wm = principled('em', hexc('#FFFFFF'), 0.25, coat=0.6)
    z0, z1 = 0.80, 0.86
    if emblem == 'bolt':
        poly_prism('e', [(0.05, 0.30), (-0.15, -0.02), (-0.02, -0.02), (-0.07, -0.30), (0.15, 0.04), (0.02, 0.04), (0.10, 0.30)], z0, z1, wm, bevel=0.012)
    elif emblem == 'shield':
        pts = [(-0.22, 0.24), (0.22, 0.24), (0.22, 0.02), (0.16, -0.14), (0.0, -0.28), (-0.16, -0.14), (-0.22, 0.02)]
        poly_prism('e', pts, z0, z1, wm, bevel=0.015)
        poly_prism('e2', [(-0.12, 0.16), (0.12, 0.16), (0.12, 0.03), (0.08, -0.08), (0.0, -0.17), (-0.08, -0.08), (-0.12, 0.03)], z1, z1 + 0.01, principled('in', hexc(hexcol), 0.3), bevel=0.004)
    elif emblem == 'magnet':
        pts = []
        R0, R1 = 0.26, 0.13
        outer = [(R0 * math.cos(math.radians(a)), R0 * math.sin(math.radians(a))) for a in range(0, 181, 12)]
        inner = [(R1 * math.cos(math.radians(a)), R1 * math.sin(math.radians(a))) for a in range(180, -1, -12)]
        pts = outer + [(-R0, -0.16), (-R1, -0.16)] + inner[:] + [(R1, -0.16), (R0, -0.16)]
        # build as: outer arc, left leg, inner arc back, right leg
        pts = outer + [(-R0, -0.16), (-R1, -0.16)] + inner + [(R1, -0.16), (R0, -0.16)]
        pts = [(x, y + 0.02) for x, y in pts]
        # outer arc goes 0..180 (right->left); then down left leg, inner arc 180->0 (left->right), down right leg
        poly_prism('e', outer + [(-R0, -0.14), (-R1, -0.14)] + inner + [(R1, -0.14), (R0, -0.14)], z0, z1, wm, bevel=0.008) if False else None
        poly_prism('e', [(R0, -0.14)] + outer + [(-R0, -0.14), (-R1, -0.14)] + inner[:-1] + [(R1, -0.14)] if False else outer + [(-R0, -0.14), (-R1, -0.14)] + inner + [(R1, -0.14)], z0, z1, wm, bevel=0.008)
        for sx in (-1, 1):
            poly_prism('tip', [(sx * R1, -0.14), (sx * R0, -0.14), (sx * R0, -0.24), (sx * R1, -0.24)], z0, z1, principled('tipc', hexc('#E03030'), 0.3, coat=0.4), bevel=0.006)
    elif emblem == 'two':
        bpy.ops.object.text_add(location=(0, -0.01, z0))
        t = bpy.context.object; t.data.body = '2x'; t.data.size = 0.42; t.data.extrude = 0.03; t.data.align_x = 'CENTER'; t.data.align_y = 'CENTER'
        t.data.bevel_depth = 0.006
        bpy.ops.object.convert(target='MESH'); t = bpy.context.object; t.data.materials.append(wm); bpy.ops.object.shade_smooth()
    elif emblem == 'snow':
        for a in (0, 60, 120):
            bpy.ops.mesh.primitive_cube_add(location=(0, 0, 0.83)); o = bpy.context.object
            o.scale = (0.28, 0.04, 0.03); o.rotation_euler = (0, 0, math.radians(a)); o.data.materials.append(wm)
            bpy.ops.object.transform_apply(scale=True)
        ellipsoid('c', (0, 0, 0.83), (0.06, 0.06, 0.04), wm)
    render(out('power_' + kind), ss=SS, size=(N, N))

if want('apple'): apple('food_normal', '#E3263B', '#3FB84A')
if want('golden'): apple('food_golden', '#FFC62E', '#3FB84A', metal=True)
if want('energy'): energy()
if want('crystal'): crystal()
if want('powers'):
    power('speed', '#FFB81F', 'bolt'); power('shield', '#3FA8F0', 'shield'); power('magnet', '#F0408F', 'magnet')
    power('double', '#4FD13F', 'two'); power('slow', '#9A6BFF', 'snow')

# shadow sprite (soft ellipse) via ImageMagick
if want('shadow'):
    subprocess.check_call(['magick', '-size', '128x128', 'xc:none', '-fill', 'black', '-draw', 'ellipse 64,64 34,28 0,360', '-blur', '0x9', '-channel', 'A', '-evaluate', 'multiply', '0.7', '+channel', out('shadow')])
