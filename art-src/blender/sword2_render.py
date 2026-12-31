"""Directional sword fighter sprites. blender -b --python sword2_render.py -- <p1|p2> <outdir> [anims|all] [dirs|all] [res] [samples]
Heading yaw (camera looks along +Y at 52deg pitch): front=180, frontright=-135, right=-90, backright=-45, back=0.
Frame 144px, ortho 6.4 (22.5 px/unit); origin (ground contact) lands at pixel (72,99)."""
import bpy, sys, math, os
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sword2_char as W
import sumo_char as C
rad = math.radians
argv = sys.argv[sys.argv.index('--') + 1:]
variant, outdir = argv[0], argv[1]
only = None if len(argv) < 3 or argv[2] == 'all' else argv[2].split(',')
dirs_sel = None if len(argv) < 4 or argv[3] == 'all' else argv[3].split(',')
RES = int(argv[4]) if len(argv) > 4 else 432
SAMPLES = int(argv[5]) if len(argv) > 5 else 24
os.makedirs(outdir, exist_ok=True)
VAR = {'p1': ('#F16A55', '#EDB88F', '#D49A72'), 'p2': ('#548EFF', '#E0A67E', '#C68A64')}
R = W.build(*VAR[variant])
root = bpy.data.objects.new('root', None); bpy.context.scene.collection.objects.link(root)
R['tumble'].parent = root
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = True
try: sc.cycles.denoiser = 'OPENIMAGEDENOISE'
except Exception: pass
sc.cycles.max_bounces = 3
sc.render.resolution_x = sc.render.resolution_y = RES
sc.render.resolution_percentage = 100; sc.render.film_transparent = True
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.66, 0.70, 0.80, 1); bg.inputs['Strength'].default_value = 1.0
def sun(name, pos, energy, angle, color=(1, 1, 1)):
    ld = bpy.data.lights.new(name, 'SUN'); ld.energy = energy; ld.angle = rad(angle); ld.color = color
    o = bpy.data.objects.new(name, ld); sc.collection.objects.link(o); o.location = pos
    o.rotation_euler = (Vector((0, 0, 1)) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
sun('key', (0, -3, 6), 3.0, 25, (1.0, 0.97, 0.92))
sun('fillL', (-4, 0, 3), 0.55, 40, (0.85, 0.9, 1.0))
sun('fillR', (4, 0, 3), 0.55, 40, (0.85, 0.9, 1.0))
sun('top', (0, 2, 8), 0.6, 30)
TILT = 38.0
cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = 6.4
cam.shift_y = 0.19
co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co)
d = 14
co.location = Vector((0, -d * math.sin(rad(TILT)), d * math.cos(rad(TILT))))
co.rotation_euler = (rad(TILT), 0, 0); cam.clip_end = 60; sc.camera = co
DIRS = {'front': 180, 'frontright': -135, 'right': -90, 'backright': -45, 'back': 0}

def legs(R_, L_):
    return dict(legR=dict(hx=R_[0], hy=R_[1], kn=R_[2]), legL=dict(hx=L_[0], hy=L_[1], kn=L_[2]))
def arms(R_, L_):
    return dict(armR=dict(sx=R_[0], sy=R_[1], el=R_[2], sz=R_[3] if len(R_) > 3 else 0),
                armL=dict(sx=L_[0], sy=L_[1], el=L_[2], sz=L_[3] if len(L_) > 3 else 0))
def P(l, a, **k):
    o = dict(hpitch=4, hyaw=-180); o.update(l); o.update(a); o.update(k)
    if 'hy_' in o: o['hyaw'] = -180 + o.pop('hy_')
    return o
ST = ((-8, 12, 26), (14, 12, 28))   # staggered ready stance (sword foot back)
A = {}
A['idle'] = ([P(legs(*ST), arms((26, 26, 62), (40, 24, 80)), swt=16 + 3 * b, lean=3, breath=b, hpitch=4 + 2 * b, cape=8 + 4 * b)
              for b in [math.sin(2 * math.pi * i / 4) for i in range(4)]], 'neutral')
walk = []
for i in range(6):
    ph = 2 * math.pi * i / 6; s, c = math.sin(ph), math.cos(ph); lr, ll = max(0, c), max(0, -c)
    walk.append(P(dict(legR=dict(hx=4 + 24 * s, hy=8, kn=22 + 38 * lr), legL=dict(hx=4 - 24 * s, hy=8, kn=22 + 38 * ll)),
                  arms((26 - 6 * s, 26, 62), (40 + 16 * s, 24, 70)), swt=16, lean=6, twist=5 * s, breath=0.5 * abs(c), cape=14 + 6 * abs(c)))
A['walk'] = (walk, 'neutral')
A['attack'] = ([
    P(legs((-14, 14, 36), (10, 14, 36)), arms((78, 10, 72, -62), (36, 30, 60)), swt=34, lean=-3, twist=-20, cape=6),
    P(legs((-18, 16, 44), (8, 14, 40)), arms((88, 8, 56, -100), (30, 34, 56)), swt=18, lean=-8, twist=-36, cape=-4, hpitch=2),
    P(legs((-10, 16, 22), (38, 14, 40)), arms((90, 6, 22, -14), (24, 40, 50)), swt=4, lean=10, twist=4, dy=0.06, cape=30),
    P(legs((-4, 16, 20), (44, 14, 38)), arms((92, 6, 12, 58), (20, 46, 40)), swt=0, lean=16, twist=32, dy=0.08, cape=40),
    P(legs((-4, 14, 24), (36, 14, 36)), arms((84, 8, 36, 44), (28, 40, 54)), swt=24, lean=10, twist=22, dy=0.04, cape=22),
    P(legs((0, 12, 26), (22, 12, 30)), arms((54, 12, 62, 12), (38, 28, 70)), swt=52, lean=5, twist=8, dy=0.04, cape=12),
], 'strain')
A['heavy'] = ([
    P(legs((-10, 14, 34), (12, 14, 34)), arms((104, 10, 88, -6), (30, 34, 60)), swt=88, lean=-4, twist=-8, cape=6),
    P(legs((-18, 16, 48), (8, 14, 44)), arms((160, 10, 70, -6), (20, 40, 50)), swt=104, lean=-10, bend=6, twist=-10, cape=-6),
    P(legs((-20, 16, 52), (6, 14, 48)), arms((176, 8, 58, -6), (16, 46, 46)), swt=118, lean=-14, bend=8, twist=-12, cape=-14, hpitch=0),
    P(legs((-8, 16, 24), (40, 14, 44)), arms((74, 6, 26, 0), (-6, 40, 30)), swt=56, lean=24, bend=14, dy=0.06, cape=44),
    P(legs((-4, 16, 20), (46, 14, 46)), arms((62, 6, 8, 0), (-16, 44, 26)), swt=12, lean=28, bend=16, dy=0.08, cape=48),
    P(legs((0, 14, 28), (30, 14, 36)), arms((60, 10, 42, 0), (24, 34, 60)), swt=44, lean=12, bend=6, dy=0.03, cape=20),
], 'strain')
A['block'] = ([
    P(legs((-12, 22, 52), (18, 20, 54)), arms((60, 0, 100, -10), (66, 0, 96)), swt=66, lean=3, dz=-0.1, hpitch=0, cape=10),
    P(legs((-14, 24, 58), (20, 22, 60)), arms((70, -6, 108, -16), (74, -4, 102)), swt=76, lean=4, hpitch=-2, cape=14),
    P(legs((-14, 24, 56), (20, 22, 58)), arms((68, -4, 106, -14), (72, -2, 100)), swt=74, lean=4, hpitch=-2, cape=12, breath=1),
], 'strain')
A['dodge'] = ([
    P(legs((-10, 16, 66), (22, 16, 66)), arms((-20, 30, 50), (-10, 40, 50)), swt=60, lean=12, hpitch=8, cape=0),
    P(legs((26, 14, 70), (34, 14, 80)), arms((50, 58, 40), (36, 64, 40)), swt=50, lean=-16, air=0.42, hpitch=10, cape=46),
    P(legs((22, 14, 50), (30, 14, 60)), arms((54, 60, 36), (40, 66, 36)), swt=48, lean=-22, air=0.5, hpitch=12, cape=52),
    P(legs((-6, 18, 62), (20, 18, 66)), arms((40, 40, 60), (46, 40, 60)), swt=60, lean=-4, hpitch=6, cape=18),
], 'neutral')
A['hit'] = ([
    P(legs((-6, 16, 40), (16, 14, 36)), arms((60, 58, 34), (22, 62, 30)), swt=40, lean=-22, hpitch=18, dy=-0.1, cape=30),
    P(legs((-10, 18, 44), (20, 16, 38)), arms((72, 70, 28), (14, 70, 24)), swt=34, lean=-32, hpitch=24, dy=-0.2, cape=40, twist=6),
    P(legs((-8, 16, 36), (16, 14, 34)), arms((54, 44, 50), (28, 46, 44)), swt=50, lean=-14, hpitch=14, dy=-0.06, cape=22),
], 'shocked')
A['guardbreak'] = ([
    P(legs((-10, 20, 36), (18, 18, 30)), arms((150, 40, 30, -14), (28, 72, 20)), swt=100, lean=-24, twist=-10, hpitch=20, dy=-0.1, cape=34),
    P(legs((-12, 22, 40), (22, 18, 34)), arms((158, 36, 24, -10), (22, 78, 16)), swt=108, lean=-30, twist=0, hpitch=24, dy=-0.16, cape=44),
    P(legs((-10, 20, 36), (18, 18, 30)), arms((146, 44, 34, -14), (30, 70, 22)), swt=96, lean=-26, twist=10, hpitch=20, dy=-0.12, cape=36),
], 'shocked')
A['victory'] = ([
    P(legs((-4, 14, 26), (10, 14, 26)), arms((156, 14, 26), (12, 44, 118)), swt=22, lean=-3, hpitch=-6, cape=10),
    P(legs((0, 12, 34), (8, 12, 34)), arms((160, 12, 20), (8, 46, 120)), swt=20, lean=-6, air=0.22, hpitch=-10, cape=40),
    P(legs((-4, 14, 26), (10, 14, 26)), arms((156, 14, 24), (10, 44, 118)), swt=22, lean=-3, hpitch=-6, cape=12, breath=1),
    P(legs((0, 12, 30), (8, 12, 30)), arms((160, 12, 20), (8, 46, 120)), swt=20, lean=-5, air=0.1, hpitch=-9, cape=28),
], 'neutral')
A['defeat'] = ([
    P(legs((30, 14, 70), (20, 14, 60)), arms((18, 14, 40), (30, 40, 60)), swt=2, lean=10, bend=8, hpitch=-6, dy=0.0, cape=-4),
    P(legs((52, 14, 106), (34, 14, 84)), arms((12, 12, 30), (34, 46, 50)), swt=0, lean=18, bend=12, hpitch=-14, cape=-8),
    P(legs((64, 12, 120), (50, 12, 96)), arms((8, 10, 24), (34, 50, 44)), swt=0, lean=26, bend=16, hpitch=-20, cape=-10),
    P(legs((66, 12, 122), (52, 12, 98)), arms((8, 10, 22), (36, 52, 40)), swt=0, lean=28, bend=18, hpitch=-24, cape=-12, breath=-1),
], 'strain')

for an, (frames, face) in A.items():
    if only and an not in only: continue
    C.set_face(R, face)
    for dn, yaw in DIRS.items():
        if dirs_sel and dn not in dirs_sel: continue
        root.rotation_euler = (0, 0, rad(yaw))
        for i, p in enumerate(frames):
            if dn in ('front', 'frontright') and p.get('lean', 0) > 8:
                p = dict(p); k = 0.55 if dn == 'front' else 0.75
                p['hpitch'] = p.get('hpitch', 4) + (20 if dn == 'front' else 10); p['lean'] = p['lean'] * k; p['bend'] = p.get('bend', 0) * k
            q = dict(p); q['hyaw'] = p.get('hyaw', -180); q['hpitch'] = p.get('hpitch', 4) + 22
            W.apply_pose(R, q, ground=True)
            sc.render.filepath = os.path.join(outdir, '%s_%s_%s_%02d.png' % (variant, an, dn, i))
            bpy.ops.render.render(write_still=True)
