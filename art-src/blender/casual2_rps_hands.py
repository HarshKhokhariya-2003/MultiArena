"""Rock Paper Scissors 2: Blender hand renders (right hand, back of hand, fingers up = game's player-1 orientation).
Run: Blender -b --python casual2_rps_hands.py -- <scratch_dir> [style ...]   (env POSES=rock,paper  PLAYERS=1,2  Q=1 for quick)
Canvas 320x360, 200 px per game unit (1 BU = 1 unit), game origin (the _hand() centre) = pixel (160, 160).
Game coords (x right, y down) -> Blender (x, -y). Output <scratch>/rps/<style>_<pose>_p<1|2>.png"""
import bpy, math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as C
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
SCR = args[0]
STYLES = args[1:] or ['classic', 'gloves', 'robot', 'cartoon', 'gauntlet', 'cyber']
CW, CH = 320, 360
QUICK = bool(os.environ.get('Q'))

# RpsData.HANDS colours
PAL = {
    'classic': dict(fill='F2C79B', cuff='397FE8'), 'gloves': dict(fill='E8433F', cuff='F6F1E7'),
    'robot': dict(fill='AEB8C8', cuff='39B7C9'), 'cartoon': dict(fill='FFD84A', cuff='F0524D'),
    'gauntlet': dict(fill='C9A24B', cuff='7A4B2A'), 'cyber': dict(fill='2D3558', cuff='7959CF'),
}
RAD = 0.078
FX = [-0.235, -0.08, 0.08, 0.235]
FL = [0.50, 0.58, 0.54, 0.42]  # index, middle, ring, pinky, length from knuckle centre to tip


def finger(i, yaw, curls, lmul=1.0, yinc=None):
    return dict(bx=FX[i], by=-0.04, bz=0.07, yaw=yaw, L=FL[i] * lmul, curls=curls, r=RAD, nail=True, yinc=yinc or [0, 0, 0])


FIST = [85, 100, 70]
FAT = 1.14
POSES = {
    'rock': dict(fingers=[finger(0, 0, FIST), finger(1, 0, FIST), finger(2, 0, FIST), finger(3, 0, [85, 105, 70])],
                 thumb=dict(bx=-0.31, by=-0.34, bz=-0.01, yaw=62, L=0.47, curls=[-8, 25, 25], r=0.09, nail=False, path=[(-0.31, -0.30, -0.03), (-0.25, 0.03, -0.07), (-0.05, 0.135, -0.07), (0.17, 0.125, -0.07)]),
                 tilt=38),
    'paper': dict(fingers=[finger(0, -4, [3, 4, 3]), finger(1, -1, [2, 3, 3]), finger(2, 3, [3, 4, 3]), finger(3, 10, [4, 5, 4])],
                  thumb=dict(bx=-0.30, by=-0.40, bz=-0.01, yaw=-52, L=0.46, curls=[-8, 4, 8], r=0.09, nail=True), tilt=10),
    'scissors': dict(fingers=[finger(0, -15, [3, 3, 2], 1.0), finger(1, 14, [3, 3, 2], 1.0), finger(2, 0, FIST), finger(3, 0, [85, 105, 70])],
                     thumb=dict(bx=-0.31, by=-0.34, bz=-0.01, yaw=62, L=0.47, curls=[-8, 25, 25], r=0.09, nail=False, path=[(-0.31, -0.30, -0.03), (-0.25, 0.03, -0.07), (-0.02, 0.135, -0.07), (0.17, 0.125, -0.07)]),
                     tilt=24),
    'spock': dict(fingers=[finger(0, -11, [3, 3, 2]), finger(1, -15, [2, 3, 3]), finger(2, 17, [3, 4, 3]), finger(3, 21, [4, 5, 4])],
                  thumb=dict(bx=-0.30, by=-0.40, bz=-0.01, yaw=-62, L=0.46, curls=[-8, 2, 6], r=0.09, nail=True), tilt=10, extra_gap=True),
    'lizard': dict(fingers=[finger(0, 2, [4, 6, 8], 1.0, [-10, -16, -20]), finger(1, 4, [4, 6, 8], 1.06, [-10, -16, -20]), finger(2, 6, [4, 6, 8], 1.0, [-10, -16, -20]), finger(3, 8, [4, 6, 8], 0.9, [-10, -16, -20])],
                   thumb=dict(bx=-0.30, by=-0.36, bz=-0.02, yaw=-40, L=0.50, curls=[-6, 4, 6], yinc=[6, 20, 26], r=0.09, nail=False), tilt=14, eyes=True, mouth=True),
}


# ---------------------------------------------------------------- materials
def mats(style):
    p = PAL[style]
    f, c = C.hexc(p['fill']), C.hexc(p['cuff'])
    M = {}
    if style == 'classic':
        M['skin'] = C.principled('skin', f, rough=0.45, spec=0.35, Subsurface_Weight=0.12, Subsurface_Radius=(0.5, 0.25, 0.15))
        M['cuff'] = C.principled('cuff', c, rough=0.5, coat=0.15)
        M['joint'] = M['skin']
    elif style == 'gloves':
        M['skin'] = C.principled('skin', f, rough=0.32, coat=0.6, spec=0.5)
        M['cuff'] = C.principled('cuff', c, rough=0.5, coat=0.1)
        M['joint'] = C.principled('joint', C.hexc('C2302D'), rough=0.35, coat=0.5)
    elif style == 'robot':
        M['skin'] = C.principled('skin', f, rough=0.28, metallic=0.9)
        M['cuff'] = C.principled('cuff', c, rough=0.3, metallic=0.8)
        M['joint'] = C.principled('joint', C.hexc('2B3445'), rough=0.5, metallic=0.5)
    elif style == 'cartoon':
        M['skin'] = C.principled('skin', f, rough=0.6, spec=0.2, coat=0.2)
        M['cuff'] = C.principled('cuff', c, rough=0.6)
        M['joint'] = M['skin']
    elif style == 'gauntlet':
        M['skin'] = C.principled('skin', f, rough=0.33, metallic=0.95)
        M['cuff'] = C.principled('cuff', c, rough=0.6, coat=0.2)
        M['joint'] = C.principled('joint', C.hexc('8A6A2A'), rough=0.35, metallic=0.95)
    else:  # cyber
        M['skin'] = C.principled('skin', f, rough=0.3, metallic=0.7)
        M['cuff'] = C.principled('cuff', c, rough=0.3, metallic=0.5)
        M['joint'] = C.principled('joint', C.hexc('141A33'), rough=0.4, metallic=0.6)
    M['nail'] = C.principled('nail', C.hexc('F7E4D6'), rough=0.25, coat=0.5)
    M['black'] = emission('black', (0.02, 0.02, 0.03), 1.0)
    M['cyan'] = emission('cyan', C.hexc('35F0D2'), 6.0)
    M['white'] = C.principled('white', (0.95, 0.95, 0.95), rough=0.2, coat=0.6)
    M['pupil'] = C.principled('pupil', (0.02, 0.02, 0.03), rough=0.1, coat=0.6)
    return M


def emission(name, col, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    e = nt.nodes.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = (*col, 1)
    e.inputs['Strength'].default_value = strength
    o = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(e.outputs[0], o.inputs[0])
    return m


def hull_material(name, col, strength):
    """Shell material for outline/glow: visible only where the (inverted) shell faces the camera => silhouette rim."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    e = nt.nodes.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = (*col, 1)
    e.inputs['Strength'].default_value = strength
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    g = nt.nodes.new('ShaderNodeNewGeometry')
    mx = nt.nodes.new('ShaderNodeMixShader')
    o = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(g.outputs['Backfacing'], mx.inputs['Fac'])
    nt.links.new(e.outputs[0], mx.inputs[1])
    nt.links.new(tr.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], o.inputs[0])
    return m


# ---------------------------------------------------------------- geometry
PARTS = []


def sphere(p, r, mat, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=r, location=p)
    o = bpy.context.object
    o.scale = scale
    bpy.ops.object.shade_smooth()
    o.data.materials.append(mat)
    PARTS.append(o)
    return o


def tube(a, b, r0, r1, mat):
    a, b = Vector(a), Vector(b)
    d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=r0, radius2=r1, depth=d.length, location=(a + b) / 2, end_fill_type='NOTHING')
    o = bpy.context.object
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    bpy.ops.object.shade_smooth()
    o.data.materials.append(mat)
    PARTS.append(o)
    return o


def chain(points, rs, M, style, nail=False, up_dirs=None):
    """capsule chain through points with radii rs; joint spheres use the 'joint' material for robot/gauntlet/cyber."""
    n = len(points)
    for i in range(n):
        jm = M['joint'] if (0 < i < n - 1) else M['skin']
        sphere(points[i], rs[i] * (1.03 if jm is not M['skin'] else 1.0), jm)
    for i in range(n - 1):
        tube(points[i], points[i + 1], rs[i], rs[i + 1], M['skin'])
    if nail:
        a, b = Vector(points[-2]), Vector(points[-1])
        d = (b - a).normalized()
        up = Vector((0, 0, 1)) - d * d.z
        if up.length > 1e-3:
            up.normalize()
            c = (a + b) / 2 + d * 0.01 + up * rs[-1] * 0.78
            o = sphere(c, rs[-1], M['nail'], (0.55, 0.62, 0.2))
            o.scale = (0.62, 0.5 * (b - a).length / rs[-1] + 0.35, 0.22)
            o.rotation_euler = d.to_track_quat('Y', 'Z').to_euler()


def fk(sp):
    """finger/thumb specs -> list of 4 joint points + radii (blender coords)."""
    bx, by, bz = sp['bx'], sp['by'], sp['bz']
    L, r = sp['L'], sp['r']
    ratios = (0.46, 0.30, 0.24)
    L -= r
    P = [Vector((bx, by, bz))]
    th = 0.0
    yaw0 = math.radians(sp['yaw'])
    yinc = sp.get('yinc', [0, 0, 0])
    for k in range(3):
        yaw = yaw0 + math.radians(sum(yinc[:k + 1]))
        th += math.radians(sp['curls'][k])
        dv = Vector((0, math.cos(th), -math.sin(th)))
        d = Vector((dv.x * math.cos(yaw) + dv.y * math.sin(yaw), -dv.x * math.sin(yaw) + dv.y * math.cos(yaw), dv.z))
        P.append(P[-1] + d * L * ratios[k])
    return P, [r, r * 0.95, r * 0.9, r * 0.84]


def build(pose, style, M, widen):
    PARTS.clear()
    spec = POSES[pose]
    # palm (rounded slab) + wrist + cuff
    palm = C.box('palm', -0.325, 0.325, -0.46, 0.0, -0.11, 0.11, bevel=0.105, mat=M['skin'], seg=6)
    PARTS.append(palm)
    sphere((0, -0.43, 0.0), 0.30, M['skin'], (1.0, 1.0, 0.38))
    sphere((-0.27, -0.36, 0.0), 0.13, M['skin'], (1.0, 1.15, 0.8))   # thumb mound
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.22, depth=0.2, location=(0, -0.72, 0))
    w = bpy.context.object
    w.rotation_euler = (math.pi / 2, 0, 0)
    w.scale = (1, 1, 0.72)
    w.data.materials.append(M['skin'])
    bpy.ops.object.shade_smooth()
    PARTS.append(w)
    # cuff
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=0.30, depth=0.30, location=(0, -0.9, 0))
    cf = bpy.context.object
    cf.rotation_euler = (math.pi / 2, 0, 0)
    cf.scale = (1, 1, 0.78)
    cf.data.materials.append(M['cuff'])
    bm = cf.modifiers.new('b', 'BEVEL')
    bm.width = 0.03
    bm.segments = 4
    C.apply_mod(cf, 'b')
    bpy.ops.object.shade_smooth()
    PARTS.append(cf)
    # cuff trim ring
    bpy.ops.mesh.primitive_torus_add(major_radius=0.30, minor_radius=0.028, location=(0, -0.76, 0), major_segments=64, minor_segments=16)
    tr = bpy.context.object
    tr.rotation_euler = (math.pi / 2, 0, 0)
    tr.scale = (1, 1, 0.78)
    tr.data.materials.append(M['joint'] if style in ('robot', 'gauntlet', 'cyber') else M['cuff'])
    bpy.ops.object.shade_smooth()
    PARTS.append(tr)
    # fingers
    for sp in spec['fingers']:
        s2 = dict(sp)
        s2['r'] = sp['r'] * widen * (FAT if pose in ('rock', 'scissors') and sp['curls'][0] > 60 else 1.0)
        P, rs = fk(s2)
        chain([tuple(p) for p in P], rs, M, style, nail=(sp['nail'] and style in ('classic',)))
    th = spec['thumb']
    th2 = dict(th)
    th2['r'] = th['r'] * widen
    if 'path' in th:
        P = [Vector(p) for p in th['path']]
        rs = [th2['r'], th2['r'] * 0.95, th2['r'] * 0.9, th2['r'] * 0.85]
    else:
        P, rs = fk(th2)
    chain([tuple(p) for p in P], rs, M, style, nail=(th['nail'] and style == 'classic'))
    if spec.get('mouth'):
        PT, _ = fk(dict(th2))
        PI, _ = fk(dict(dict(spec['fingers'][0]), r=RAD))
        pts = [PT[1], PT[3], PI[3], PI[0]]
        pts = [(p.x, p.y, p.z - 0.035) for p in pts]
        me = bpy.data.meshes.new('mouth')
        me.from_pydata(pts, [], [tuple(range(len(pts)))])
        mo = bpy.data.objects.new('mouth', me)
        bpy.context.collection.objects.link(mo)
        mo.data.materials.append(C.principled('mouth', C.hexc('4A0E1C'), rough=0.7))
        PARTS.append(mo)
    if spec.get('eyes'):
        for ex in (-0.15, 0.0):
            sphere((ex - 0.01, 0.12, 0.17), 0.065, M['white'], (1, 1, 0.9))
            sphere((ex - 0.01, 0.15, 0.225), 0.032, M['pupil'])
    # style details
    if style == 'robot':
        sphere((0, -0.36, 0.1), 0.07, M['cyan'], (1, 1, 0.3))
    if style == 'gauntlet':
        for x in (-0.235, -0.08, 0.08, 0.235):
            sphere((x, -0.01, 0.13), 0.03, M['joint'])
    if style == 'cyber':
        for k in range(3):
            tube((-0.28 + k * 0.28, -0.52, 0.112), (-0.28 + k * 0.28, -0.20, 0.112), 0.007, 0.007, M['cyan'])
        bpy.ops.mesh.primitive_torus_add(major_radius=0.305, minor_radius=0.012, location=(0, -0.82, 0), major_segments=64, minor_segments=8)
        t2 = bpy.context.object
        t2.rotation_euler = (math.pi / 2, 0, 0)
        t2.scale = (1, 1, 0.78)
        t2.data.materials.append(M['cyan'])
        PARTS.append(t2)
    if style in ('classic', 'cartoon'):
        pass
    return spec


def add_hull(style, M):
    """cartoon: black outline; cyber: cyan glow rim. Each part gets an inflated, inside-out copy (shader hides its camera-facing half),
    so only the rim beyond the silhouette and between overlapping parts shows."""
    if style not in ('cartoon', 'cyber'):
        return
    import bmesh
    if style == 'cartoon':
        hm, d = hull_material('hull', (0.015, 0.016, 0.022), 1.0), 0.030
    else:
        hm, d = hull_material('hull', C.hexc('35F0D2'), 5.0), 0.014
    for o in list(PARTS):
        h = o.copy()
        h.data = o.data.copy()
        bpy.context.collection.objects.link(h)
        h.data.materials.clear()
        h.data.materials.append(hm)
        for m in list(h.modifiers):
            h.modifiers.remove(m)
        bpy.ops.object.select_all(action='DESELECT')
        h.select_set(True)
        bpy.context.view_layer.objects.active = h
        dm = h.modifiers.new('disp', 'DISPLACE')
        dm.strength = d
        dm.mid_level = 0.0
        dm.direction = 'NORMAL'
        C.apply_mod(h, 'disp')
        bm = bmesh.new()
        bm.from_mesh(h.data)
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.to_mesh(h.data)
        bm.free()
        h.visible_shadow = False
        h.visible_diffuse = False
        h.visible_glossy = False
        h.visible_transmission = False


def render_one(pose, style, player, out, tilt=None, scale=1.0):
    C.new_scene(CW, CH, samples=24 if QUICK else 64, ss=1 if QUICK else 2)
    C.world((0.95, 0.96, 1.0), 0.5)
    key = (0.5, -0.45, -0.85) if player == 1 else (-0.5, 0.45, -0.85)
    C.sun(key, 3.0, 0.2, (1.0, 0.96, 0.9))
    # cool fill from the opposite side
    C.sun((-key[0], -key[1] * 0.2, -0.9), 0.9, 0.5, (0.75, 0.85, 1.0))
    M = mats(style)
    spec = build(pose, style, M, 1.18 if style == 'gloves' else (1.06 if style == 'gauntlet' else 1.0))
    add_hull(style, M)
    t = math.radians(spec['tilt'] if tilt is None else tilt)
    D = 30.0
    yc = -0.1
    bpy.ops.object.camera_add(location=(0, yc + D * math.sin(t), D * math.cos(t)), rotation=(-t, 0, 0))
    cam = bpy.context.object
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 1.8 / scale
    cam.data.clip_start = 0.1
    cam.data.clip_end = 100
    bpy.context.scene.camera = cam
    C.render(out, ss=1 if QUICK else 2, size=(CW, CH))


if __name__ == '__main__':
    poses = os.environ.get('POSES', 'rock,paper,scissors,lizard,spock').split(',')
    players = [int(x) for x in os.environ.get('PLAYERS', '1,2').split(',')]
    for st in STYLES:
        for pl in players:
            for pz in poses:
                render_one(pz, st, pl, os.path.join(SCR, 'rps', f'{st}_{pz}_p{pl}.png'))
                print('done', st, pz, pl, flush=True)
            if 'rock' in poses and not os.environ.get('NOSHAKE'):
                render_one('rock', st, pl, os.path.join(SCR, 'rps', f'{st}_fistup_p{pl}.png'), tilt=14, scale=1.08)
                render_one('rock', st, pl, os.path.join(SCR, 'rps', f'{st}_fistdown_p{pl}.png'), tilt=48, scale=0.95)
                print('done shake', st, pl, flush=True)
