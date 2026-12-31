"""Original chunky sword fighter for Sword Duel (bpy). Faces +Y. Reuses helpers from sumo_char.py."""
import bpy, math, bmesh, sys, os
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sumo_char as C
rad = math.radians
ell, empty, mat, tube, torus = C.ell, C.empty, C.mat, C.tube, C.torus

def metal(name, color, rough=0.25, met=0.85):
    m = C.mat(name, color, rough)
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Metallic'].default_value = met
    return m

def box(name, parent, loc, scl, m, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=2)
    o = bpy.context.active_object; o.name = name
    o.parent = parent; o.location = loc; o.scale = scl
    o.rotation_euler = [rad(r) for r in rot]
    o.data.materials.append(m)
    return o

def cone(name, parent, loc, r, depth, scl, m, rot=(0, 0, 0), verts=4):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=0, depth=depth)
    o = bpy.context.active_object; o.name = name
    o.parent = parent; o.location = loc; o.scale = scl
    o.rotation_euler = [rad(r_) for r_ in rot]
    o.data.materials.append(m)
    return o

def build(outfit, skin_hex, skin_dark):
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    sh = C._shade
    M = dict(
        skin=mat('skin', skin_hex, 0.55, 0.15), skin2=mat('skin_dark', skin_dark, 0.6),
        out=mat('outfit', outfit, 0.55), out_d=mat('outfit_d', sh(outfit, 0.68), 0.6), out_l=mat('outfit_l', sh(outfit, 1.0), 0.5),
        steel=metal('steel', '#C3CCDA', 0.28, 0.8), steel_d=metal('steel_d', '#8B96AA', 0.35, 0.75),
        gold=metal('gold', '#E9B94A', 0.3, 0.9), leather=mat('leather', '#6A4630', 0.6), leather_d=mat('leather_d', '#46301F', 0.65),
        cloth=mat('cloth', '#2F3450', 0.7), hair=mat('hair', '#3A2A22', 0.4),
        white=mat('white', '#FFFFFF', 0.4), dark=mat('dark', '#1A1020', 0.4), mouth=mat('mouth', '#5A1620', 0.5),
        tongue=mat('tongue', '#E8737F', 0.5), blush=mat('blush', '#F08A86', 0.7), sweat=mat('sweat', '#9ADCFF', 0.15),
        blade=metal('blade', '#CBD6E8', 0.3, 0.7), fuller=metal('fuller', '#8E9BB2', 0.3, 0.8),
    )
    R = {}
    R['tumble'] = empty('tumble', None, (0, 0, 1.0))
    R['body'] = empty('body', R['tumble'], (0, 0, -1.0)); body = R['body']
    ell('pelvis', body, (0, 0, 1.18), (0.56, 0.42, 0.3), M['cloth'])
    R['torso'] = empty('torso', body, (0, 0, 1.2)); t = R['torso']
    ell('waist', t, (0, 0, 0.18), (0.50, 0.38, 0.34), M['out'])
    ell('chest', t, (0, 0.0, 0.62), (0.62, 0.43, 0.48), M['out'])
    ell('plate', t, (0, 0.17, 0.66), (0.5, 0.3, 0.40), M['steel'])
    ell('plate_trim', t, (0, 0.3, 0.50), (0.34, 0.1, 0.07), M['gold'])
    ell('emblem', t, (0, 0.42, 0.68), (0.12, 0.05, 0.14), M['out'])
    torus('belt', t, (0, 0.0, 0.0), 0.5, 0.075, (1.0, 0.78, 1.0), M['leather_d'])
    ell('buckle', t, (0, 0.40, 0.0), (0.13, 0.05, 0.12), M['gold'])
    # tabard skirt (front + back) and cape
    ell('tabard_f', body, (0, 0.30, 1.04), (0.30, 0.09, 0.40), M['out_l'])
    ell('tabard_trim', body, (0, 0.33, 0.72), (0.26, 0.05, 0.05), M['gold'])
    R['cape'] = empty('cape', t, (0, -0.36, 0.95))
    ell('cape_top', R['cape'], (0, -0.02, -0.1), (0.62, 0.11, 0.30), M['out_d'])
    ell('cape_mid', R['cape'], (0, -0.04, -0.58), (0.56, 0.09, 0.42), M['out'])
    ell('cape_hem', R['cape'], (0, -0.05, -0.98), (0.48, 0.08, 0.14), M['out_d'])
    ell('cape_clasp', t, (0, -0.1, 1.0), (0.38, 0.28, 0.12), M['gold'])
    ell('collar', t, (0, 0.0, 1.02), (0.36, 0.3, 0.14), M['out_d'])
    ell('neck', t, (0, 0.04, 1.14), (0.17, 0.17, 0.14), M['skin2'])
    # head
    R['headyaw'] = empty('headyaw', t, (0, 0.04, 1.5)); R['headyaw'].rotation_euler = (0, 0, rad(180))
    R['head'] = empty('head', R['headyaw'], (0, 0, 0)); R['head'].scale = (0.86, 0.86, 0.86)
    h = R['head']; HS = C.HS
    ell('skull', h, (0, 0, 0), HS, M['skin'])
    ell('ear_l', h, (-0.6, 0, -0.02), (0.09, 0.14, 0.17), M['skin2'])
    ell('ear_r', h, (0.6, 0, -0.02), (0.09, 0.14, 0.17), M['skin2'])
    ell('cheek_l', h, (-0.34, C.sy(0.34, -0.18) - 0.1, -0.2), (0.24, 0.2, 0.2), M['skin'])
    ell('cheek_r', h, (0.34, C.sy(0.34, -0.18) - 0.1, -0.2), (0.24, 0.2, 0.2), M['skin'])
    ell('nose', h, (0, C.sy(0, -0.05) + 0.015, -0.04), (0.085, 0.07, 0.07), M['skin2'])
    ell('blush_l', h, (-0.40, C.sy(0.40, -0.12) - 0.01, -0.12), (0.1, 0.035, 0.065), M['blush'])
    ell('blush_r', h, (0.40, C.sy(0.40, -0.12) - 0.01, -0.12), (0.1, 0.035, 0.065), M['blush'])
    # helmet cap (steel) with outfit crest; hair tuft at back
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=22, radius=1)
    hc = bpy.context.active_object; hc.name = 'helmet'
    hc.scale = (HS[0] * 1.07, HS[1] * 1.07, HS[2] * 1.1); hc.location = (0, -0.03, 0.04)
    bm = bmesh.new(); bm.from_mesh(hc.data)
    sc_ = hc.scale; lc_ = hc.location; dele = []
    for v in bm.verts:
        w = Vector((v.co.x * sc_.x + lc_.x, v.co.y * sc_.y + lc_.y, v.co.z * sc_.z + lc_.z))
        if w.z * 0.94 - w.y * 0.35 < 0.2 + 0.2 * abs(w.x) ** 2:
            dele.append(v)
    bmesh.ops.delete(bm, geom=dele, context='VERTS'); bm.to_mesh(hc.data); bm.free()
    for p in hc.data.polygons: p.use_smooth = True
    hc.data.materials.append(M['steel']); hc.parent = h
    ell('helm_band', h, (0, 0.08, 0.12), (0.64, 0.6, 0.06), M['gold'])
    ell('crest_base', h, (0, -0.02, 0.58), (0.09, 0.5, 0.1), M['out'])
    ell('crest_tail', h, (0, -0.52, 0.42), (0.08, 0.2, 0.2), M['out_d'], (-25, 0, 0))
    ell('crest_tail2', h, (0, -0.72, 0.18), (0.07, 0.14, 0.24), M['out'], (-40, 0, 0))
    ell('hair_back', h, (0, -0.5, -0.12), (0.4, 0.2, 0.3), M['hair'])
    # arms
    for s, nm in ((1, 'R'), (-1, 'L')):
        shd = empty('shoulder' + nm, t, (s * 0.76, -0.02, 0.9)); R['sh' + nm] = shd
        ell('pauld' + nm, shd, (0, 0, 0.02), (0.31, 0.3, 0.26), M['steel'])
        ell('pauld_rim' + nm, shd, (0, 0, -0.1), (0.31, 0.3, 0.07), M['out'])
        ell('uarm' + nm, shd, (0, 0, -0.3), (0.2, 0.2, 0.34), M['out'])
        el = empty('elbow' + nm, shd, (0, 0, -0.52)); R['el' + nm] = el
        ell('elb' + nm, el, (0, 0, 0), (0.19, 0.19, 0.19), M['out_d'])
        ell('farm' + nm, el, (0, 0, -0.22), (0.18, 0.18, 0.28), M['steel'])
        ell('cuff' + nm, el, (0, 0, -0.42), (0.2, 0.2, 0.06), M['gold'])
        ell('hand' + nm, el, (0, 0.02, -0.55), (0.16, 0.16, 0.16), M['leather'])
    # sword in right hand
    sw = empty('sword', R['elR'], (0, 0.02, -0.55)); R['sword'] = sw
    ell('grip', sw, (0, 0, 0.0), (0.06, 0.06, 0.22), M['leather_d'])
    ell('pommel', sw, (0, 0, 0.25), (0.1, 0.1, 0.1), M['gold'])
    box('guard', sw, (0, 0, -0.25), (0.34, 0.05, 0.05), M['gold'])
    ell('guard_l', sw, (-0.32, 0, -0.25), (0.06, 0.06, 0.07), M['gold'])
    ell('guard_r', sw, (0.32, 0, -0.25), (0.06, 0.06, 0.07), M['gold'])
    box('blade', sw, (0, 0, -0.88), (0.095, 0.022, 0.6), M['blade'])
    box('fuller', sw, (0, 0.02, -0.8), (0.025, 0.012, 0.46), M['fuller'])
    cone('tip', sw, (0, 0, -1.62), 0.1, 0.34, (1.0, 0.22, 1.0), M['blade'], (180, 0, 45))
    # buckler shield on left forearm
    sd = empty('shield', R['elL'], (0, 0, -0.28)); R['shield'] = sd
    ell('shield_disc', sd, (-0.24, 0.02, 0), (0.07, 0.4, 0.4), M['steel_d'])
    ell('shield_rim', sd, (-0.28, 0.02, 0), (0.05, 0.43, 0.43), M['gold'])
    ell('shield_face', sd, (-0.30, 0.02, 0), (0.05, 0.34, 0.34), M['out'])
    ell('shield_boss', sd, (-0.35, 0.02, 0), (0.07, 0.12, 0.12), M['gold'])
    ell('handL_g', R['elL'], (0, 0.02, -0.0), (0.001, 0.001, 0.001), M['leather'])
    # legs
    for s, nm in ((1, 'R'), (-1, 'L')):
        hp = empty('hip' + nm, body, (s * 0.3, 0.0, 1.18)); R['hip' + nm] = hp
        ell('hipj' + nm, hp, (0, 0, 0), (0.26, 0.26, 0.26), M['cloth'])
        ell('thigh' + nm, hp, (0, 0, -0.34), (0.23, 0.23, 0.45), M['cloth'])
        kn = empty('knee' + nm, hp, (0, 0, -0.7)); R['kn' + nm] = kn
        ell('knj' + nm, kn, (0, 0, 0), (0.22, 0.22, 0.22), M['out_d'])
        ell('shin' + nm, kn, (0, 0, -0.33), (0.2, 0.2, 0.43), M['leather_d'])
        ell('bootcuff' + nm, kn, (0, 0.0, -0.1), (0.24, 0.24, 0.13), M['leather'])
        an = empty('ankle' + nm, kn, (0, 0, -0.66)); R['an' + nm] = an
        ft = ell('foot' + nm, an, (0, 0.1, -0.1), (0.2, 0.34, 0.17), M['leather']); R['ft' + nm] = ft
        ell('toecap' + nm, an, (0, 0.36, -0.14), (0.15, 0.1, 0.1), M['leather_d'])
    R['face'] = {k: C._face(h, M, k) for k in ('neutral', 'strain', 'shocked')}
    R['_mats'] = M
    return R

def apply_pose(R, P, ground=True):
    g = lambda k, d=0.0: P.get(k, d)
    tb = R['tumble']
    tb.location = (0, g('dy'), 1.0)
    tb.rotation_euler = (rad(-g('lean')), rad(g('roll')), rad(g('yaw')))
    s = g('scale', 1.0); tb.scale = (s, s, s)
    b = g('breath')
    R['torso'].rotation_euler = (rad(-g('bend')), 0, rad(g('twist')))
    R['torso'].scale = (1 + 0.025 * b, 1 + 0.035 * b, 1 + 0.02 * b)
    R['head'].rotation_euler = (rad(g('hpitch', 58)), rad(g('hroll')), 0)
    R['headyaw'].rotation_euler = (0, 0, rad(180 + g('hyaw')))
    R['cape'].rotation_euler = (rad(g('cape', 8)), 0, rad(g('cape_z', 0)))
    R['sword'].rotation_euler = (rad(g('swt', 65)), 0, rad(g('swz', 0)))
    R['shield'].rotation_euler = (rad(g('shr', 0)), 0, 0)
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
        lo = min(R['ftR'].matrix_world.translation.z - 0.17 * s, R['ftL'].matrix_world.translation.z - 0.17 * s)
        tb.location.z -= lo
    tb.location.z += g('air')
    bpy.context.view_layer.update()
