"""Board-game pieces for MultiArena (Blender -b): Tic Tac Toe marks, Connect Four discs, Five in a Row stones, Checkers men/kings.
  Blender -b --python boards2_pieces.py -- <scratch_dir> <game> [--only substring]
game = ttt | c4 | g5 | ck. Output: <scratch>/<game>/<name>.png (512x512 RGBA, 2x supersampled) + anchor.json.
Unit convention: body radius = 1.0 Blender unit = 106.67 px on a 256 px canvas (ortho scale 2.4). Original geometry, no third-party assets."""
import bpy, bmesh, math, sys, os, json
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as C

argv = sys.argv[sys.argv.index('--') + 1:]
OUT, GAME = argv[0], argv[1]
ONLY = argv[argv.index('--only') + 1] if '--only' in argv else None
RES = 512

# ---------------------------------------------------------------- data (copied from the game data files)
TTT_THEMES = {'arcadeFlat': ('#EF5148', '#1FA3EA'), 'modernMinimal': ('#1D2A44', '#F0566B'), 'neonArcade': ('#27E8FF', '#FF3FA8'),
              'marbleElite': ('#232A36', '#A63A3A'), 'chalkboard': ('#F5F1E3', '#FFD166')}
C4_THEMES = {'classicBlue': ('#F4C20D', '#E53935'), 'woodenDeluxe': ('#F1E3C4', '#2A1B12'), 'neonGrid': ('#2DF5FF', '#FF3DB5'),
             'metallicChampionship': ('#E8C65A', '#C9D1DB'), 'candyArcade': ('#00C2A8', '#FF7A1A')}
G5_THEMES = {'traditionalBamboo': ('#1B1B1D', '#F7F4EC'), 'premiumWalnut': ('#14100E', '#F1E8D3'), 'marbleMaster': ('#23272F', '#F9F9F6'),
             'zenGarden': ('#3B3F46', '#F3EFE4'), 'neonStrategy': ('#2DF5FF', '#FF3DB5')}
CK_STYLES = {  # id: (t1, s1, t2, s2, h1, h2)
    'wooden': ('#C8553A', '#7C2C1A', '#3A2E2A', '#17100E'), 'gloss': ('#E23B34', '#8E1511', '#23232B', '#0B0B0F'),
    'metal': ('#E7BE4E', '#9B7416', '#8C98A8', '#4A5360'), 'marble': ('#EDEAE4', '#AEA89E', '#2D2D36', '#101015'),
    'crystal': ('#FF8FA0', '#C24A60', '#6FB6FF', '#2F6DB8'), 'champion': ('#F2F0EA', '#B9B4A8', '#2B3A55', '#121B2C')}


def hx(h):
    return C.hexc(h)


def mix(c1, c2, t):
    return tuple(a + (b - a) * t for a, b in zip(c1, c2))


def lum(h):
    r, g, b = [int(h.lstrip('#')[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


# ---------------------------------------------------------------- materials
def plastic(col, rough=0.16, coat=0.7):
    return C.principled('plastic', col, rough=rough, coat=coat, spec=0.6, **{'Coat_Roughness': 0.03})


def metal(col, rough=0.24):
    return C.principled('metal', col, rough=rough, metallic=1.0, spec=0.6)


def glass(col, rough=0.05):
    col = tuple(min(1.0, v * 1.0 + 0.0) for v in col)
    col = tuple(c ** 0.8 for c in col)
    m = C.principled('glass', col, rough=rough, spec=0.9, coat=0.25, Transmission_Weight=0.8, IOR=1.45, Alpha=0.95)
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Emission Color'].default_value = (*col, 1)
    b.inputs['Emission Strength'].default_value = 0.16
    return m


def emissive(col, strength=14.0):
    m = C.principled('emit', mix(col, (0, 0, 0), 0.6), rough=0.4)
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Emission Color'].default_value = (*col, 1)
    b.inputs['Emission Strength'].default_value = strength
    return m


def wood(col_hex, rough=0.3, freq=5.0, rings=False):
    c = hx(col_hex)
    dk = tuple(max(0, v * 0.62) for v in c)
    lt = tuple(min(1, v * 1.18 + 0.01) for v in c)
    m = C.principled('wood', c, rough=rough, coat=0.5)
    nt = m.node_tree
    n, l = nt.nodes, nt.links
    tc = n.new('ShaderNodeTexCoord')
    mp = n.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (freq * 0.35, freq * 1.2, freq)
    l.new(tc.outputs['Object'], mp.inputs['Vector'])
    w = n.new('ShaderNodeTexWave')
    w.wave_type = 'RINGS' if rings else 'BANDS'
    if rings:
        w.rings_direction = 'Z'
    else:
        w.bands_direction = 'Y'
    w.inputs['Scale'].default_value = 1.1
    w.inputs['Distortion'].default_value = 3.0
    w.inputs['Detail'].default_value = 3.0
    l.new(mp.outputs[0], w.inputs['Vector'])
    nz = n.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 7.0
    nz.inputs['Detail'].default_value = 6.0
    l.new(mp.outputs[0], nz.inputs['Vector'])
    ad = n.new('ShaderNodeMath')
    ad.operation = 'MULTIPLY_ADD'
    ad.inputs[1].default_value = 0.55
    l.new(nz.outputs['Fac'], ad.inputs[0])
    l.new(w.outputs['Fac'], ad.inputs[2])
    cr = n.new('ShaderNodeValToRGB')
    cr.color_ramp.elements[0].color = (*dk, 1)
    cr.color_ramp.elements[1].color = (*lt, 1)
    cr.color_ramp.elements[0].position = 0.1
    cr.color_ramp.elements[1].position = 1.0
    l.new(ad.outputs[0], cr.inputs['Fac'])
    l.new(cr.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
    return m


def marble(c1_hex, c2_hex, rough=0.1):
    c1 = hx(c1_hex)
    c2 = mix(c1, hx(c2_hex), 0.62)
    m = C.principled('marble', c1, rough=rough, coat=0.6)
    nt = m.node_tree
    n, l = nt.nodes, nt.links
    tc = n.new('ShaderNodeTexCoord')
    mp = n.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1.3, 1.3, 1.3)
    mp.inputs['Location'].default_value = (0.37, 0.11, 0.5)
    l.new(tc.outputs['Object'], mp.inputs['Vector'])
    w = n.new('ShaderNodeTexWave')
    w.wave_type = 'BANDS'
    w.bands_direction = 'DIAGONAL'
    w.inputs['Scale'].default_value = 1.2
    w.inputs['Distortion'].default_value = 6.0
    w.inputs['Detail'].default_value = 4.0
    l.new(mp.outputs[0], w.inputs['Vector'])
    pp = n.new('ShaderNodeMath')
    pp.operation = 'PINGPONG'
    pp.inputs[1].default_value = 0.5
    l.new(w.outputs['Fac'], pp.inputs[0])
    cr = n.new('ShaderNodeValToRGB')
    cr.color_ramp.elements[0].position = 0.0
    cr.color_ramp.elements[0].color = (*c2, 1)
    cr.color_ramp.elements[1].position = 0.028
    cr.color_ramp.elements[1].color = (*c1, 1)
    l.new(pp.outputs[0], cr.inputs['Fac'])
    l.new(cr.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
    return m


def reeded(m, count=36, rmin=0.9):
    """Adds a reeded (ridged) rim to a material through a bump map (object coords, disc axis = Z)."""
    nt = m.node_tree
    n, l = nt.nodes, nt.links
    tc = n.new('ShaderNodeTexCoord')
    sp = n.new('ShaderNodeSeparateXYZ')
    l.new(tc.outputs['Object'], sp.inputs[0])
    at = n.new('ShaderNodeMath')
    at.operation = 'ARCTAN2'
    l.new(sp.outputs['Y'], at.inputs[0])
    l.new(sp.outputs['X'], at.inputs[1])
    mu = n.new('ShaderNodeMath')
    mu.operation = 'MULTIPLY'
    mu.inputs[1].default_value = count
    l.new(at.outputs[0], mu.inputs[0])
    si = n.new('ShaderNodeMath')
    si.operation = 'SINE'
    l.new(mu.outputs[0], si.inputs[0])
    ln = n.new('ShaderNodeVectorMath')
    ln.operation = 'LENGTH'
    l.new(tc.outputs['Object'], ln.inputs[0])
    gt = n.new('ShaderNodeMath')
    gt.operation = 'GREATER_THAN'
    gt.inputs[1].default_value = rmin
    l.new(ln.outputs['Value'], gt.inputs[0])
    mk = n.new('ShaderNodeMath')
    mk.operation = 'MULTIPLY'
    l.new(si.outputs[0], mk.inputs[0])
    l.new(gt.outputs[0], mk.inputs[1])
    bm = n.new('ShaderNodeBump')
    bm.inputs['Strength'].default_value = 0.3
    bm.inputs['Distance'].default_value = 0.015
    l.new(mk.outputs[0], bm.inputs['Height'])
    l.new(bm.outputs['Normal'], nt.nodes['Principled BSDF'].inputs['Normal'])
    return m


# ---------------------------------------------------------------- geometry
def link(me, name, mats):
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    for m in mats:
        o.data.materials.append(m)
    return o


def lathe(name, pts, mats, steps=72, smooth=True, closed=False, split=None):
    """pts: (r, z) polyline. split(z, r, nz) -> material index (optional, by face centre)."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vs = [bm.verts.new((max(r, 0.0), 0, z)) for r, z in pts]
    for a, b in zip(vs, vs[1:]):
        bm.edges.new((a, b))
    if closed:
        bm.edges.new((vs[-1], vs[0]))
    bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], cent=(0, 0, 0), axis=(0, 0, 1), angle=math.tau, steps=steps, use_merge=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if split:
        for f in bm.faces:
            c = f.calc_center_median()
            f.material_index = split(c.z, math.hypot(c.x, c.y), f.normal.z)
    bm.to_mesh(me)
    bm.free()
    o = link(me, name, mats if isinstance(mats, list) else [mats])
    if smooth:
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.ops.object.shade_smooth()
    return o


def corner(cx, cz, rad, a0, a1, n=5):
    return [(cx + rad * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cz + rad * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def disc_pts(R, h, b, top):
    """Rounded-rim disc profile: bottom centre -> rim -> `top` (list of (r, z) from outer to centre)."""
    p = [(0, 0), (R - b, 0)] + corner(R - b, b, b, -90, 0) + corner(R - b, h - b, b, 0, 90)
    return p + top + [(0, top[-1][1])]


def poly_extrude(name, pts, h, mat, bevel=0.0, z0=0.0, loc=(0, 0)):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, 0)) for x, y in pts]
    bm.faces.new(vs)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    r = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:])
    for v in [e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)]:
        v.co.z += h
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = link(me, name, [mat])
    o.location = (loc[0], loc[1], z0)
    if bevel > 0:
        m = o.modifiers.new('bev', 'BEVEL')
        m.width = bevel
        m.segments = 3
        m.limit_method = 'ANGLE'
        m.angle_limit = math.radians(40)
        C.apply_mod(o, 'bev')
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.ops.object.shade_smooth()
    return o


def star_pts(R, r, n=5, rot=90):
    out = []
    for i in range(n * 2):
        a = math.radians(rot + 180.0 * i / n)
        rad = R if i % 2 == 0 else r
        out.append((rad * math.cos(a), rad * math.sin(a)))
    return out


def capsule_bar(name, length, width, h, mat, angle_deg, z0=0.0):
    o = C.box(name, -length / 2, length / 2, -width / 2, width / 2, z0, z0 + h, bevel=min(width, h) * 0.48, mat=mat, seg=5)
    o.rotation_euler.z = math.radians(angle_deg)
    return o


def crown(mat, z0, s=1.0):
    pts = [(-0.46, -0.30), (-0.50, 0.26), (-0.24, 0.02), (0.0, 0.40), (0.24, 0.02), (0.50, 0.26), (0.46, -0.30)]
    pts = [(x * s, y * s) for x, y in pts]
    o = poly_extrude('crown', pts, 0.10 * s, mat, bevel=0.03 * s, z0=z0)
    for x, y in ((-0.50, 0.26), (0.0, 0.40), (0.50, 0.26)):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.075 * s, location=(x * s, y * s, z0 + 0.14 * s), segments=24, ring_count=12)
        sp = bpy.context.object
        sp.data.materials.append(mat)
        bpy.ops.object.shade_smooth()
    return o


# ---------------------------------------------------------------- scene
def scene(tilt_deg, anchor_y=0.5, hdr=0.55):
    C.reset()
    sc = C.setup_render(RES, RES, samples=48)
    sc.cycles.max_bounces = 10
    sc.cycles.transmission_bounces = 8
    sc.cycles.use_denoising = True
    C.world((0.62, 0.68, 0.80), hdr * 0.5)
    # key: large area light top-left; fill: right; rim: low back
    bpy.ops.object.light_add(type='AREA', location=(-3.0, 3.0, 5.5))
    k = bpy.context.object
    k.data.energy = 340
    k.data.size = 4.0
    k.rotation_euler = (math.radians(32), math.radians(-28), 0)
    bpy.ops.object.light_add(type='AREA', location=(4.0, -1.5, 3.0))
    f = bpy.context.object
    f.data.energy = 85
    f.data.size = 4.0
    f.rotation_euler = (math.radians(0), math.radians(55), 0)
    bpy.ops.object.light_add(type='AREA', location=(0.5, 4.5, 1.8))
    r = bpy.context.object
    r.data.energy = 95
    r.data.size = 3.0
    r.rotation_euler = (math.radians(-70), 0, 0)
    # overhead gradient softbox (visible only in reflections): gives flat faces a sheen
    bpy.ops.mesh.primitive_plane_add(size=7.0, location=(0, 0, 3.4))
    card = bpy.context.object
    card.visible_camera = False
    card.visible_shadow = False
    m = bpy.data.materials.new('card')
    m.use_nodes = True
    nt = m.node_tree
    for nd in list(nt.nodes):
        nt.nodes.remove(nd)
    tcn = nt.nodes.new('ShaderNodeTexCoord')
    gr = nt.nodes.new('ShaderNodeTexGradient')
    nt.links.new(tcn.outputs['Object'], gr.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (0.05, 0.06, 0.09, 1)
    ramp.color_ramp.elements[1].color = (1, 1, 1, 1)
    ramp.color_ramp.elements[0].position = 0.3
    ramp.color_ramp.elements[1].position = 0.62
    nt.links.new(gr.outputs['Fac'], ramp.inputs['Fac'])
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Strength'].default_value = 1.7
    nt.links.new(ramp.outputs['Color'], em.inputs['Color'])
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(em.outputs[0], out.inputs[0])
    card.data.materials.append(m)
    card.rotation_euler.z = math.radians(135)
    th = math.radians(tilt_deg)
    d = Vector((0, -math.sin(th), math.cos(th)))
    bpy.ops.object.camera_add(location=d * 12)
    cam = bpy.context.object
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 2.4
    cam.data.clip_start = 0.1
    cam.data.clip_end = 40
    cam.data.shift_y = anchor_y - 0.5
    sc.camera = cam
    return cam


def anchor_of(cam):
    from bpy_extras.object_utils import world_to_camera_view
    v = world_to_camera_view(bpy.context.scene, cam, Vector((0, 0, 0)))
    return [round(v.x * 256, 1), round((1 - v.y) * 256, 1)]


# ---------------------------------------------------------------- Tic Tac Toe marks
def ttt_x(mat, w=0.40, h=0.24):
    capsule_bar('x1', 2.62, w, h, mat, 45)
    capsule_bar('x2', 2.62, w, h, mat, -45, z0=0.012)


def ttt_o(mat, ro=1.0, ri=0.60, h=0.24):
    b = 0.10
    p = [(ri, 0), (ro, 0)] + [(ro, 0.02), (ro, h - b)] + corner(ro - b, h - b, b, 0, 90) + [(ri + b, h)] + corner(ri + b, h - b, b, 90, 180) + [(ri, 0.02)]
    return lathe('o', p, mat, steps=96, closed=True)


def ttt_neon_x(mat, core):
    capsule_bar('x1', 2.5, 0.17, 0.17, mat, 45, z0=0.0)
    capsule_bar('x2', 2.5, 0.17, 0.17, mat, -45, z0=0.0)
    capsule_bar('c1', 2.46, 0.06, 0.06, core, 45, z0=0.11)
    capsule_bar('c2', 2.46, 0.06, 0.06, core, -45, z0=0.11)


def torus(name, R, r, mat, z=0.0, steps=96):
    p = [(R + r * math.cos(a), z + r + r * math.sin(a)) for a in [math.tau * i / 24 for i in range(24)]]
    return lathe(name, p, mat, steps=steps, closed=True)


def ttt_job(style, mark, col_hex, name):
    cam = scene(10)
    m1 = mark == 1
    if style == 'neon':
        col = hx('#27E8FF' if m1 else '#FF3FA8')
        mat, core = emissive(col, 7), emissive(mix(col, (1, 1, 1), 0.75), 12)
        if m1:
            ttt_neon_x(mat, core)
        else:
            torus('o', 0.80, 0.085, mat)
            torus('oc', 0.80, 0.03, core, z=0.055)
        return cam
    if style == 'starMoon':
        if m1:
            mat = metal(hx('#FFD25A'), 0.2)
            poly_extrude('star', star_pts(1.08, 0.46), 0.24, mat, bevel=0.05)
        else:
            mat = metal(hx('#C4D2F0'), 0.18)
            o1 = C.cylinder('c1', 0, 0, 0, 0.24, 0.98, mat, verts=96)
            c2 = C.cylinder('c2', 0.36, 0.20, -0.1, 0.4, 0.80, mat, verts=96)
            C.boolean_cut(o1, [c2])
            bpy.data.objects.remove(c2, do_unlink=True)
            bev = o1.modifiers.new('bev', 'BEVEL')
            bev.width = 0.05
            bev.segments = 3
            bev.limit_method = 'ANGLE'
            C.apply_mod(o1, 'bev')
            o1.rotation_euler.z = math.radians(-20)
            bpy.ops.object.select_all(action='DESELECT')
            o1.select_set(True)
            bpy.ops.object.shade_smooth()
        return cam
    if style == 'classic':
        mat = plastic(hx(col_hex), 0.22, 0.6)
    elif style == 'metallic':
        mat = metal(hx('#B7C2CE' if m1 else '#D98F55'), 0.2)
    elif style == 'wooden':
        mat = wood('#B5783E' if m1 else '#8A5328', 0.3, 4.0)
    elif style == 'crystal':
        mat = glass(hx('#8FE3FF' if m1 else '#FFA3D7'))
    ttt_x(mat) if m1 else ttt_o(mat)
    return cam


# ---------------------------------------------------------------- Connect Four discs
def c4_job(style, col_hex, name):
    cam = scene(0)
    col = hx(col_hex)
    R, h = 1.0, 0.26
    if style == 'classicSolid':
        mat = plastic(col, 0.14, 0.8)
        top = [(0.86, h), (0.83, h - 0.035), (0.74, h - 0.05), (0.60, h - 0.05), (0.57, h - 0.015), (0.52, h - 0.015), (0.49, h - 0.05)]
        lathe('disc', disc_pts(R, h, 0.08, top), mat, steps=96)
    elif style == 'metallicCoin':
        mat = reeded(metal(mix(col, (1, 1, 1), 0.12), 0.2), 40, 0.90)
        top = [(0.90, h), (0.86, h - 0.03), (0.66, h - 0.03), (0.63, h), (0.60, h), (0.57, h - 0.03)]
        lathe('disc', disc_pts(R, h, 0.05, top), mat, steps=96)
    elif style == 'woodenToken':
        wcol = '#%02X%02X%02X' % tuple(int(255 * v) for v in mix(tuple(v ** (1 / 2.2) for v in col), (0.71, 0.47, 0.24), 0.35))
        mat = wood(wcol, 0.35, 3.0, rings=False)
        top = [(0.88, h), (0.84, h - 0.03)]
        for i in range(4):
            r0 = 0.72 - i * 0.17
            top += [(r0, h - 0.03), (r0 - 0.03, h - 0.065), (r0 - 0.07, h - 0.03)]
        lathe('disc', disc_pts(R, h, 0.07, top), mat, steps=96)
    elif style == 'crystalDisc':
        mat = glass(mix(col, (1, 1, 1), 0.2))
        p = [(0, 0), (0.92, 0), (1.0, 0.06), (1.0, 0.16), (0.78, 0.30), (0.56, 0.34), (0.34, 0.40), (0, 0.42)]
        o = lathe('disc', p, mat, steps=12, smooth=False)
        bpy.ops.object.shade_flat()
        # rounded under-disc so the rim reads as glass
    elif style == 'championshipMedal':
        mat = metal(col, 0.22)
        edge = metal(tuple(v * 0.45 for v in col), 0.3)
        top = [(0.90, h), (0.86, h - 0.03), (0.70, h - 0.03), (0.66, h), (0.60, h - 0.01), (0.0, h - 0.04)]
        lathe('disc', disc_pts(R, h, 0.06, top), [mat, edge], steps=96, split=lambda z, r, nz: 1 if (r > 0.88 and abs(nz) < 0.7) else 0)
        poly_extrude('star', star_pts(0.46, 0.2), 0.05, edge, bevel=0.012, z0=h - 0.04)
    elif style == 'neonRing':
        mat, core = emissive(col, 6), emissive(mix(col, (1, 1, 1), 0.75), 10)
        torus('ring', 0.82, 0.15, mat)
        torus('ringc', 0.82, 0.05, core, z=0.10)
    return cam


# ---------------------------------------------------------------- Five in a Row stones
def dome_pts(R, h, n=14):
    return [(0, 0), (R * 0.985, 0)] + [(R * math.cos(math.radians(a)), 0.02 + h * math.sin(math.radians(a))) for a in [i * 90.0 / n for i in range(n + 1)]][:-1] + [(0, 0.02 + h)]


def g5_job(style, col_hex, name, dark):
    cam = scene(10, 0.5)
    col = hx(col_hex)
    R = 1.0
    if style == 'neon':
        mat, core = emissive(col, 1.0), emissive(mix(col, (1, 1, 1), 0.5), 2.0)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.62, location=(0, 0, 0.1), segments=48, ring_count=24)
        s = bpy.context.object
        s.data.materials.append(mat)
        bpy.ops.object.shade_smooth()
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.14, location=(-0.2, 0.22, 0.52), segments=24, ring_count=12)
        s2 = bpy.context.object
        s2.data.materials.append(core)
        return cam
    pts = dome_pts(R, 0.40)
    if style == 'traditional':
        mat = plastic(col, 0.12 if dark else 0.28, 0.9 if dark else 0.35)
        o = lathe('stone', pts, mat, steps=96)
        if not dark:  # slight shell grain
            nt = mat.node_tree
            nz = nt.nodes.new('ShaderNodeTexNoise')
            nz.inputs['Scale'].default_value = 9
            nz.inputs['Detail'].default_value = 7
            bp = nt.nodes.new('ShaderNodeBump')
            bp.inputs['Strength'].default_value = 0.08
            nt.links.new(nz.outputs['Fac'], bp.inputs['Height'])
            nt.links.new(bp.outputs['Normal'], nt.nodes['Principled BSDF'].inputs['Normal'])
    elif style == 'marble':
        c1 = col_hex
        c2 = '#9A9AAA' if not dark else '#7C7C8E'
        mat = marble(c1, c2, 0.08)
        lathe('stone', pts, mat, steps=96)
    elif style == 'metallic':
        mat = metal(hx('#8A929C' if dark else '#E4E8EE'), 0.22)
        top = [(0.86, 0.34), (0.64, 0.41), (0.0, 0.42)]
        o = lathe('stone', pts, mat, steps=96)
        nt = mat.node_tree
        tcn = nt.nodes.new('ShaderNodeTexCoord')
        ln = nt.nodes.new('ShaderNodeVectorMath')
        ln.operation = 'LENGTH'
        nt.links.new(tcn.outputs['Object'], ln.inputs[0])
        mu = nt.nodes.new('ShaderNodeMath')
        mu.operation = 'MULTIPLY'
        mu.inputs[1].default_value = 36
        nt.links.new(ln.outputs['Value'], mu.inputs[0])
        si = nt.nodes.new('ShaderNodeMath')
        si.operation = 'SINE'
        nt.links.new(mu.outputs[0], si.inputs[0])
        bp = nt.nodes.new('ShaderNodeBump')
        bp.inputs['Strength'].default_value = 0.25
        bp.inputs['Distance'].default_value = 0.02
        nt.links.new(si.outputs[0], bp.inputs['Height'])
        nt.links.new(bp.outputs['Normal'], nt.nodes['Principled BSDF'].inputs['Normal'])
    elif style == 'wooden':
        mat = wood('#5B3A1F' if dark else '#E0BD84', 0.32, 3.0, rings=False)
        lathe('stone', pts, mat, steps=96)
    elif style == 'crystal':
        mat = glass(mix(col, (1, 1, 1), 0.25))
        p = [(0, 0), (0.97, 0), (1.0, 0.04), (0.97, 0.14), (0.78, 0.26), (0.5, 0.36), (0.22, 0.42), (0, 0.44)]
        lathe('stone', p, mat, steps=12, smooth=False)
        bpy.ops.object.shade_flat()
    return cam


# ---------------------------------------------------------------- Checkers
def ck_mats(style, t, s):
    ct, cs_ = hx(t), hx(s)
    if style == 'wooden':
        return wood(t, 0.34, 3.5, rings=False), wood(s, 0.4, 3.5)
    if style == 'gloss':
        return plastic(ct, 0.12, 0.8), plastic(cs_, 0.3, 0.15)
    if style == 'metal':
        return reeded(metal(ct, 0.22), 40, 0.92), metal(cs_, 0.3)
    if style == 'marble':
        light = lum(t) > 0.5
        return marble(t, '#A8A8B6' if light else '#5E5A6C', 0.1), marble(s, '#7C7C8C' if light else '#3E3E52', 0.14)
    if style == 'crystal':
        return glass(mix(ct, (1, 1, 1), 0.2)), glass(cs_)
    return plastic(ct, 0.1, 0.9), plastic(cs_, 0.3, 0.2)   # champion lacquer


def ck_job(style, side, king, name):
    cam = scene(22, 0.62)
    t1, s1, t2, s2 = CK_STYLES[style]
    t, s = (t1, s1) if side == 1 else (t2, s2)
    mtop, mside = ck_mats(style, t, s)
    R, h = 1.0, 0.46
    top = [(0.88, h), (0.84, h - 0.03), (0.73, h - 0.05), (0.62, h - 0.05), (0.58, h - 0.02), (0.50, h - 0.02), (0.46, h - 0.05)]
    pts = disc_pts(R, h, 0.09, top)
    sp = lambda z, r, nz: 1 if (abs(nz) < 0.75 and z < h - 0.01) else 0
    steps = 12 if style == 'crystal' else 96
    prof = pts
    if style == 'crystal':
        prof = [(0, 0), (0.94, 0), (1.0, 0.06), (1.0, h - 0.08), (0.9, h), (0.58, h + 0.04), (0.3, h + 0.08), (0, h + 0.1)]
    lathe('man', prof, [mtop, mside], steps=steps, smooth=(style != 'crystal'), split=sp)
    if style == 'crystal':
        bpy.ops.object.shade_flat()
    zt = h + (0.1 if style == 'crystal' else 0.0)
    if king:
        lathe('man2', prof, [mtop, mside], steps=steps, smooth=(style != 'crystal'), split=sp).location.z = h + 0.03
        if style == 'crystal':
            bpy.ops.object.shade_flat()
        zt = 2 * h + 0.02 + (0.1 if style == 'crystal' else 0.0)
    gold = metal(hx('#F5C542'), 0.18)
    if king:
        crown(gold, zt - 0.02, 1.0)
    elif style == 'champion':
        poly_extrude('emb', star_pts(0.32, 0.14), 0.04, gold, bevel=0.01, z0=h - 0.06)
    return cam


# ---------------------------------------------------------------- driver
def jobs():
    out = []
    if GAME == 'ttt':
        for th, (p1, p2) in TTT_THEMES.items():
            out.append((f'classic_{th}_x', lambda p1=p1: ttt_job('classic', 1, p1, '')))
            out.append((f'classic_{th}_o', lambda p2=p2: ttt_job('classic', 2, p2, '')))
        for st in ('metallic', 'neon', 'wooden', 'crystal', 'starMoon'):
            for mk, nm in ((1, 'x'), (2, 'o')):
                out.append((f'{st}_{nm}', lambda st=st, mk=mk: ttt_job(st, mk, '#FFFFFF', '')))
    elif GAME == 'c4':
        for st in ('classicSolid', 'metallicCoin', 'neonRing', 'woodenToken', 'crystalDisc', 'championshipMedal'):
            for th, (p1, p2) in C4_THEMES.items():
                out.append((f'{st}_{th}_p1', lambda st=st, p1=p1: c4_job(st, p1, '')))
                out.append((f'{st}_{th}_p2', lambda st=st, p2=p2: c4_job(st, p2, '')))
    elif GAME == 'g5':
        for st in ('traditional', 'marble', 'crystal', 'neon'):
            for th, (p1, p2) in G5_THEMES.items():
                out.append((f'{st}_{th}_p1', lambda st=st, p1=p1: g5_job(st, p1, '', lum(p1) < 0.5)))
                out.append((f'{st}_{th}_p2', lambda st=st, p2=p2: g5_job(st, p2, '', lum(p2) < 0.5)))
        for st in ('metallic', 'wooden'):
            out.append((f'{st}_p1', lambda st=st: g5_job(st, '#000000', '', True)))
            out.append((f'{st}_p2', lambda st=st: g5_job(st, '#FFFFFF', '', False)))
    elif GAME == 'ck':
        for st in CK_STYLES:
            for side in (1, 2):
                for king in (False, True):
                    out.append((f'{st}_p{side}_{"king" if king else "man"}', lambda st=st, side=side, king=king: ck_job(st, side, king, '')))
    return out


os.makedirs(os.path.join(OUT, GAME), exist_ok=True)
for name, fn in jobs():
    if ONLY and ONLY not in name:
        continue
    cam = fn()
    anc = anchor_of(cam)
    json.dump({'anchor_px_256': anc}, open(os.path.join(OUT, GAME, 'anchor.json'), 'w'))
    bpy.context.scene.render.filepath = os.path.join(OUT, GAME, name + '.png')
    bpy.ops.render.render(write_still=True)
    print('RENDERED', name, anc)
