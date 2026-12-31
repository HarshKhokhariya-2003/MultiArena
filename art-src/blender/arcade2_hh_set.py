"""Hungry Hippos body / bowls / trays.  blender -b --python arcade2_hh_set.py -- <rawdir> <body|bowl|tray> [variant csv]"""
import bpy, sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arcade2_lib import *
import common as C
a = args()
raw, what = a[0], a[1]
var = a[2].split(',') if len(a) > 2 else None
os.makedirs(raw, exist_ok=True)
PAL = [dict(body='F27A7A', dark='C94F4F', belly='FAC0C0'), dict(body='7AA8F0', dark='4F7FCB', belly='B5D0FA')]


def shadow_plane(z=-0.25, size=40):
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, z))
    p = bpy.context.object
    p.is_shadow_catcher = True


if what == 'body':
    for pi in (0, 1):
        pal = PAL[pi]
        reset(480, 320, samples=64)
        studio(0.6)
        bpy.context.scene.view_settings.exposure = -0.55
        sk = mat('skin', (*lin(pal['body']), 1), rough=0.45, coat=0.2, coat_rough=0.3, sheen=0.4); noise_bump(sk, 70.0, 0.05)
        dk = mat('dark', (*lin(pal['dark']), 1), rough=0.5)
        bl = mat('belly', (*lin(pal['belly']), 1), rough=0.5)
        # legs/feet peeking out from underneath
        for sx in (-1, 1):
            for fy, fs in ((0.55, 0.42), (-0.75, 0.46)):
                sphere('foot', (sx * 1.72, fy, -0.2), fs * 0.85, dk, (1.0, 1.15, 0.5))
                sphere('toe', (sx * 1.98, fy + 0.0, -0.18), 0.12, bl, (0.8, 1.0, 0.5))
        sphere('torso', (0, 0, 0), 1.0, sk, (1.95, 1.18, 0.62))
        sphere('hump', (0, -0.35, 0.28), 0.8, sk, (1.45, 0.75, 0.45))
        # darker back mottling / ridge
        for (mx, my, mr) in ((-0.9, 0.2, 0.22), (0.8, -0.1, 0.26), (-0.4, -0.7, 0.2), (0.5, 0.5, 0.18), (-1.2, -0.3, 0.16), (1.25, 0.35, 0.15), (0.1, -0.2, 0.2)):
            sphere('spot', (mx, my, 0.55 * (1 - (mx / 1.95) ** 2 - (my / 1.18) ** 2) ** 0.5 * 0.99 if False else 0.0), 0.01, dk)
        # shoulders at the neck
        sphere('neckbase', (0, 0.95, 0.12), 0.8, sk, (1.0, 0.7, 0.5))
        # tail + rump
        sphere('tail', (0, -1.28, 0.05), 0.18, dk, (0.6, 1.4, 0.6))
        sphere('tailtip', (0, -1.45, 0.05), 0.08, dk)
        ortho(4.8, (0, 0, 10), (0, 0, 0), shift=(0, 0.0))
        render(os.path.join(raw, f'body_p{pi + 1}.png'))
elif what == 'bowl':
    R = 4.7
    for look in ['wood', 'candy', 'ice']:
        if var and look not in var:
            continue
        reset(1120, 1120, samples=72)
        studio(0.55)
        bpy.context.scene.view_settings.exposure = -0.5
        # profile (r, z): floor flat, slope up into rim lip
        prof = [(0.0, 0.0), (0.40, 0.0), (R - 0.55, 0.0), (R - 0.15, 0.10), (R + 0.04, 0.30), (R + 0.10, 0.55)]
        # build floor + wall by lathe-like mesh via bmesh
        import bmesh
        def lathe(name, pts, mt, seg=128):
            me = bpy.data.meshes.new(name); o = bpy.data.objects.new(name, me)
            bpy.context.scene.collection.objects.link(o)
            bm = bmesh.new()
            rings = []
            for r, z in pts:
                rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z)) for i in range(seg)])
            for k in range(len(rings) - 1):
                for i in range(seg):
                    j = (i + 1) % seg
                    bm.faces.new([rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]])
            if pts[0][0] == 0.0:
                pass
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
            bm.to_mesh(me); bm.free()
            smooth(o); assign(o, mt)
            return o
        if look == 'wood':
            fl = mat('floor', (*lin('2E7D5B'), 1), rough=0.9, sheen=0.8); noise_bump(fl, 400.0, 0.5)
            rim = C.wood_material('wood', dark='#6E4423', light='#B98245', freq=18.0, rough=0.28, axis='X', seed=2.1, distort=3.5)
            rimc = None
        elif look == 'candy':
            fl = mat('floor', (*lin('FFB3D1'), 1), rough=0.12, coat=1.0, coat_rough=0.02); noise_bump(fl, 30.0, 0.01)
            rim = mat('rim', (*lin('F7F2FA'), 1), rough=0.12, coat=1.0, coat_rough=0.02)
        else:
            fl = mat('floor', (*lin('CFEFFF'), 1), rough=0.07, coat=1.0, coat_rough=0.01); noise_bump(fl, 12.0, 0.03)
            rim = mat('rim', (*lin('3E7BE0'), 1), rough=0.1, coat=1.0, coat_rough=0.02)
        flo = lathe('floor', [(0.0, 0.0), (0.4, 0.0), (R - 0.55, 0.0), (R - 0.18, 0.12), (R + 0.0, 0.34)], fl)
        # centre dimple ring
        bpy.ops.mesh.primitive_torus_add(major_radius=0.40, minor_radius=0.03, location=(0, 0, 0.0), major_segments=96, minor_segments=12)
        assign(bpy.context.object, mat('dimple', (*lin('FFFFFF'), 0.5), rough=0.3))
        # thick rim: torus-like lip from R+0.0 to R+0.5, with outer wall dropping
        rimo = lathe('rim', [(R - 0.02, 0.30), (R + 0.10, 0.52), (R + 0.28, 0.60), (R + 0.46, 0.52), (R + 0.52, 0.30), (R + 0.52, -0.1)], rim)
        # rim accent line
        bpy.ops.mesh.primitive_torus_add(major_radius=R + 0.30, minor_radius=0.045, location=(0, 0, 0.60), major_segments=128, minor_segments=12)
        accent = bpy.context.object
        assign(accent, mat('acc', (*lin({'wood': 'A8723F', 'candy': 'FFFFFF', 'ice': '7FB0F5'}[look]), 1), rough=0.2, coat=1.0))
        smooth(accent)
        if look == 'candy':
            random.seed(4)
            cols = ['F0524D', '3A82F0', 'F5C34D', '39B87F', '9B5BE0', 'FFFFFF']
            ms = [mat('sp%d' % k, (*lin(c), 1), rough=0.2, coat=1.0) for k, c in enumerate(cols)]
            for n in range(260):
                r = math.sqrt(random.random()) * (R - 0.7)
                if r < 0.55:
                    continue
                th = random.random() * 2 * math.pi
                bpy.ops.mesh.primitive_cylinder_add(radius=0.035, depth=0.13, location=(r * math.cos(th), r * math.sin(th), 0.04), rotation=(math.pi / 2, 0, random.random() * 6.28), vertices=8)
                sp = bpy.context.object; assign(sp, random.choice(ms))
        if look == 'ice':
            # frosty scratches: thin white arcs
            random.seed(8)
            wm = mat('scr', (1, 1, 1, 1), rough=0.6)
            for n in range(26):
                ph = random.random() * 6.28; rr = 0.9 + random.random() * (R - 1.6); span = 0.2 + random.random() * 0.6
                for k in range(8):
                    t0 = ph + span * k / 8; t1 = ph + span * (k + 1) / 8
                    p0 = (rr * math.cos(t0), rr * math.sin(t0), 0.012); p1 = (rr * math.cos(t1), rr * math.sin(t1), 0.012)
                    capsule('sc', p0, p1, 0.012, 0.012, wm, seg=6)
        shadow_plane(-0.1)
        # soft light from upper left to throw the drop shadow toward lower right
        ortho(11.2, (0, 0, 12), (0, 0, 0))
        render(os.path.join(raw, f'bowl_{look}.png'))
elif what == 'tray':
    W, H = 9.6, 2.7
    for pi, hx in enumerate(['F0524D', '3A82F0']):
        reset(960, 270, samples=64)
        studio(0.5)
        bpy.context.scene.view_settings.exposure = -0.45
        rim = mat('rim', (*lin(hx), 1), rough=0.2, coat=1.0, coat_rough=0.03)
        dark = mat('inner', (0.02, 0.025, 0.04, 1), rough=0.35, coat=0.6)
        body = rounded_box('t', W, H, 0.30, 0.36, (0, 0, 0), rim, seg=6)
        inner = rounded_box('i', W - 0.30, H - 0.30, 1.0, 0.24, (0, 0, 0.30), None, seg=2)
        mod = body.modifiers.new('b', 'BOOLEAN'); mod.operation = 'DIFFERENCE'; mod.object = inner; mod.solver = 'FLOAT'
        bpy.context.view_layer.objects.active = body; body.select_set(True)
        bpy.ops.object.modifier_apply(modifier=mod.name); bpy.data.objects.remove(inner)
        flat_smooth(body)
        # recessed floor (dark glassy) with 3 rows x 15 marble dimples
        fl = rounded_box('f', W - 0.26, H - 0.26, 0.2, 0.22, (0, 0, 0.0), dark, seg=2)
        flat_smooth(fl)
        dm = mat('dimple', (0.05, 0.06, 0.09, 1), rough=0.6)
        for row in range(3):
            for col in range(15):
                x = -W / 2 + (56 + col * 62) / 100
                y = H / 2 - (50 + row * 54) / 100
                bpy.ops.mesh.primitive_cylinder_add(radius=0.19, depth=0.02, location=(x, y, 0.105), vertices=32)
                d = bpy.context.object; assign(d, mat('dm', (0.035, 0.04, 0.06, 1), rough=0.6))
                bpy.ops.mesh.primitive_torus_add(major_radius=0.19, minor_radius=0.012, location=(x, y, 0.115), major_segments=32, minor_segments=8)
                assign(bpy.context.object, mat('dmr', (0.12, 0.13, 0.18, 1), rough=0.5))
        ortho(9.6, (0, 0, 10), (0, 0, 0))
        render(os.path.join(raw, f'tray_p{pi + 1}.png'))
