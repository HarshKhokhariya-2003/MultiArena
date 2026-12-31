"""Chess pieces for MultiArena (Blender -b). Renders 6 piece types x 2 colours for each style to scratch dir.
  Blender -b --python chess2_pieces.py -- <outdir> style1 [style2 ...] [--only type]
Camera: orthographic, 22 deg elevation, 200 px/unit at 256x320 (downsampled to 128x160 later). Base centre -> pixel (128,280) of 256x320.
Knights face -X (left). Original lathe / extruded geometry, no third-party assets."""
import bpy, bmesh, math, sys, os
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as C

argv = sys.argv[sys.argv.index('--') + 1:]
OUT = argv[0]
ONLY = None
if '--only' in argv:
    ONLY = argv[argv.index('--only') + 1].split(',')
    argv = argv[:argv.index('--only')]
STYLES = argv[1:]
TYPES = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn']
EL = math.radians(22)

# style colours from ChessData.STYLES (light base, dark base)
STY = {
    'staunton': ('#F1E6CF', '#3A2E2A'), 'wooden': ('#E2B878', '#6B3A24'), 'metallic': ('#E8C255', '#5C6674'),
    'marble': ('#EDEAE4', '#2B2B33'), 'medieval': ('#C9BFA6', '#6A4A33'), 'crystal': ('#CFEFFF', '#4A3E7A'),
}


def bez(a, b, c, d, n=10):
    out = []
    for i in range(1, n + 1):
        t = i / n
        u = 1 - t
        out.append((u**3 * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t**3 * d[0],
                    u**3 * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t**3 * d[1]))
    return out


def arc(cr, cz, R, a0, a1, n=10, rx=None):
    rx = rx or R
    return [(rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cz + R * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def lathe(name, pts, mat, bevel=0.008, steps=72):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vs = [bm.verts.new((max(r, 0.0), 0, z)) for r, z in pts]
    for a, b in zip(vs, vs[1:]):
        bm.edges.new((a, b))
    bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], cent=(0, 0, 0), axis=(0, 0, 1), angle=math.tau, steps=steps, use_merge=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    o.data.materials.append(mat)
    if bevel > 0:
        m = o.modifiers.new('bev', 'BEVEL')
        m.width = bevel
        m.segments = 2
        m.limit_method = 'ANGLE'
        m.angle_limit = math.radians(35)
        C.apply_mod(o, 'bev')
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.ops.object.shade_smooth()
    return o


def base_profile():
    return [(0, 0), (.37, 0), (.39, .015), (.395, .04), (.38, .06), (.33, .075), (.34, .09), (.31, .105), (.28, .115)]


def sphere(name, loc, r, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=32, ring_count=16)
    o = bpy.context.object
    o.name = name
    o.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    return o


def cut(obj, cutters):
    C.boolean_cut(obj, cutters)
    for c in cutters:
        bpy.data.objects.remove(c, do_unlink=True)


def cutter(loc, dims, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = (dims[0] / 2, dims[1] / 2, dims[2] / 2)
    bpy.ops.object.transform_apply(scale=True)
    return o


def build_pawn(mat):
    p = base_profile() + bez((.28, .115), (.14, .17), (.12, .27), (.12, .34), 8) + [(.19, .35), (.205, .37), (.19, .395), (.125, .405)]
    p += arc(0, .52, .165, -45, 90, 12)
    p[-1] = (0, p[-1][1])
    lathe('pawn', p, mat)


def build_rook(mat):
    p = base_profile() + bez((.28, .115), (.2, .16), (.2, .35), (.21, .55), 10) + [(.27, .575), (.31, .6), (.315, .635), (.30, .65), (.315, .66), (.315, .745), (.255, .745), (.255, .70), (.0, .70)]
    lathe('rook', p, mat)
    for i in range(6):
        a = i * math.tau / 6 + .26
        o = C.box('mer', .25, .315, -.08, .08, .735, .83, bevel=.012, mat=mat)
        o.rotation_euler.z = a
        bpy.ops.object.select_all(action='DESELECT')


def build_bishop(mat):
    p = base_profile() + bez((.28, .115), (.15, .17), (.13, .3), (.13, .5), 10) + [(.2, .515), (.21, .54), (.2, .565), (.13, .58)]
    p += bez((.13, .58), (.2, .64), (.23, .72), (.17, .8), 8) + bez((.17, .8), (.13, .87), (.07, .92), (.04, .955), 8) + [(.05, .96), (.0, .98)]
    # finial ball
    p = p[:-2] + arc(0, .985, .05, -90, 90, 8)
    p[-1] = (0, p[-1][1])
    o = lathe('bishop', p, mat)
    cut(o, [cutter((.06, 0, .78), (.2, .7, .045), (0, math.radians(-42), 0))])
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.ops.object.shade_smooth()


def build_queen(mat):
    p = base_profile() + bez((.28, .115), (.15, .17), (.13, .4), (.14, .66), 10) + [(.21, .675), (.225, .70), (.21, .725), (.15, .74)]
    p += bez((.15, .74), (.19, .82), (.30, .88), (.32, .97), 10) + [(.32, 1.0), (.26, 1.01), (.2, .97), (.0, .96)]
    o = lathe('queen', p, mat)
    for i in range(9):
        a = i / 9 * math.tau
        sphere('bead', (.30 * math.cos(a), .30 * math.sin(a), 1.02), .045, mat)
    sphere('orb', (0, 0, 1.02), .075, mat)


def build_king(mat):
    p = base_profile() + bez((.28, .115), (.15, .17), (.13, .4), (.14, .70), 10) + [(.22, .715), (.235, .74), (.22, .765), (.16, .78)]
    p += bez((.16, .78), (.2, .88), (.28, .93), (.29, 1.02), 10) + [(.285, 1.05), (.2, 1.075), (.0, 1.09)]
    lathe('king', p, mat)
    C.box('crossv', -.04, .04, -.04, .04, 1.07, 1.35, bevel=.012, mat=mat)
    C.box('crossh', -.115, .115, -.034, .034, 1.2, 1.28, bevel=.012, mat=mat)


def build_knight(mat, eyemat):
    p = base_profile()[:-2] + [(.33, .105), (.31, .125), (0, .125)]
    lathe('plinth', p, mat)
    poly = [(.29, .12), (.31, .26), (.28, .38), (.34, .47), (.29, .55), (.33, .65), (.26, .71), (.27, .79), (.2, .84), (.19, .97), (.11, .90),
            (.06, .99), (.01, .88), (-.08, .85), (-.19, .77), (-.31, .64), (-.36, .57), (-.375, .51), (-.35, .45), (-.27, .44), (-.19, .49),
            (-.12, .42), (-.14, .31), (-.22, .22), (-.29, .125)]
    me = bpy.data.meshes.new('kn')
    bm = bmesh.new()
    vs = [bm.verts.new((x, -.15, z)) for x, z in poly]
    bm.faces.new(vs)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new('knight', me)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    o.data.materials.append(mat)
    s = o.modifiers.new('sol', 'SOLIDIFY')
    s.thickness = .30
    s.offset = 0
    C.apply_mod(o, 'sol')
    # taper the width towards the muzzle and the ears
    for v in o.data.vertices:
        v.co.y *= kn_half(v.co.x, v.co.z) / .15
    b = o.modifiers.new('bev', 'BEVEL')
    b.width = .04
    b.segments = 4
    b.limit_method = 'ANGLE'
    b.angle_limit = math.radians(30)
    C.apply_mod(o, 'bev')
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.ops.object.shade_smooth()
    sm = o.modifiers.new('sub', 'SUBSURF')
    sm.levels = 1
    sm.render_levels = 1
    C.apply_mod(o, 'sub')
    for sy in (-1, 1):
        e = sphere('eye', (-.13, sy * kn_half(-.13, .66) * .98, .66), .04, eyemat)
        e.scale = (1, .6, 1)


def kn_half(x, z):
    t = min(1.0, max(0.0, (-x) / .38))
    h = .15 * (1 - .45 * t * t)
    if z > .86:
        h *= max(.35, 1 - (z - .86) * 3)
    return h


def piece_material(style, white):
    lb, db = STY[style]
    col = C.hexc(lb if white else db)
    if style == 'medieval' and white:
        col = C.hexc('#B9AE92')
    if style == 'staunton':
        return C.principled('m', col, rough=.34 if white else .26, coat=.35, spec=.5)
    if style == 'metallic':
        return C.principled('m', col, rough=.22, metallic=1.0, spec=.6)
    if style == 'crystal':
        col = C.hexc('#8FCBF0') if white else col
        m = C.principled('m', col, rough=.04, spec=.7, Transmission_Weight=.95, IOR=1.45)
        return m
    if style == 'medieval':
        m = C.principled('m', col, rough=.7 if white else .45)
        nt = m.node_tree
        nz = nt.nodes.new('ShaderNodeTexNoise')
        nz.inputs['Scale'].default_value = 40
        nz.inputs['Detail'].default_value = 8
        bump = nt.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = .9
        bump.inputs['Distance'].default_value = .02
        nt.links.new(nz.outputs['Fac'], bump.inputs['Height'])
        nt.links.new(bump.outputs['Normal'], nt.nodes['Principled BSDF'].inputs['Normal'])
        return m
    if style == 'wooden':
        return mat_wave('m', col, C.hexc('#4A2810' if not white else '#D4A55E'), rings=True, rough=.3, coat=.5, freq=9)
    if style == 'marble':
        if white:
            return mat_wave('m', C.hexc('#F4F2EE'), C.hexc('#A9A9B8'), rings=False, rough=.12, coat=.6, freq=1.1, thin=True)
        return mat_wave('m', C.hexc('#17171D'), C.hexc('#9C8F6E'), rings=False, rough=.1, coat=.6, freq=1.1, thin=True)


def mat_wave(name, c1, c2, rings, rough, coat, freq, thin=False):
    m = C.principled(name, c1, rough=rough, coat=coat)
    nt = m.node_tree
    n, l = nt.nodes, nt.links
    tc = n.new('ShaderNodeTexCoord')
    w = n.new('ShaderNodeTexWave')
    w.wave_type = 'RINGS' if rings else 'BANDS'
    if rings:
        w.rings_direction = 'Z'
    else:
        w.bands_direction = 'DIAGONAL'
    w.inputs['Scale'].default_value = freq
    w.inputs['Distortion'].default_value = 3.0 if rings else 6.0
    w.inputs['Detail'].default_value = 4.0
    w.inputs['Detail Scale'].default_value = 1.6
    l.new(tc.outputs['Object'], w.inputs['Vector'])
    cr = n.new('ShaderNodeValToRGB')
    if thin:
        cr.color_ramp.elements[0].position = .0
        cr.color_ramp.elements[1].position = .12
        cr.color_ramp.elements[0].color = (*c2, 1)
        cr.color_ramp.elements[1].color = (*c1, 1)
        # invert so veins are thin: use abs-like via map range
        inv = n.new('ShaderNodeMath')
        inv.operation = 'PINGPONG'
        inv.inputs[1].default_value = .5
        l.new(w.outputs['Fac'], inv.inputs[0])
        l.new(inv.outputs['Value'], cr.inputs['Fac'])
        cr.color_ramp.elements[1].position = .035
    else:
        cr.color_ramp.elements[0].color = (*c1, 1)
        cr.color_ramp.elements[1].color = (*c2, 1)
        cr.color_ramp.elements[0].position = .25
        cr.color_ramp.elements[1].position = .75
        l.new(w.outputs['Fac'], cr.inputs['Fac'])
    l.new(cr.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
    return m


def scene(style, white):
    C.reset()
    sc = C.setup_render(256, 320, samples=56)
    sc.cycles.max_bounces = 10 if style == 'crystal' else 6
    C.world((.85, .88, 1.0), .42)
    C.sun((.55, .7, -.85), 2.3, .12, (1.0, .96, .9))
    # soft fill from right-front, low rim from back
    bpy.ops.object.light_add(type='AREA', location=(2.5, -2.5, 1.2))
    f = bpy.context.object
    f.data.energy = 80
    f.data.size = 3
    f.rotation_euler = (math.radians(75), 0, math.radians(40))
    bpy.ops.object.light_add(type='AREA', location=(-1, 3, 2))
    r = bpy.context.object
    r.data.energy = 60
    r.data.size = 2
    r.rotation_euler = (math.radians(-60), 0, math.radians(-20))
    tz = .6 / math.cos(EL)
    T = Vector((0, 0, tz))
    d = Vector((0, -math.cos(EL), math.sin(EL)))
    cam_loc = T + d * 10
    bpy.ops.object.camera_add(location=cam_loc)
    cam = bpy.context.object
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 1.6
    cam.data.clip_start = .1
    cam.data.clip_end = 40
    sc.camera = cam


for style in STYLES:
    for white in (True, False):
        for t in TYPES:
            if ONLY and t not in ONLY:
                continue
            scene(style, white)
            mat = piece_material(style, white)
            if t == 'knight':
                eye = C.principled('eye', (.02, .02, .02), rough=.2) if white else C.principled('eye', (.9, .85, .7), rough=.2)
                build_knight(mat, eye)
            else:
                globals()['build_' + t](mat)
            path = os.path.join(OUT, '%s_%s_%s.png' % (style, 'w' if white else 'b', t))
            sc = bpy.context.scene
            os.makedirs(OUT, exist_ok=True)
            sc.render.filepath = path
            bpy.ops.render.render(write_still=True)
            print('RENDERED', path)
