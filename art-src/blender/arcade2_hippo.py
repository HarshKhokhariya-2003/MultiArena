"""Hungry Hippos: head frames + body. blender -b --python arcade2_hippo.py -- <rawdir> [only]
Head faces +Y (screen-up). 100 px per model unit. Camera pitched TILT deg off vertical from behind."""
import bpy, sys, os, math
from mathutils import Vector, Euler
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arcade2_lib import *
a = args()
raw = a[0]
os.makedirs(raw, exist_ok=True)
PAL = [dict(body='F27A7A', dark='C94F4F', belly='FAC0C0'), dict(body='7AA8F0', dark='4F7FCB', belly='B5D0FA')]
TILT = 12.0
FRAMES = {  # name: (mouth open 0..1, expression)
    'open0': (0.0, 'neutral'), 'open1': (0.2, 'neutral'), 'open2': (0.4, 'neutral'), 'open3': (0.6, 'neutral'),
    'open4': (0.8, 'neutral'), 'open5': (1.0, 'neutral'), 'happy': (0.6, 'happy'), 'sad': (0.05, 'sad')}


def hinge_rot(o, pivot, ang):
    """Rotate object o about X axis through pivot by ang rad (applied to location+rotation)."""
    from mathutils import Matrix
    M = Matrix.Translation(pivot) @ Matrix.Rotation(ang, 4, 'X') @ Matrix.Translation(-Vector(pivot))
    o.matrix_world = M @ o.matrix_world


def build(pal, openv, expr):
    sk = mat('skin', (*lin(pal['body']), 1), rough=0.42, coat=0.25, coat_rough=0.3, sheen=0.4)
    noise_bump(sk, 90.0, 0.04)
    dk = mat('dark', (*lin(pal['dark']), 1), rough=0.5)
    bl = mat('belly', (*lin(pal['belly']), 1), rough=0.45, coat=0.2)
    mouth = mat('mouth', (*lin('7A1F36'), 1), rough=0.5)
    tongue = mat('tongue', (*lin('F08AA0'), 1), rough=0.35, coat=0.5)
    tooth = mat('tooth', (*lin('FAF6EA'), 1), rough=0.25, coat=0.8)
    wh = mat('eyew', (0.95, 0.95, 0.95, 1), rough=0.15, coat=1.0)
    pu = mat('pupil', (0.02, 0.02, 0.04, 1), rough=0.1, coat=1.0)
    obj = []
    # cranium + cheeks
    obj.append(sphere('cran', (0, 0, 0), 1.0, sk, (1.02, 0.92, 0.72)))
    obj.append(sphere('cheekL', (-0.55, 0.45, -0.05), 0.55, sk, (1, 1, 0.8)))
    obj.append(sphere('cheekR', (0.55, 0.45, -0.05), 0.55, sk, (1, 1, 0.8)))
    # ears
    for sx in (-1, 1):
        obj.append(sphere('ear', (sx * 0.9, -0.3, 0.2), 0.27, dk, (0.9, 0.6, 0.5)))
        obj.append(sphere('earin', (sx * 0.9, -0.3, 0.3), 0.17, bl, (0.85, 0.5, 0.4)))
    # eye bumps and eyes
    for sx in (-1, 1):
        obj.append(sphere('bump', (sx * 0.52, 0.22, 0.42), 0.34, sk, (1, 1, 0.85)))
        obj.append(sphere('eyew', (sx * 0.52, 0.28, 0.62), 0.215, wh, (1, 0.9, 0.9)))
        px = sx * 0.52 + (0.0 if expr != 'sad' else -sx * 0.0)
        obj.append(sphere('pupil', (px, 0.36, 0.76), 0.115, pu))
        obj.append(sphere('glint', (px - 0.04, 0.33, 0.86), 0.035, wh))
        # eyelids: neutral = none, happy = lower lid up (arc), sad = slanted upper lid
        if expr == 'happy':
            lid = sphere('lid', (sx * 0.52, 0.22, 0.60), 0.25, sk, (1.12, 1.05, 0.95))
            lid.location.y -= 0.0
            # cover upper half: so only lower arc remains (happy squint) -> shift lid up
            lid.location.z += 0.02
            lid.location.y += 0.16
            obj.append(lid)
        elif expr == 'sad':
            lid = sphere('lid', (sx * 0.52, 0.42, 0.7), 0.24, sk, (1.1, 0.75, 0.7))
            lid.rotation_euler = (0, 0, math.radians(sx * -28))
            obj.append(lid)
            obj.append(sphere('tear', (sx * 0.78, 0.12, 0.55), 0.07, mat('tear', (0.45, 0.75, 1.0, 1), rough=0.05, coat=1.0), (0.8, 0.8, 1.6)))
        if expr == 'happy':
            obj.append(sphere('blush', (sx * 0.8, 0.28, 0.42), 0.17, mat('blush', (*lin('FF5C8A'), 1), rough=0.6), (1, 0.8, 0.4)))
    # nostril bumps on the snout
    # upper jaw group
    up_pivot = Vector((0, -0.05, -0.05))
    upper = []
    upper.append(sphere('snout', (0, 0.85, 0.08), 0.8, sk, (1.12, 0.85, 0.55)))
    for sx in (-1, 1):
        upper.append(sphere('nostril_b', (sx * 0.42, 1.38, 0.35), 0.2, sk, (1, 1, 0.7)))
        upper.append(sphere('nostril', (sx * 0.42, 1.45, 0.46), 0.085, dk, (1.3, 0.8, 0.5)))
    for k in range(6):  # upper teeth (front edge)
        x = -0.62 + k * 0.248
        bpy.ops.mesh.primitive_cone_add(radius1=0.075, radius2=0.0, depth=0.22, location=(x, 1.5 - 0.16 * (abs(x) / 0.7) ** 2, -0.14), rotation=(math.radians(180), 0, 0), vertices=16)
        t = bpy.context.object; assign(t, tooth); smooth(t); upper.append(t)
    # lower jaw group
    lower = []
    lower.append(sphere('jaw', (0, 0.9, -0.30), 0.80, dk, (1.06, 1.05, 0.38)))
    lower.append(sphere('mouthin', (0, 0.95, -0.14), 0.66, mouth, (1.0, 1.0, 0.22)))
    lower.append(sphere('tongue', (0, 0.95, -0.06), 0.5, tongue, (0.85, 1.0, 0.2)))
    for k in range(6):
        x = -0.6 + k * 0.24
        bpy.ops.mesh.primitive_cone_add(radius1=0.07, radius2=0.0, depth=0.2, location=(x, 1.62 - 0.16 * (abs(x) / 0.7) ** 2, -0.06), vertices=16)
        t = bpy.context.object; assign(t, tooth); smooth(t); lower.append(t)
    # hinge
    ang_up = math.radians(62 * openv)
    ang_dn = math.radians(-6 * openv)
    for o in upper:
        hinge_rot(o, up_pivot, ang_up)  # rotates tip toward +Z (up)? positive X rot moves +Y toward +Z
    for o in lower:
        hinge_rot(o, Vector((0, -0.05, -0.28)), ang_dn)
    return obj + upper + lower


def render_head(name, pidx, openv, expr, ts):
    reset(320, 320, samples=ts)
    studio(0.6)
    bpy.context.scene.view_settings.exposure = -0.55
    build(PAL[pidx], openv, expr)
    tilt_cam(3.2, TILT, dist=14, target=(0, 0.0, 0.0), shift=(0, 0.172))
    render(os.path.join(raw, f'head_p{pidx + 1}_{name}.png'))


if __name__ == '__main__':
    only = a[1].split(',') if len(a) > 1 else None
    for pidx in (0, 1):
        for name, (o, e) in FRAMES.items():
            if only and name not in only:
                continue
            render_head(name, pidx, o, e, 64)
