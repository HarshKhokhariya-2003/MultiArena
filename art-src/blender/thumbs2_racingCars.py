"""racingCars thumbnail (3 passes: full, track-only, cars-alpha). blender -b --python thumbs2_racingCars.py [-- W H samples]"""
import sys, os, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from thumbs2_lib import *
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
W, H, SM = (int(argv[0]), int(argv[1]), int(argv[2])) if argv else (640, 480, 16)
sc = setup(W, H, SM)
sc.view_settings.view_transform = 'Standard'
sc.render.film_transparent = True
world('#9DB3D9', 0.55)
sun((-0.5, 0.35, -0.8), 4.5, '#FFE9C9', 0.05)
area((6, -8, 9), (0, 0, 0), 300, 8, '#CFE0FF')
random.seed(11)
track_objs = []; car_objs = []

# ---- track geometry (arc, centre O) ----
O = V((0, -16, 0)); RC = 16.0; HW = 3.9
def pt(th, r): return O + V((math.sin(th) * r, math.cos(th) * r, 0))
def strip(name, r0, r1, t0, t1, n, z, m, color_fn=None):
    verts = []; faces = []
    for i in range(n + 1):
        th = t0 + (t1 - t0) * i / n
        verts.append(tuple(pt(th, r0) + V((0, 0, z)))); verts.append(tuple(pt(th, r1) + V((0, 0, z))))
    for i in range(n):
        faces.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    o = bpy.data.objects.new(name, me); link(o); o.data.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    track_objs.append(o); return o

T0, T1 = rad(-62), rad(62)
grass = plane((0, 0, -0.02), (140, 100), grass_material('#4C9E57', '#2F7440', stripe=0.5)); track_objs.append(grass)
# asphalt with noise
am = bpy.data.materials.new('asphalt'); am.use_nodes = True
nt = am.node_tree; b = nt.nodes['Principled BSDF']
tcn = nt.nodes.new('ShaderNodeTexCoord'); nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 25; nz.inputs['Detail'].default_value = 10
nz2 = nt.nodes.new('ShaderNodeTexNoise'); nz2.inputs['Scale'].default_value = 1.2
nt.links.new(tcn.outputs['Object'], nz.inputs['Vector']); nt.links.new(tcn.outputs['Object'], nz2.inputs['Vector'])
cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = (*lin('#2B2F3A'), 1); cr.color_ramp.elements[1].color = (*lin('#4A4F5E'), 1)
mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'MULTIPLY_ADD'; mx.inputs[1].default_value = 0.35
nt.links.new(nz2.outputs['Fac'], mx.inputs[0]); nt.links.new(nz.outputs['Fac'], mx.inputs[2])
nt.links.new(mx.outputs[0], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 0.85
strip('road', RC - HW, RC + HW, T0, T1, 80, 0.0, am)
# tyre marks (darker rubber lines)
rub = mat('rubber', '#15171E', 0.7)
for r, t0, t1 in ((RC - 2.0, -0.6, 0.9), (RC - 1.7, -0.6, 0.9), (RC + 1.6, -0.9, 0.5), (RC + 1.9, -0.9, 0.5), (RC + 0.2, -0.2, 1.0)):
    strip('mark', r - 0.07, r + 0.07, t0, t1, 40, 0.004, rub)
# kerbs
red = mat('kRed', '#E24B3A', 0.6); white = mat('kWhite', '#F4EFE3', 0.6)
N = 46
for side, (ra, rb) in enumerate(((RC - HW - 0.7, RC - HW), (RC + HW, RC + HW + 0.7))):
    for i in range(N):
        t0 = T0 + (T1 - T0) * i / N; t1 = T0 + (T1 - T0) * (i + 1) / N
        strip('kerb', ra, rb, t0, t1, 2, 0.02, red if i % 2 == 0 else white)
# edge lines + dashed centre line
for r in (RC - HW + 0.25, RC + HW - 0.25):
    strip('edge', r - 0.06, r + 0.06, T0, T1, 60, 0.006, white)
for i in range(0, 34):
    t0 = T0 + (T1 - T0) * i / 34; t1 = t0 + (T1 - T0) / 34 * 0.5
    strip('dash', RC - 0.07, RC + 0.07, t0, t1, 2, 0.006, white)
# grass-side shoulder blur: dirt run-off
strip('runoffI', RC - HW - 3.0, RC - HW - 0.7, T0, T1, 40, 0.005, mat('dirtI', '#7C8F5E', 0.95))
strip('runoffO', RC + HW + 0.7, RC + HW + 3.0, T0, T1, 40, 0.005, mat('dirtO', '#7C8F5E', 0.95))

# ---- car ----
def car(body_h, accent_h, helmet_h, loc, yaw):
    root = bpy.data.objects.new('car', None); link(root); root.location = loc; root.rotation_euler = (0, 0, yaw)
    P = root
    paint = mat('paint', body_h, 0.25, coat=1.0, spec=0.6)
    acc = mat('acc', accent_h, 0.3, coat=0.6)
    carbon = mat('carbon', '#171A21', 0.35, spec=0.6)
    tyre = mat('tyre', '#16161A', 0.85)
    rim = mat('rim', '#C9D0DA', 0.25, metal=1.0)
    glass = mat('glass', '#0F1822', 0.05, coat=1.0, spec=1.0)
    helm = mat('helm', helmet_h, 0.2, coat=1.0)
    ivory = mat('ivory', '#F8F3E7', 0.4)
    objs = []
    def E(*a, **k): o = ell(*a, parent=P, **k); objs.append(o); return o
    def C(*a, **k): o = cone(*a, parent=P, **k); objs.append(o); return o
    def B(*a, **k): o = box(*a, parent=P, **k); objs.append(o); return o
    # monocoque + nose
    E((0.0, 0, 0.42), (1.75, 0.36, 0.26), paint)
    E((1.55, 0, 0.34), (1.1, 0.21, 0.14), paint)
    E((2.3, 0, 0.26), (0.5, 0.1, 0.08), paint)
    # sidepods
    for s in (-1, 1):
        E((-0.2, s * 0.52, 0.38), (0.95, 0.21, 0.18), paint)
        E((0.7, s * 0.47, 0.36), (0.3, 0.18, 0.14), carbon)     # intake mouth
    # airbox + engine cover, fin
    E((-0.9, 0, 0.62), (0.95, 0.2, 0.3), paint)
    B((-1.55, 0, 0.72), (0.9, 0.025, 0.4), acc)
    # cockpit
    E((0.42, 0, 0.6), (0.5, 0.27, 0.16), carbon)
    E((0.4, 0, 0.7), (0.15, 0.17, 0.16), helm)
    E((0.43, 0, 0.82), (0.17, 0.12, 0.09), ivory)     # visor stripe
    E((0.52, 0, 0.78), (0.1, 0.19, 0.07), glass)
    # halo
    bpy.ops.mesh.primitive_torus_add(major_radius=0.3, minor_radius=0.028, location=(0.45, 0, 0.78)); h = bpy.context.active_object
    h.scale = (1, 0.75, 0.5); h.rotation_euler = (0, 0, 0); h.parent = P; h.data.materials.append(carbon); objs.append(h)
    # stripes + number roundel
    E((0.25, 0, 0.675), (1.4, 0.07, 0.03), ivory)
    E((1.5, 0, 0.5), (0.2, 0.2, 0.02), ivory)
    E((1.5, 0, 0.515), (0.12, 0.12, 0.012), acc)
    # wings
    B((2.62, 0, 0.12), (0.5, 1.9, 0.04), carbon, bevel=0.01)
    B((2.64, 0, 0.19), (0.3, 1.5, 0.03), acc, bevel=0.01)
    for s in (-1, 1):
        B((2.62, s * 0.97, 0.2), (0.62, 0.04, 0.22), acc, bevel=0.01)
    B((-2.05, 0, 1.0), (0.5, 1.45, 0.045), acc, bevel=0.01)
    B((-2.0, 0, 0.88), (0.34, 1.35, 0.035), carbon, bevel=0.01)
    for s in (-1, 1):
        B((-2.05, s * 0.74, 0.8), (0.75, 0.04, 0.5), carbon, bevel=0.01)
        B((-1.85, s * 0.45, 0.6), (0.05, 0.05, 0.5), carbon, rot=(0, 0, 0))
    # wheels
    for (x, r, w) in ((1.45, 0.34, 0.36), (-1.4, 0.38, 0.5)):
        for s in (-1, 1):
            y = s * 0.92
            C((x, y - w / 2, r), (x, y + w / 2, r), r, r, tyre, verts=40)
            C((x, y + s * (w / 2 + 0.002), r), (x, y + s * (w / 2 + 0.03), r), r * 0.62, r * 0.6, rim, verts=32)
            C((x, y + s * (w / 2 - 0.02), r), (x, y + s * (w / 2 + 0.005), r), r * 0.93, r * 0.93, acc, verts=40)
            # suspension arms
            C((x * 0.55, s * 0.3, 0.32), (x, y - s * w / 2, r), 0.025, 0.025, carbon, verts=10)
            C((x * 0.55 + 0.25, s * 0.3, 0.4), (x, y - s * w / 2, r + 0.04), 0.022, 0.022, carbon, verts=10)
    # underbody shadow plate
    B((0.0, 0, 0.15), (3.6, 0.9, 0.06), carbon)
    for o in objs: car_objs.append(o)
    car_objs.append(root)
    return root

def on_track(th, r, yaw_off=0.0):
    p = pt(th, r); return p, -th + yaw_off   # heading +X at th=0, tangent direction rotates clockwise with th
car(  '#F16A55', '#F8F3E7', '#F3C66C', *on_track(rad(4.0), RC + 1.5, rad(2)))
car(  '#548EFF', '#F3C66C', '#F8F3E7', *on_track(rad(-5.0), RC - 1.5, rad(-2)))

camera((-0.6, -8.6, 10.8), (0.1, -0.2, 0), lens=44)
bpy.context.scene.render.film_transparent = True

def go(name):
    render(name)
# pass A: everything
render('racingCars_A')
for o in car_objs: o.hide_render = True
render('racingCars_B')                 # track only
for o in car_objs: o.hide_render = False
for o in track_objs: o.hide_render = True
render('racingCars_C')                 # cars alpha
