"""Tug of War team characters. blender -b --python arcade2_tug_char.py -- <rawdir> [team red|blue|all] [anim csv]
Viewed from behind/above (tilt 35 deg), facing +Y (screen-up) towards the rope; the rope line runs through x=0 along +Y at hand height.
Canvas 320x320, 76.2 px per unit (320 px = 4.2 units), pivot (ground point between the feet) written to pivot.json."""
import bpy, sys, os, math, json
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arcade2_lib import *
a = args()
raw = a[0]
teams = ['red', 'blue'] if len(a) < 2 or a[1] == 'all' else [a[1]]
only = a[2].split(',') if len(a) > 2 else None
os.makedirs(raw, exist_ok=True)
TEAM = {'red': dict(jersey='F0524D', trim='FFFFFF', skin='E8B48A', hair='3A2A20', cap=None, pants='24324F'),
        'blue': dict(jersey='3A82F0', trim='FFFFFF', skin='A8744F', hair='1E1814', cap='1F4FB8', pants='F2F2F2')}
V = Vector


def ik2(p0, target, l1, l2, pole):
    """Two-bone IK: returns joint position given root p0, target, lengths and a pole direction hint."""
    p0, target = V(p0), V(target)
    d = target - p0
    dist = min(d.length, l1 + l2 - 1e-4)
    dn = d.normalized()
    a_ = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist)
    h = math.sqrt(max(l1 * l1 - a_ * a_, 0.0))
    pv = V(pole) - dn * V(pole).dot(dn)
    pv = pv.normalized() if pv.length > 1e-6 else V((0, 0, 1))
    return p0 + dn * a_ + pv * h


def build(team, pose):
    P = TEAM[team]
    sk = mat('skin', (*lin(P['skin']), 1), rough=0.5, coat=0.15)
    jr = mat('jersey', (*lin(P['jersey']), 1), rough=0.55, sheen=0.5)
    tr = mat('trim', (*lin(P['trim']), 1), rough=0.5)
    ha = mat('hair', (*lin(P['hair']), 1), rough=0.45, coat=0.3)
    pn = mat('pants', (*lin(P['pants']), 1), rough=0.55)
    shoe = mat('shoe', (*lin('F4F1EA'), 1), rough=0.4, coat=0.4)
    sole = mat('sole', (*lin('2A2A32'), 1), rough=0.6)
    glove = mat('glove', (*lin('F5C34D'), 1), rough=0.5)
    # pose params
    lean = math.radians(pose.get('lean', 10))          # backward lean about X at the hips (positive = lean back, toward -Y)
    hipz = pose.get('hip_z', 1.25)
    hip_y = pose.get('hip_y', -0.15)
    spread = pose.get('spread', 0.55)
    stride = pose.get('stride', 0.0)                   # front foot forward (+Y) / back foot back
    hand_y = pose.get('hand_y', 0.9)
    hand_z = pose.get('hand_z', 1.25)
    arms_up = pose.get('arms_up', 0.0)
    roll = math.radians(pose.get('roll', 0))           # torso twist about Z
    tilt_head = math.radians(pose.get('head_tilt', 0))
    shake = pose.get('shake', 0.0)
    fall = pose.get('fall', 0.0)                       # 0..1 pitch forward onto the ground
    hip = V((0, hip_y, hipz))
    up = V((0, -math.sin(lean), math.cos(lean)))       # torso axis
    right = V((math.cos(roll), math.sin(roll), 0))
    if fall > 0:
        fa = math.radians(95 * fall)
        up = V((0, math.sin(fa), math.cos(fa)))
        hip = V((0, hip_y + 1.2 * fall, hipz * (1 - fall) + 0.38 * fall))
    chest = hip + up * 0.85
    neck = hip + up * 1.22
    head_c = neck + up * 0.46 + V((0, 0.0, 0)) 
    # ---- legs
    for sx in (-1, 1):
        hp = hip + right * (sx * 0.24)
        fy = (stride if sx > 0 else -stride) + (0.0)
        foot = V((sx * spread, hip_y + 0.35 + fy - 0.1 * lean * 2, 0.12))
        if fall > 0:
            foot = V((sx * 0.28, hip_y - 0.5 - 0.7 * fall, 0.12 + 0.05))
            hp = hip + right * (sx * 0.24) - up * 0.0
        knee = ik2(hp, foot, 0.62, 0.62, (0, 1, 0.1))
        capsule('thigh', hp, knee, 0.20, 0.17, pn)
        capsule('shin', knee, foot + V((0, 0, 0.12)), 0.15, 0.12, sk)
        capsule('sock', knee * 0.35 + (foot + V((0, 0, 0.12))) * 0.65, foot + V((0, 0, 0.12)), 0.145, 0.125, tr)
        sphere('shoe', foot + V((0, 0.12, 0.0)), 0.17, shoe, (1.0, 1.5, 0.75))
        sphere('sole', foot + V((0, 0.10, -0.06)), 0.17, sole, (1.02, 1.55, 0.35))
    # ---- torso (jersey) as stacked spheres/capsule
    capsule('torso', hip + up * 0.05, chest + up * 0.1, 0.40, 0.46, jr)
    capsule('shorts', hip - up * 0.12, hip + up * 0.22, 0.40, 0.41, pn)
    # back stripe + collar from behind
    for i, off in enumerate((-0.12, 0.12)):
        capsule('stripe', hip + up * 0.18 + right * off + V((0, -0.37, 0)), chest + up * 0.15 + right * off + V((0, -0.42, 0)), 0.045, 0.045, tr)
    # ---- arms: hands to rope or raised
    for sx in (-1, 1):
        sh = chest + up * 0.10 + right * (sx * 0.50)
        if arms_up > 0:
            hand = sh + V((sx * (0.25 + 0.2 * arms_up), 0.1, 0.9 * arms_up)) + V((0, 0, 0.0)) 
            hand = hand * arms_up + (V((sx * 0.14, hand_y, hand_z)) + V((0, 0, 0))) * (1 - arms_up)
        else:
            hand = V((sx * 0.14 + shake * 0.03 * sx, hand_y, hand_z))
        if fall > 0:
            hand = V((sx * 0.35, hip_y + 1.9 * fall + 0.8, 0.14))
        el = ik2(sh, hand, 0.60, 0.58, (sx * 0.9, -0.4, -0.5))
        capsule('upper', sh, el, 0.15, 0.13, jr)
        capsule('fore', el, hand, 0.125, 0.11, sk)
        sphere('glove', hand, 0.15, glove, (1, 1, 1))
        sphere('shoulder', sh, 0.19, jr)
    # ---- head
    hc = head_c
    sphere('head', hc, 0.50, sk, (1.0, 1.0, 1.0))
    # hair / cap seen from behind: a cap-shaped cover on the back and top
    hair_c = hc + V((0, -0.06, 0.12))
    if P['cap']:
        capm = mat('cap', (*lin(P['cap']), 1), rough=0.5, coat=0.3)
        sphere('cap', hc + V((0, -0.03, 0.10)), 0.545, capm, (1, 1, 0.9))
        sphere('brim', hc + V((0, 0.40, 0.12)), 0.30, capm, (1.0, 1.0, 0.25))
        sphere('capbtn', hc + V((0, 0, 0.58)), 0.07, tr)
    else:
        sphere('hair', hair_c, 0.54, ha, (1.0, 1.0, 0.88))
        band = mat('band', (*lin(P['jersey']), 1), rough=0.45)
        bpy.ops.mesh.primitive_torus_add(major_radius=0.51, minor_radius=0.07, location=hc + V((0, 0, 0.1)), major_segments=48, minor_segments=12)
        assign(bpy.context.object, band); smooth(bpy.context.object)
    for sx in (-1, 1):
        sphere('ear', hc + V((sx * 0.50, 0.0, -0.02)), 0.11, sk, (0.5, 0.8, 1))
    # neck
    capsule('neckc', chest + up * 0.3, hc - V((0, 0, 0.2)), 0.17, 0.16, sk)
    # face visible when looking up/forward (win pose or fall): front of head; add tiny face dots on +Y side
    for sx in (-1, 1):
        sphere('eye', hc + V((sx * 0.17, 0.44, 0.06)), 0.055, mat('eye', (0.02, 0.02, 0.03, 1), rough=0.2, coat=1.0))
    return


POSES = {
    'rest': [dict(lean=8, hand_y=0.85, hand_z=1.15, spread=0.5), dict(lean=10, hand_y=0.88, hand_z=1.12, spread=0.5, hip_z=1.22)],
    'pull': [dict(lean=22, hand_y=0.95, hand_z=1.2, spread=0.58, stride=0.15, hip_z=1.18),
             dict(lean=30, hand_y=0.75, hand_z=1.1, spread=0.60, stride=0.08, hip_z=1.12),
             dict(lean=34, hand_y=0.62, hand_z=1.05, spread=0.60, stride=-0.05, hip_z=1.08),
             dict(lean=26, hand_y=0.86, hand_z=1.15, spread=0.58, stride=0.10, hip_z=1.15)],
    'strain': [dict(lean=44, hand_y=0.6, hand_z=1.0, spread=0.7, stride=0.1, hip_z=0.98, shake=1.0, head_tilt=10),
               dict(lean=46, hand_y=0.58, hand_z=0.98, spread=0.72, stride=0.1, hip_z=0.95, shake=-1.0, head_tilt=-10)],
    'win': [dict(lean=-4, arms_up=1.0, spread=0.42, hip_z=1.28), dict(lean=-8, arms_up=1.0, spread=0.46, hip_z=1.40, roll=8),
            dict(lean=-4, arms_up=1.0, spread=0.42, hip_z=1.52, roll=-8), dict(lean=-8, arms_up=1.0, spread=0.46, hip_z=1.36, roll=0)],
    'fall': [dict(lean=-10, hand_y=1.1, hand_z=1.3, spread=0.5, stride=0.2, hip_z=1.2),
             dict(lean=-30, fall=0.25, hand_y=1.1, hip_z=1.1),
             dict(lean=-60, fall=0.6),
             dict(lean=-90, fall=1.0)],
}

for team in teams:
    meta = {}
    for anim, plist in POSES.items():
        if only and anim not in only:
            continue
        for fi, pose in enumerate(plist):
            reset(320, 320, samples=48)
            studio(0.6)
            bpy.data.objects.remove(bpy.data.objects['key']); sun('key2', (-1.2, -2.0, 9), 3.4, 22, (1.0, 0.96, 0.9))
            bpy.context.scene.view_settings.exposure = -0.5
            bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0))
            bpy.context.object.is_shadow_catcher = True
            build(team, pose)
            cam = tilt_cam(4.2, 58.0, dist=14, target=(0, 0.45, 1.55), shift=(0, 0.0))
            sc = bpy.context.scene
            pv = world_to_camera_view(sc, cam, V((0, 0, 0)))
            meta['pivot'] = [round(pv.x * 320, 1), round((1 - pv.y) * 320, 1)]
            render(os.path.join(raw, f'{team}_{anim}_{fi}.png'))
    if not only:
        json.dump(meta, open(os.path.join(raw, f'pivot_{team}.json'), 'w'))
