"""Render sumo sprite frames. Usage: blender -b --python sumo_render.py -- <p1|p2> <outdir> [only_anim] [res] [samples]"""
import bpy, sys, math, os
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sumo_char as C
rad = math.radians

argv = sys.argv[sys.argv.index('--') + 1:]
variant, outdir = argv[0], argv[1]
only = argv[2] if len(argv) > 2 and argv[2] != 'all' else None
RES = int(argv[3]) if len(argv) > 3 else 512
SAMPLES = int(argv[4]) if len(argv) > 4 else 28
os.makedirs(outdir, exist_ok=True)

VAR = {'p1': ('#F16A55', '#EDB88F', '#D49A72'), 'p2': ('#548EFF', '#E0A67E', '#C68A64')}
R = C.build(*VAR[variant])

# ---------- scene ----------
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = True
try: sc.cycles.denoiser = 'OPENIMAGEDENOISE'
except Exception: pass
sc.cycles.max_bounces = 4
sc.render.resolution_x = sc.render.resolution_y = RES
sc.render.resolution_percentage = 100
sc.render.film_transparent = True
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'
sc.view_settings.look = 'None'

world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
bg = world.node_tree.nodes['Background']
bg.inputs['Color'].default_value = (0.62, 0.68, 0.80, 1)
bg.inputs['Strength'].default_value = 0.85

def sun(name, pos, energy, angle, color=(1, 1, 1)):
    ld = bpy.data.lights.new(name, 'SUN'); ld.energy = energy; ld.angle = rad(angle); ld.color = color
    o = bpy.data.objects.new(name, ld); sc.collection.objects.link(o)
    o.location = pos
    o.rotation_euler = (Vector((0, 0, 1)) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
sun('key', (-4, 3.5, 6), 3.4, 22, (1.0, 0.96, 0.9))     # soft top-left key
sun('fill', (4, -2, 3), 0.7, 40, (0.8, 0.88, 1.0))       # bottom-right cool fill

TILT = 38.0
target = Vector((0, 0.55, 1.0))
cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = 4.5
co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co)
d = 14
co.location = target + Vector((0, -d * math.sin(rad(TILT)), d * math.cos(rad(TILT))))
co.rotation_euler = (rad(TILT), 0, 0)
cam.clip_end = 60
sc.camera = co

# ---------- poses ----------
def legs(hx, hy, kn, hx2=None, kn2=None):
    return dict(legR=dict(hx=hx, hy=hy, kn=kn), legL=dict(hx=hx if hx2 is None else hx2, hy=hy, kn=kn if kn2 is None else kn2))
def arms(sx, sy, el, sx2=None, sy2=None, el2=None):
    return dict(armR=dict(sx=sx, sy=sy, el=el), armL=dict(sx=sx if sx2 is None else sx2, sy=sy if sy2 is None else sy2, el=el if el2 is None else el2))
def P(**k):
    out = {}
    for a in k.values():
        pass
    for key, v in k.items():
        if isinstance(v, dict) and key in ('legs', 'arms'):
            out.update(v)
        else:
            out[key] = v
    return out

ANIMS = {}
# idle: breathing
idle = []
for i in range(4):
    b = math.sin(2 * math.pi * i / 4)
    idle.append(P(legs=legs(20, 38, 38), arms=arms(16 + 4 * b, 36 + 3 * b, 38), breath=b, lean=4, hpitch=58 + 2 * b, hyaw=3 * b))
ANIMS['idle'] = (idle, 'neutral')
# walk: stomping shuffle
walk = []
for i in range(6):
    ph = 2 * math.pi * i / 6
    s, c = math.sin(ph), math.cos(ph)
    lr, ll = max(0, c), max(0, -c)
    walk.append(P(
        legs=dict(legR=dict(hx=16 + 22 * s, hy=22 + 10 * lr, kn=32 + 40 * lr), legL=dict(hx=16 - 22 * s, hy=22 + 10 * ll, kn=32 + 40 * ll)),
        arms=dict(armR=dict(sx=26 - 18 * s, sy=26, el=50), armL=dict(sx=26 + 18 * s, sy=26, el=50)),
        lean=6, twist=7 * s, roll=4 * s, breath=0.5 * abs(c), hyaw=-4 * s, dz=0.0))
ANIMS['walk'] = (walk, 'neutral')
# charge: crouch then lunge
charge = [
    P(legs=legs(32, 30, 66), arms=arms(-8, 34, 75), lean=8, bend=4, hpitch=56),
    P(legs=legs(38, 34, 82), arms=arms(-26, 40, 85), lean=15, bend=6, hpitch=52, dy=-0.12),
    P(legs=dict(legR=dict(hx=42, hy=22, kn=46), legL=dict(hx=-24, hy=22, kn=12)), arms=arms(82, 14, 28), lean=30, dy=-0.02, hpitch=48),
    P(legs=dict(legR=dict(hx=38, hy=20, kn=50), legL=dict(hx=-36, hy=20, kn=4)), arms=arms(102, 8, 12), lean=36, dy=-0.1, hpitch=46),
]
ANIMS['charge'] = (charge, 'strain')
# push: arms extended, hands forward
push = []
for i, (dy, el, ln) in enumerate([(-0.12, 26, 26), (-0.02, 8, 32), (-0.06, 12, 30), (-0.1, 22, 27)]):
    push.append(P(legs=dict(legR=dict(hx=32, hy=22, kn=56), legL=dict(hx=-22 - 2 * i, hy=22, kn=18)),
                  arms=dict(armR=dict(sx=92, sy=12, el=el), armL=dict(sx=92, sy=12, el=el)),
                  lean=ln, dy=dy, hpitch=50, twist=2 * (i - 1.5), breath=0.5 * (i % 2)))
ANIMS['push'] = (push, 'strain')
# defend / brace: wide stance arms low and out
defend = []
for i, (hy, sy_, dz) in enumerate([(44, 52, 0.0), (48, 58, -0.04), (45, 54, 0.0)]):
    defend.append(P(legs=legs(22, hy, 64), arms=arms(8, sy_, 52), lean=-2, hpitch=54, dz=dz, breath=[0, 1, 0.3][i], bend=3))
ANIMS['defend'] = (defend, 'strain')
# knockback: lean back, arms flailing
kb = [
    P(legs=legs(26, 26, 20), arms=arms(70, 62, 30, 40, 80, 50), lean=-20, dy=-0.25, hpitch=70, dz=0.0),
    P(legs=dict(legR=dict(hx=34, hy=30, kn=10), legL=dict(hx=20, hy=34, kn=26)), arms=arms(48, 92, 20, 84, 56, 34), lean=-32, dy=-0.45, hpitch=76, twist=-6),
    P(legs=dict(legR=dict(hx=28, hy=28, kn=18), legL=dict(hx=38, hy=30, kn=8)), arms=arms(78, 80, 26, 40, 90, 22), lean=-26, dy=-0.38, hpitch=74, twist=5),
]
ANIMS['knockback'] = (kb, 'shocked')
# ring out / fall: tumble & shrink
fall = [
    P(legs=legs(30, 30, 14), arms=arms(50, 90, 20), lean=-36, dy=-0.2, dz=0.15, scale=1.0, hpitch=76, yaw=0),
    P(legs=legs(50, 36, 24, 20, 40), arms=arms(40, 100, 25, 90, 80, 20), lean=-84, dy=-0.1, dz=0.3, scale=0.86, hpitch=78, yaw=14),
    P(legs=legs(60, 30, 20, 30, 60), arms=arms(70, 95, 30, 30, 95, 40), lean=-160, dy=0.0, dz=0.35, scale=0.68, hpitch=78, yaw=26),
    P(legs=legs(40, 40, 30), arms=arms(80, 100, 20), lean=-240, dy=0.05, dz=0.25, scale=0.48, hpitch=78, yaw=40),
]
ANIMS['fall'] = (fall, 'shocked')

def render(name):
    sc.render.filepath = os.path.join(outdir, name + '.png')
    bpy.ops.render.render(write_still=True)

for an, (frames, face) in ANIMS.items():
    if only and only != an and only != 'faces':
        pass
    if only and only != an: continue
    C.set_face(R, face)
    for i, p in enumerate(frames):
        gnd = an not in ('fall',)
        C.apply_pose(R, p, ground=gnd)
        render('%s_%s_%02d' % (variant, an, i))
if not only or only == 'faces':
    for f in ('neutral', 'strain', 'shocked'):
        C.set_face(R, f)
        C.apply_pose(R, ANIMS['idle'][0][0])
        render('%s_face_%s' % (variant, f))
