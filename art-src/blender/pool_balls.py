"""Render 16 pool balls (128x128) + soft ball shadow. blender -b --python pool_balls.py [-- only_n]"""
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(ROOT, 'multiarena-godot', 'assets', 'sprites', 'pool')
TEX = os.path.join(HERE, 'tex')
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
only = [int(a) for a in argv] if argv else list(range(16))
ROTX = float(os.environ.get('ROTX', 90)); ROTZ = float(os.environ.get('ROTZ', 180)); ROTY = float(os.environ.get('ROTY', 0))
R = 0.585
S = 128

def scene(ball=True):
    new_scene(S, S, samples=96, ss=2)
    world((0.8, 0.85, 1.0), 0.10)
    sun((0.55, -0.5, -0.9), 2.4, 0.12)
    # soft fill from the opposite side
    bpy.ops.object.light_add(type='AREA', location=(-3, 4, 6))
    f = bpy.context.object
    f.data.energy = 60; f.data.size = 6; f.data.color = (0.9, 0.93, 1.0)
    f.rotation_euler = (math.radians(-35), math.radians(-25), 0)
    # small softbox -> crisp rounded window highlight, top-left
    bpy.ops.object.light_add(type='AREA', location=(-1.6, 1.6, 3.2))
    k = bpy.context.object
    k.data.energy = 200; k.data.shape = 'SQUARE'; k.data.size = 0.8
    k.rotation_euler = Vector((1.6, -1.6, -3.2)).normalized().to_track_quat('-Z', 'Y').to_euler()
    ortho_cam(1.30)

def ball_obj(n):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=R, segments=96, ring_count=48, location=(0, 0, R))
    o = bpy.context.object
    bpy.ops.object.shade_smooth()
    name = 'cue' if n == 0 else 'ball%02d' % n
    img = bpy.data.images.load(os.path.join(TEX, name + '.png'))
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = img
    t.interpolation = 'Cubic'
    nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.16
    b.inputs['Coat Weight'].default_value = 1.0
    b.inputs['Coat Roughness'].default_value = 0.03
    b.inputs['Specular IOR Level'].default_value = 0.6
    o.data.materials.append(m)
    # orient: equator (number spot) toward camera (+Z), plus deterministic spin so numbers vary
    o.rotation_euler = (math.radians(90), 0, math.radians(0))
    return o

if 'shadow' in argv or not argv:
    pass

for n in only:
    scene()
    o = ball_obj(n)
    o.rotation_euler = (math.radians(ROTX), math.radians(ROTY), math.radians(ROTZ + ((n * 37) % 50) - 25))
    # Euler XYZ: X first then Z; set number spot toward camera
    render(os.path.join(OUT, ('cue_ball' if n == 0 else 'ball%02d' % n) + '.png'), ss=2, size=(S, S))
    if n == only[-1] and len(only) == 16:
        save_blend(os.path.join(ROOT, 'art-src', 'blend', 'pool_balls.blend'))

if len(only) == 16:
    # soft shadow sprite (ball hovering slightly; sun-only shadow catcher), offset toward bottom-right
    shadow_scene(192, 192, 1.95, ss=2, samples=96, angle=0.26, direction=(0.3, -0.3, -0.9))
    bpy.ops.mesh.primitive_uv_sphere_add(radius=R, segments=48, ring_count=24, location=(0, 0, R + 0.05))
    bpy.context.object.visible_camera = False
    p = os.path.join(OUT, 'ball_shadow.png')
    render(p, ss=2, size=(192, 192)); finish_shadow(p, 0.6)
