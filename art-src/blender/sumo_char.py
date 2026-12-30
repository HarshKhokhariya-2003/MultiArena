"""Original sumo wrestler character, built from primitives in Blender (bpy).
Facing +Y (rendered north/up in image space). Used by sumo_render.py."""
import bpy, math, bmesh
from mathutils import Vector

rad = math.radians

def hexlin(h):
    h = h.lstrip('#')
    c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]

def mat(name, color, rough=0.55, sss=0.0, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs['Base Color'].default_value = (*hexlin(color), 1)
    b.inputs['Roughness'].default_value = rough
    try:
        if sss:
            b.inputs['Subsurface Weight'].default_value = sss
            b.inputs['Subsurface Radius'].default_value = (0.6, 0.25, 0.15)
            b.inputs['Subsurface Scale'].default_value = 0.12
        b.inputs['Specular IOR Level'].default_value = 0.35
    except Exception as e:
        print('mat warn', e)
    return m

_sph = None
def sphere_mesh():
    global _sph
    if _sph is None:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=22, radius=1)
        o = bpy.context.active_object
        _sph = o.data
        for p in _sph.polygons:
            p.use_smooth = True
        bpy.data.objects.remove(o)
    return _sph

def ell(name, parent, loc, scl, m, rot=(0, 0, 0)):
    o = bpy.data.objects.new(name, sphere_mesh().copy())
    bpy.context.scene.collection.objects.link(o)
    o.parent = parent
    o.location = loc
    o.scale = scl
    o.rotation_euler = [rad(r) for r in rot]
    o.data.materials.append(m)
    return o

def empty(name, parent, loc=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    o.parent = parent
    o.location = loc
    return o

def torus(name, parent, loc, major, minor, scl, m):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=48, minor_segments=16)
    o = bpy.context.active_object
    o.name = name
    for p in o.data.polygons:
        p.use_smooth = True
    o.parent = parent
    o.location = loc
    o.scale = scl
    o.data.materials.append(m)
    return o

def tube(name, parent, pts, r, m):
    cd = bpy.data.curves.new(name, 'CURVE')
    cd.dimensions = '3D'
    cd.bevel_depth = r
    cd.bevel_resolution = 4
    cd.use_fill_caps = True
    sp = cd.splines.new('POLY')
    sp.points.add(len(pts) - 1)
    for p, c in zip(sp.points, pts):
        p.co = (c[0], c[1], c[2], 1)
    o = bpy.data.objects.new(name, cd)
    bpy.context.scene.collection.objects.link(o)
    o.parent = parent
    cd.materials.append(m)
    return o

HS = (0.62, 0.58, 0.54)
def sy(x, z):
    t = 1 - (x / HS[0]) ** 2 - (z / HS[2]) ** 2
    return HS[1] * math.sqrt(max(t, 0.02))

def build(mawashi_hex, skin_hex, skin_dark_hex):
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    M = dict(
        skin=mat('skin', skin_hex, 0.55, 0.15),
        skin2=mat('skin_dark', skin_dark_hex, 0.6),
        maw=mat('mawashi', mawashi_hex, 0.5),
        maw_d=mat('mawashi_dark', _shade(mawashi_hex, 0.72), 0.55),
        hair=mat('hair', '#1F1D33', 0.35),
        white=mat('white', '#FFFFFF', 0.4),
        dark=mat('dark', '#1A1020', 0.4),
        mouth=mat('mouth', '#5A1620', 0.5),
        tongue=mat('tongue', '#E8737F', 0.5),
        blush=mat('blush', '#F08A86', 0.7),
        sweat=mat('sweat', '#9ADCFF', 0.15),
    )
    R = {}
    R['tumble'] = empty('tumble', None, (0, 0, 1.0))
    R['body'] = empty('body', R['tumble'], (0, 0, -1.0))
    body = R['body']
    # pelvis (mawashi seat)
    ell('pelvis', body, (0, -0.02, 0.86), (0.72, 0.58, 0.36), M['maw'])
    # torso pivot
    R['torso'] = empty('torso', body, (0, 0, 0.9))
    t = R['torso']
    ell('belly', t, (0, 0.1, 0.42), (0.86, 0.74, 0.6), M['skin'])
    ell('chest', t, (0, -0.06, 0.86), (0.94, 0.6, 0.44), M['skin'])
    ell('navel', t, (0, 0.84, 0.36), (0.07, 0.03, 0.05), M['skin2'])
    ell('pec_l', t, (-0.35, 0.34, 0.9), (0.38, 0.32, 0.26), M['skin'])
    ell('pec_r', t, (0.35, 0.34, 0.9), (0.38, 0.32, 0.26), M['skin'])
    # mawashi belt around belly base
    torus('belt', t, (0, 0.06, 0.1), 1.0, 0.17, (0.88, 0.78, 0.95), M['maw'])
    torus('belt_rope', t, (0, 0.06, 0.24), 1.0, 0.07, (0.9, 0.8, 1.0), M['maw_d'])
    # front apron + sagari fringe
    ell('apron', body, (0, 0.5, 0.78), (0.42, 0.14, 0.34), M['maw'])
    for i in range(7):
        x = -0.30 + i * 0.1
        ell('sagari%d' % i, body, (x, 0.64, 0.5), (0.035, 0.035, 0.2), M['maw_d'])
    # back knot (bow) -- the bit you see from behind
    ell('knot_c', t, (0, -0.74, 0.14), (0.14, 0.12, 0.14), M['maw_d'])
    ell('knot_l', t, (-0.26, -0.78, 0.2), (0.24, 0.1, 0.15), M['maw'], (0, 22, 0))
    ell('knot_r', t, (0.26, -0.78, 0.2), (0.24, 0.1, 0.15), M['maw'], (0, -22, 0))
    ell('tail_l', t, (-0.2, -0.82, -0.12), (0.09, 0.07, 0.24), M['maw_d'], (0, -10, 0))
    ell('tail_r', t, (0.2, -0.82, -0.12), (0.09, 0.07, 0.24), M['maw_d'], (0, 10, 0))
    # head (pivots about its own centre; face tilted up toward the camera)
    R['headyaw'] = empty('headyaw', t, (0, 0.5, 1.5)); R['headyaw'].rotation_euler = (0, 0, rad(180)); R['head'] = empty('head', R['headyaw'], (0, 0, 0)); R['head'].scale = (1.12, 1.12, 1.12)
    h = R['head']
    ell('skull', h, (0, 0, 0), HS, M['skin'])
    ell('ear_l', h, (-0.6, 0, 0.0), (0.09, 0.14, 0.17), M['skin2'])
    ell('ear_r', h, (0.6, 0, 0.0), (0.09, 0.14, 0.17), M['skin2'])
    ell('cheek_l', h, (-0.34, sy(0.34, -0.18) - 0.1, -0.2), (0.24, 0.2, 0.2), M['skin'])
    ell('cheek_r', h, (0.34, sy(0.34, -0.18) - 0.1, -0.2), (0.24, 0.2, 0.2), M['skin'])
    ell('nose', h, (0, sy(0, -0.05) + 0.015, -0.04), (0.085, 0.07, 0.07), M['skin2'])
    ell('blush_l', h, (-0.40, sy(0.40, -0.12) - 0.01, -0.12), (0.1, 0.035, 0.065), M['blush'])
    ell('blush_r', h, (0.40, sy(0.40, -0.12) - 0.01, -0.12), (0.1, 0.035, 0.065), M['blush'])
    # hair cap + topknot (chonmage)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=22, radius=1)
    hc = bpy.context.active_object
    hc.name = 'hair'
    hc.scale = (HS[0] * 1.05, HS[1] * 1.05, HS[2] * 1.05)
    hc.location = (0, -0.02, 0.02)
    bm = bmesh.new(); bm.from_mesh(hc.data)
    sc_ = hc.scale; lc_ = hc.location
    dele = []
    for v in bm.verts:
        w = Vector((v.co.x * sc_.x + lc_.x, v.co.y * sc_.y + lc_.y, v.co.z * sc_.z + lc_.z))
        if w.z * 0.94 - w.y * 0.35 < 0.04 + 0.2 * abs(w.x) ** 2:
            dele.append(v)
    bmesh.ops.delete(bm, geom=dele, context='VERTS')
    bm.to_mesh(hc.data); bm.free()
    for p in hc.data.polygons: p.use_smooth = True
    hc.data.materials.append(M['hair'])
    hc.parent = h
    ell('knot_base', h, (0, -0.05, 0.5), (0.17, 0.17, 0.1), M['hair'])
    ell('knot_loop', h, (0, 0.16, 0.62), (0.13, 0.34, 0.1), M['hair'], (-10, 0, 0))
    ell('knot_tie', h, (0, -0.0, 0.58), (0.14, 0.06, 0.12), M['maw'])
    # arms
    for s, nm in ((1, 'R'), (-1, 'L')):
        sh = empty('shoulder' + nm, t, (s * 0.92, -0.02, 1.0))
        R['sh' + nm] = sh
        ell('delt' + nm, sh, (0, 0, 0), (0.3, 0.3, 0.3), M['skin'])
        ell('uarm' + nm, sh, (0, 0, -0.26), (0.26, 0.26, 0.42), M['skin'])
        el = empty('elbow' + nm, sh, (0, 0, -0.5)); R['el' + nm] = el
        ell('elb' + nm, el, (0, 0, 0), (0.22, 0.22, 0.22), M['skin'])
        ell('farm' + nm, el, (0, 0, -0.25), (0.22, 0.22, 0.4), M['skin'])
        ell('hand' + nm, el, (0, 0.02, -0.55), (0.2, 0.2, 0.2), M['skin2'])
    # legs
    for s, nm in ((1, 'R'), (-1, 'L')):
        hp = empty('hip' + nm, body, (s * 0.5, 0.0, 0.82)); R['hip' + nm] = hp
        ell('hipj' + nm, hp, (0, 0, 0), (0.34, 0.34, 0.34), M['skin'])
        ell('thigh' + nm, hp, (0, 0, -0.2), (0.32, 0.32, 0.36), M['skin'])
        kn = empty('knee' + nm, hp, (0, 0, -0.42)); R['kn' + nm] = kn
        ell('knj' + nm, kn, (0, 0, 0), (0.26, 0.26, 0.26), M['skin'])
        ell('shin' + nm, kn, (0, 0, -0.2), (0.25, 0.25, 0.3), M['skin'])
        an = empty('ankle' + nm, kn, (0, 0, -0.4)); R['an' + nm] = an
        ft = ell('foot' + nm, an, (0, 0.1, -0.06), (0.22, 0.34, 0.13), M['skin2']); R['ft' + nm] = ft
        for k in range(4):
            ell('toe%s%d' % (nm, k), an, (-0.12 + k * 0.08, 0.38, -0.08), (0.055, 0.07, 0.06), M['skin2'])
    # face expressions
    R['face'] = {}
    R['face']['neutral'] = _face(h, M, 'neutral')
    R['face']['strain'] = _face(h, M, 'strain')
    R['face']['shocked'] = _face(h, M, 'shocked')
    R['_mats'] = M
    return R

def _shade(hexc, f):
    h = hexc.lstrip('#')
    c = [int(int(h[i:i+2], 16) * f) for i in (0, 2, 4)]
    return '#%02X%02X%02X' % tuple(c)

def _face(h, M, kind):
    objs = []
    ex = 0.23
    ez = 0.1
    def add(o):
        objs.append(o); return o
    for s in (-1, 1):
        x = s * ex
        if kind == 'neutral':
            ws, ps, pz = (0.115, 0.06, 0.14), (0.07, 0.045, 0.09), 0.0
        elif kind == 'strain':
            ws, ps, pz = (0.12, 0.06, 0.055), (0.07, 0.045, 0.04), -0.005
        else:
            ws, ps, pz = (0.13, 0.06, 0.185), (0.05, 0.045, 0.06), 0.0
        y = sy(x, ez)
        add(ell('eyew', h, (x, y - 0.02, ez), ws, M['white']))
        add(ell('eyep', h, (x + s * 0.0, y + 0.015, ez + pz), ps, M['dark']))
        add(ell('eyeh', h, (x - 0.02, y + 0.05, ez + pz + 0.02), (0.02, 0.012, 0.02), M['white']))
        # brows
        bz = ez + (0.17 if kind == 'neutral' else 0.12 if kind == 'strain' else 0.30)
        ang = {'neutral': -4, 'strain': 24, 'shocked': -12}[kind]
        yb = sy(x, bz)
        b = ell('brow', h, (x * 1.05, yb - 0.01, bz), (0.15, 0.04, 0.035), M['hair'], (0, s * ang, 0))
        add(b)
    if kind == 'neutral':
        pts = []
        for i in range(9):
            a = -1 + i / 4.0
            x = a * 0.15
            z = -0.25 - 0.045 * (1 - a * a) * -1  # smile: ends up
            z = -0.27 + 0.05 * (a * a) 
            pts.append((x, sy(x, z) - 0.0, z))
        add(tube('mouth', h, pts, 0.022, M['dark']))
    elif kind == 'strain':
        add(ell('mouth', h, (0, sy(0, -0.26) - 0.02, -0.26), (0.2, 0.05, 0.085), M['mouth']))
        add(ell('teeth', h, (0, sy(0, -0.23) + 0.012, -0.225), (0.17, 0.035, 0.032), M['white']))
        add(ell('teethb', h, (0, sy(0, -0.29) + 0.012, -0.30), (0.15, 0.03, 0.025), M['white']))
        add(ell('sweat', h, (0.58, 0.18, 0.28), (0.07, 0.07, 0.11), M['sweat'], (0, 0, 0)))
    else:
        add(ell('mouth', h, (0, sy(0, -0.26) - 0.02, -0.27), (0.11, 0.05, 0.14), M['mouth']))
        add(ell('tongue', h, (0, sy(0, -0.3) - 0.0, -0.32), (0.07, 0.03, 0.05), M['tongue']))
        add(ell('sweat', h, (0.58, 0.18, 0.3), (0.07, 0.07, 0.11), M['sweat']))
        add(ell('sweat2', h, (-0.6, 0.1, 0.12), (0.05, 0.05, 0.08), M['sweat']))
    return objs

def set_face(R, kind):
    for k, objs in R['face'].items():
        for o in objs:
            o.hide_render = (k != kind)
            o.hide_viewport = (k != kind)

def apply_pose(R, P, ground=True):
    g = lambda k, d=0.0: P.get(k, d)
    tb = R['tumble']
    tb.location = (0, g('dy'), 1.0 + g('dz'))
    tb.rotation_euler = (rad(-g('lean')), rad(g('roll')), rad(g('yaw')))
    s = g('scale', 1.0)
    tb.scale = (s, s, s)
    b = g('breath')
    R['torso'].rotation_euler = (rad(-g('bend')), 0, rad(g('twist')))
    R['torso'].scale = (1 + 0.025 * b, 1 + 0.035 * b, 1 + 0.02 * b)
    R['head'].rotation_euler = (rad(g('hpitch', 58)), rad(g('hroll')), 0)
    R['headyaw'].rotation_euler = (0, 0, rad(180 + g('hyaw')))
    for s_, nm in ((1, 'R'), (-1, 'L')):
        A = P.get('arm' + nm, P.get('arm', {}))
        R['sh' + nm].rotation_euler = (rad(A.get('sx', 20)), rad(-s_ * A.get('sy', 20)), rad(s_ * A.get('sz', 0)))
        R['el' + nm].rotation_euler = (rad(A.get('el', 40)), 0, 0)
        L = P.get('leg' + nm, P.get('leg', {}))
        hx, hy, kn = L.get('hx', 10), L.get('hy', 20), L.get('kn', 30)
        R['hip' + nm].rotation_euler = (rad(hx), rad(-s_ * hy), 0)
        R['kn' + nm].rotation_euler = (rad(-kn), rad(s_ * hy * 0.55), 0)
        R['an' + nm].rotation_euler = (rad(kn - hx), rad(-s_ * hy * 0.45), 0)
    bpy.context.view_layer.update()
    if ground:
        lo = min(R['ftR'].matrix_world.translation.z - 0.12 * s, R['ftL'].matrix_world.translation.z - 0.12 * s)
        tb.location.z -= lo
        bpy.context.view_layer.update()
