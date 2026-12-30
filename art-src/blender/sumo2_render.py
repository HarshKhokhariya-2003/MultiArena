"""Directional sumo sprites. blender -b --python sumo2_render.py -- <p1|p2> <outdir> [anims,csv|all] [dirs,csv|all] [res] [samples]
Character is built by sumo_char.py (faces +Y locally). Camera looks along +Y from -Y at 52deg pitch, so heading yaw:
front=180, frontright=-135, right=-90, backright=-45, back=0. Origin (ground contact) lands at pixel (80,104) of 160."""
import bpy, sys, math, os
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sumo_char as C
rad = math.radians
argv = sys.argv[sys.argv.index('--') + 1:]
variant, outdir = argv[0], argv[1]
only = None if len(argv) < 3 or argv[2] == 'all' else argv[2].split(',')
dirs_sel = None if len(argv) < 4 or argv[3] == 'all' else argv[3].split(',')
RES = int(argv[4]) if len(argv) > 4 else 480
SAMPLES = int(argv[5]) if len(argv) > 5 else 24
os.makedirs(outdir, exist_ok=True)
VAR = {'p1': ('#F16A55', '#EDB88F', '#D49A72'), 'p2': ('#548EFF', '#E0A67E', '#C68A64')}
R = C.build(*VAR[variant])
K = 1.5  # leg lengthening so legs/feet read below the belly
for nm in 'RL':
    hp = bpy.data.objects['hip' + nm]
    for ch in list(hp.children):
        if ch.name.startswith('thigh'): ch.location.z *= K; ch.scale.z *= K
        if ch.name.startswith('knee'):
            ch.location.z *= K
            for c2 in ch.children:
                if c2.name.startswith('shin'): c2.location.z *= K; c2.scale.z *= K
                if c2.name.startswith('ankle'): c2.location.z *= K
root = bpy.data.objects.new('root', None); bpy.context.scene.collection.objects.link(root)
R['tumble'].parent = root

sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = True
try: sc.cycles.denoiser = 'OPENIMAGEDENOISE'
except Exception: pass
sc.cycles.max_bounces = 3
sc.render.resolution_x = sc.render.resolution_y = RES
sc.render.resolution_percentage = 100
sc.render.film_transparent = True
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.66, 0.70, 0.80, 1); bg.inputs['Strength'].default_value = 0.9
def sun(name, pos, energy, angle, color=(1, 1, 1)):
    ld = bpy.data.lights.new(name, 'SUN'); ld.energy = energy; ld.angle = rad(angle); ld.color = color
    o = bpy.data.objects.new(name, ld); sc.collection.objects.link(o); o.location = pos
    o.rotation_euler = (Vector((0, 0, 1)) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
# near-symmetric lighting so mirrored (left) headings stay consistent; light fixed to camera
sun('key', (0, -3, 6), 3.0, 25, (1.0, 0.97, 0.92))
sun('fillL', (-4, 0, 3), 0.55, 40, (0.85, 0.9, 1.0))
sun('fillR', (4, 0, 3), 0.55, 40, (0.85, 0.9, 1.0))
sun('top', (0, 2, 8), 0.6, 30)
TILT = 38.0
cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = 4.8
cam.shift_y = 0.15 + 0.0
co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co)
d = 14
co.location = Vector((0, -d * math.sin(rad(TILT)), d * math.cos(rad(TILT))))
co.rotation_euler = (rad(TILT), 0, 0); cam.clip_end = 60; sc.camera = co

DIRS = {'front': 180, 'frontright': -135, 'right': -90, 'backright': -45, 'back': 0}

def legs(hx, hy, kn, hx2=None, kn2=None, hy2=None):
    return dict(legR=dict(hx=hx, hy=hy, kn=kn), legL=dict(hx=hx if hx2 is None else hx2, hy=hy if hy2 is None else hy2, kn=kn if kn2 is None else kn2))
def arms(sx, sy, el, sx2=None, sy2=None, el2=None):
    return dict(armR=dict(sx=sx, sy=sy, el=el), armL=dict(sx=sx if sx2 is None else sx2, sy=sy if sy2 is None else sy2, el=el if el2 is None else el2))
def P(legs_=None, arms_=None, **k):
    o = dict(hpitch=4, hyaw=-180)
    if legs_: o.update(legs_)
    if arms_: o.update(arms_)
    o.update(k)
    if 'hy_' in o: o['hyaw'] = -180 + o.pop('hy_')
    return o

A = {}
A['idle'] = ([P(legs(14, 36, 40), arms(14 + 3 * b, 34 + 3 * b, 40), breath=b, lean=3, hpitch=4 + 2 * b)
              for b in [math.sin(2 * math.pi * i / 4) for i in range(4)]], 'neutral')
walk = []
for i in range(6):
    ph = 2 * math.pi * i / 6; s, c = math.sin(ph), math.cos(ph); lr, ll = max(0, c), max(0, -c)
    walk.append(P(dict(legR=dict(hx=14 + 20 * s, hy=26 + 10 * lr, kn=34 + 38 * lr), legL=dict(hx=14 - 20 * s, hy=26 + 10 * ll, kn=34 + 38 * ll)),
                  dict(armR=dict(sx=22 - 16 * s, sy=28, el=45), armL=dict(sx=22 + 16 * s, sy=28, el=45)),
                  lean=6, twist=6 * s, roll=5 * s, breath=0.5 * abs(c), hy_=-4 * s))
A['walk'] = (walk, 'neutral')
A['run'] = ([
    P(dict(legR=dict(hx=38, hy=24, kn=58), legL=dict(hx=-26, hy=24, kn=16)), arms(70, 16, 40, 20, 24, 70), lean=22, dy=-0.05, hpitch=14),
    P(dict(legR=dict(hx=30, hy=24, kn=20), legL=dict(hx=30, hy=24, kn=70)), arms(30, 22, 70, 80, 16, 40), lean=26, dy=0.0, dz=0.12, hpitch=14),
    P(dict(legR=dict(hx=-26, hy=24, kn=16), legL=dict(hx=38, hy=24, kn=58)), arms(20, 24, 70, 70, 16, 40), lean=22, dy=-0.05, hpitch=14),
], 'strain')
A['push'] = ([P(dict(legR=dict(hx=34, hy=24, kn=62), legL=dict(hx=-22 - 3 * i, hy=24, kn=16)),
               arms(92, 10, el, 92, 10, el), lean=ln, dy=dy, hpitch=10, twist=2 * (i - 1))
              for i, (dy, el, ln) in enumerate([(-0.15, 30, 24), (0.0, 6, 32), (-0.08, 14, 28)])], 'strain')
A['guard'] = ([P(legs(24, 46, 72), arms(56, -18 - 2 * i, 112 + 4 * i, 56, -18 - 2 * i, 112 + 4 * i), lean=2, hpitch=-2, dz=-0.03 * i, breath=i)
               for i in range(2)], 'strain')
A['knockback'] = ([
    P(legs(26, 26, 20), arms(70, 62, 30, 40, 80, 50), lean=-18, dy=-0.2, hpitch=14),
    P(dict(legR=dict(hx=34, hy=30, kn=10), legL=dict(hx=20, hy=34, kn=26)), arms(48, 92, 20, 84, 56, 34), lean=-30, dy=-0.4, hpitch=22, twist=-6, dz=0.06),
    P(dict(legR=dict(hx=28, hy=28, kn=18), legL=dict(hx=38, hy=30, kn=8)), arms(78, 80, 26, 40, 90, 22), lean=-24, dy=-0.33, hpitch=18, twist=5),
], 'shocked')
A['stumble'] = ([
    P(dict(legR=dict(hx=40, hy=22, kn=24), legL=dict(hx=-20, hy=26, kn=38)), arms(46, 70, 24, 70, 50, 38), lean=16, dy=0.08, hpitch=6, twist=6),
    P(dict(legR=dict(hx=-18, hy=26, kn=40), legL=dict(hx=38, hy=22, kn=22)), arms(70, 50, 38, 46, 70, 24), lean=20, dy=0.12, hpitch=8, twist=-6),
], 'shocked')
A['fall'] = ([
    P(legs(30, 30, 14), arms(50, 90, 20), lean=-40, dy=-0.2, dz=0.12, hpitch=20),
    P(legs(46, 36, 24, 20, 40), arms(40, 100, 25, 90, 80, 20), lean=-95, dy=-0.1, dz=0.25, scale=0.9, hpitch=22, yaw=10),
    P(legs(40, 40, 30), arms(78, 98, 24), lean=-170, dy=0.05, dz=0.3, scale=0.78, hpitch=22, yaw=22),
], 'shocked')
A['victory'] = ([
    P(legs(18, 40, 46), arms(10, 120, 24), lean=-4, hpitch=-6, breath=0),
    P(legs(14, 36, 24), arms(8, 150, 14), lean=-8, hpitch=-10, dz=0.14, breath=1),
    P(legs(18, 40, 46), arms(10, 128, 24, 12, 138, 20), lean=-4, hpitch=-6, breath=0.5),
], 'neutral')
A['defeat'] = ([
    P(legs(26, 28, 56), arms(6, 18, 14), lean=22, bend=12, hpitch=-8, breath=-0.5),
    P(legs(28, 28, 62), arms(0, 16, 10), lean=26, bend=16, hpitch=-14, dz=-0.04, breath=-1),
], 'strain')

def apply(p, ground=True):
    q = dict(p); q['hyaw'] = p.get('hyaw', -180); q['hpitch'] = p.get('hpitch', 4) + 22
    C.apply_pose(R, q, ground=ground)

for an, (frames, face) in A.items():
    if only and an not in only: continue
    C.set_face(R, face)
    for dn, yaw in DIRS.items():
        if dirs_sel and dn not in dirs_sel: continue
        root.rotation_euler = (0, 0, rad(yaw))
        for i, p in enumerate(frames):
            if dn in ('front', 'frontright') and p.get('lean', 0) > 8 and an not in ('knockback', 'fall'):
                # leaning toward the camera hides the face: lean less and tip the head up for these headings
                p = dict(p); k = 0.5 if dn == 'front' else 0.7
                p['hpitch'] = p.get('hpitch', 4) + (22 if dn == 'front' else 12); p['lean'] = p['lean'] * k; p['bend'] = p.get('bend', 0) * k
            apply(p, ground=(an != 'fall'))
            sc.render.filepath = os.path.join(outdir, '%s_%s_%s_%02d.png' % (variant, an, dn, i))
            bpy.ops.render.render(write_still=True)
if not only:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'blend', 'sumo2_%s.blend' % variant))
