"""penaltyShootout thumbnail: blender -b --python thumbs2_penaltyShootout.py [-- W H samples]"""
import sys, os, random
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from thumbs2_lib import *
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
W, H, SM = (int(argv[0]), int(argv[1]), int(argv[2])) if argv else (640, 480, 16)
sc = setup(W, H, SM)
sc.view_settings.view_transform = 'Standard'
sc.render.film_transparent = False
world('#0B1226', 0.25)
random.seed(8)

# ---- ball texture (truncated icosahedron pattern) ----
def ball_tex(path, n=1024):
    phi = (1 + 5 ** 0.5) / 2
    ico = [(0, 1, phi), (0, -1, phi), (0, 1, -phi), (0, -1, -phi), (1, phi, 0), (-1, phi, 0), (1, -phi, 0), (-1, -phi, 0), (phi, 0, 1), (-phi, 0, 1), (phi, 0, -1), (-phi, 0, -1)]
    ico = np.array(ico, float); ico /= np.linalg.norm(ico, axis=1)[:, None]
    faces = []
    for i in range(12):
        for j in range(i + 1, 12):
            for k in range(j + 1, 12):
                if np.dot(ico[i], ico[j]) > 0.4 and np.dot(ico[j], ico[k]) > 0.4 and np.dot(ico[i], ico[k]) > 0.4:
                    faces.append(ico[i] + ico[j] + ico[k])
    fc = np.array(faces); fc /= np.linalg.norm(fc, axis=1)[:, None]
    u = (np.arange(2 * n) + 0.5) / (2 * n) * 2 * np.pi
    v = (np.arange(n) + 0.5) / n * np.pi
    U, Vv = np.meshgrid(u, v)
    d = np.stack([np.sin(Vv) * np.cos(U), np.sin(Vv) * np.sin(U), np.cos(Vv)], -1)
    dp = np.arccos(np.clip(d @ ico.T, -1, 1)).min(-1)
    dh = np.sort(np.arccos(np.clip(d @ fc.T, -1, 1)), -1)
    pent = dp < 0.335
    seam = ((dh[..., 1] - dh[..., 0]) < 0.022) & (dp > 0.31)
    img = np.ones((n, 2 * n, 3), float) * np.array([0.97, 0.96, 0.93])
    img[pent] = (0.07, 0.07, 0.09)
    img[seam & ~pent] = (0.62, 0.62, 0.64)
    im = bpy.data.images.new('balltex', 2 * n, n, alpha=False)
    rgba = np.concatenate([img, np.ones((n, 2 * n, 1))], -1)[::-1]
    im.pixels.foreach_set(rgba.astype(np.float32).ravel()); im.filepath_raw = path; im.file_format = 'PNG'; im.save()
tex = os.path.join(OUT, 'ball_tex.png'); ball_tex(tex)

# ---- lighting: floodlight towers ----
for x in (-9, 9):
    area((x, 6, 12), (0, -5, 0), 3000, 4, '#FFF3DD')
area((0, -14, 6), (0, 0, 1), 350, 8, '#BFD3FF')

# pitch
pitch = plane((0, 0, 0), (120, 90), grass_material('#2F9A55', '#1B703F', stripe=0.55))
white = mat('line', '#F6F2E8', 0.8)
def L(x0, y0, x1, y1, w=0.12):
    box(((x0 + x1) / 2, (y0 + y1) / 2, 0.012), (abs(x1 - x0) + w, abs(y1 - y0) + w, 0.01), white)
L(-30, 0, 30, 0); L(-9.16, 0, -9.16, -5.5); L(9.16, 0, 9.16, -5.5); L(-9.16, -5.5, 9.16, -5.5)
ell((0.25, -8.2, 0.012), (0.075, 0.075, 0.01), white)

# goal
post = mat('post', '#F6F4EE', 0.3, metal=0.0, coat=0.5)
GW, GH, DB = 3.66, 2.44, 2.2
for s in (-1, 1):
    cyl((s * GW, 0, 0), (s * GW, 0, GH), 0.065, post)
    cyl((s * GW, 0, GH), (s * GW, DB, GH * 0.8), 0.04, post)
    cyl((s * GW, DB, GH * 0.8), (s * GW, DB + 0.4, 0), 0.04, post)
cyl((-GW, 0, GH), (GW, 0, GH), 0.065, post)
cyl((-GW, DB, GH * 0.8), (GW, DB, GH * 0.8), 0.04, post)
def net_panel(c00, c10, c01, c11, nx, ny):
    verts = []; faces = []
    for j in range(ny + 1):
        for i in range(nx + 1):
            a = V(c00).lerp(V(c10), i / nx); b = V(c01).lerp(V(c11), i / nx)
            verts.append(tuple(a.lerp(b, j / ny)))
    for j in range(ny):
        for i in range(nx):
            k = j * (nx + 1) + i
            faces.append((k, k + 1, k + nx + 2, k + nx + 1))
    me = bpy.data.meshes.new('net'); me.from_pydata(verts, [], faces); me.update()
    o = bpy.data.objects.new('net', me); link(o)
    md = o.modifiers.new('w', 'WIREFRAME'); md.thickness = 0.014; md.use_replace = True
    o.data.materials.append(netm)
    return o
netm = mat('net', '#F2F4F7', 0.7)
net_panel((-GW, DB + 0.4, 0), (GW, DB + 0.4, 0), (-GW, DB, GH * 0.8), (GW, DB, GH * 0.8), 40, 14)       # back
net_panel((-GW, 0, GH), (GW, 0, GH), (-GW, DB, GH * 0.8), (GW, DB, GH * 0.8), 40, 12)                   # roof
for s in (-1, 1):
    net_panel((s * GW, 0, 0), (s * GW, DB + 0.4, 0), (s * GW, 0, GH), (s * GW, DB, GH * 0.8), 14, 14)     # sides

# ad boards + stand with crowd
brd = [mat('b1', '#F16A55', 0.5), mat('b2', '#548EFF', 0.5), mat('b3', '#F3C66C', 0.5), mat('b4', '#F8F3E7', 0.5), mat('b5', '#36B98A', 0.5)]
for i, x in enumerate(np.arange(-22, 22, 2.6)):
    box((x, 6.0, 0.45), (2.5, 0.12, 0.9), brd[i % 5], bevel=0.02)
conc = mat('conc', '#2A2F42', 0.9)
for r in range(9):
    box((0, 8 + r * 1.0, 0.45 + r * 0.55), (70, 1.0, 0.9 + r * 0.0), conc)
shirt_c = ['#8E4038', '#324E8A', '#85703E', '#8D897F', '#2A6F57', '#1D2440', '#4A3B64', '#1D2440', '#1D2440']
skin_c = ['#A9805F', '#7E5A3E', '#553822', '#B39070']
shirts = [mat('s%d' % i, c, 0.8) for i, c in enumerate(shirt_c)]
skins = [mat('k%d' % i, c, 0.7) for i, c in enumerate(skin_c)]
for r in range(9):
    for x in np.arange(-26, 26, 0.62):
        if random.random() < 0.08: continue
        xx = x + random.uniform(-0.12, 0.12) + (0.3 if r % 2 else 0)
        z0 = 0.9 + r * 0.55
        y = 8 + r * 1.0 + random.uniform(-0.1, 0.1)
        ell((xx, y, z0 + 0.3), (0.2, 0.15, 0.32), random.choice(shirts))
        ell((xx, y, z0 + 0.72), (0.12, 0.12, 0.13), random.choice(skins))
        if random.random() < 0.06:    # raised arm / flag
            cone((xx + 0.2, y, z0 + 0.5), (xx + 0.3, y, z0 + 1.2), 0.05, 0.04, random.choice(shirts))
# floodlight panels (visible glow)
fl = mat('fl', '#FFFFFF', 0.4, emit='#FFF5DC', emit_strength=60)
for x in (-9, 9):
    cyl((x, 18, 0), (x, 18, 9.2), 0.2, mat('pole', '#222736', 0.6))
    box((x, 17.6, 10.2), (3.4, 0.3, 1.6), mat('frame', '#1E2230', 0.6))
    for i in range(4):
        for j in range(2):
            box((x - 1.2 + i * 0.8, 17.4, 9.8 + j * 0.8), (0.6, 0.1, 0.6), fl)
# stand back wall / roof band
box((0, 20, 7), (70, 1, 14), mat('back', '#12182A', 0.9))

# ---- ball ----
bm = bpy.data.materials.new('ball'); bm.use_nodes = True
nt = bm.node_tree; b = nt.nodes['Principled BSDF']
ti = nt.nodes.new('ShaderNodeTexImage'); ti.image = bpy.data.images.load(tex); ti.image.colorspace_settings.name = 'sRGB'; ti.interpolation = 'Cubic'
nt.links.new(ti.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 0.28
b.inputs['Coat Weight'].default_value = 0.6; b.inputs['Coat Roughness'].default_value = 0.1
bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=0.115, location=(0.25, -8.2, 0.118))
ball = bpy.context.active_object; bpy.ops.object.shade_smooth(); ball.data.materials.append(bm)
ball.rotation_euler = (rad(70), rad(10), rad(35))

# ---- goalkeeper diving to screen-left ----
_before = set(bpy.data.objects)
skin = mat('kskin', '#E2AA82', 0.55, sss=0.2)
jersey = mat('jersey', '#F3C66C', 0.55); jersey2 = mat('jersey2', '#E0A93E', 0.6)
short = mat('short', '#1C2748', 0.65); sock = mat('sock', '#F3C66C', 0.6); boot = mat('kboot', '#15161C', 0.4, coat=0.5)
glove = mat('glove', '#F8F3E7', 0.5); gcuff = mat('gcuff', '#F16A55', 0.5); hairm = mat('khair', '#2B1A10', 0.4)
P = V((-0.75, 0.15, 1.15))
t = V((-0.93, -0.05, 0.36)).normalized()
chest = P + t * 0.62
cone(P, chest, 0.24, 0.3, jersey); ell(P, (0.24,) * 3, jersey); ell(chest, (0.3, 0.34, 0.3), jersey)
cone(P + t * 0.12, P + t * 0.2, 0.3, 0.3, jersey2)
neck = chest + t * 0.16
cone(chest, neck + t * 0.05, 0.1, 0.09, skin)
head(neck + t * 0.2 + V((0, -0.02, 0.06)), 0.24, skin, hairm, yaw=172, pitch=0, roll=60, expr='yell', hair='short')
side = V((0, 1, 0)).cross(t).normalized() if False else V((0, 1, 0))
shn = chest + V((0, -0.26, 0.06)); shf = chest + V((0, 0.26, 0.06))
ell(shn, (0.15,) * 3, jersey); ell(shf, (0.15,) * 3, jersey)
for sh, tgt in ((shn, chest + V((-0.62, -0.22, 0.5))), (shf, chest + V((-0.52, 0.2, 0.55)))):
    el = ik(sh, tgt, 0.4, 0.38, V((0, 0, -1) if sh is shn else (0, 0.3, -0.8)))
    cone(sh, el, 0.105, 0.09, jersey); ell(el, (0.095,) * 3, jersey); cone(el, tgt, 0.08, 0.075, skin)
    d = (tgt - el).normalized()
    ell(tgt + d * 0.08, (0.145, 0.12, 0.15), glove); cone(tgt - d * 0.04, tgt + d * 0.02, 0.09, 0.09, gcuff)
    ell(tgt + d * 0.14, (0.1, 0.08, 0.1), glove)
# legs trailing
for k, (ft, hint) in enumerate(((P + V((0.95, -0.12, -0.55)), V((0.1, 0, 1))), (P + V((0.75, 0.22, 0.3)), V((0, 0, -1))))):
    hp = P + V((0.08, -0.12 if k == 0 else 0.14, -0.04))
    kn = ik(hp, ft, 0.5, 0.48, hint)
    cone(hp, kn, 0.15, 0.115, short); ell(hp, (0.15,) * 3, short)
    cone(kn, ft, 0.095, 0.075, sock); ell(kn, (0.115,) * 3, short if k else sock)
    dd = (ft - kn).normalized()
    ell(ft + dd * 0.08, (0.2, 0.11, 0.1), boot, rot=(0, 20, 0))

_new = [o for o in bpy.data.objects if o not in _before]
_kp = bpy.data.objects.new('keeper_root', None); link(_kp); _kp.location = V((-0.75, 0.15, 1.15)) * (1 - 1.3) + V((0.15, 0, -0.15)); _kp.scale = (1.3, 1.3, 1.3)
bpy.context.view_layer.update()
for o in _new:
    if o.parent is None:
        o.parent = _kp
area((1.5, -6.5, 3.2), (-0.8, 0.2, 1.3), 240, 2.2, '#FFF4E0')
camera((0.3, -9.9, 0.36), (0, 0, 0.95), lens=32, fstop=1.8, focus=9.8)
bpy.context.scene.camera.data.shift_y = -0.06
render('penaltyShootout')
