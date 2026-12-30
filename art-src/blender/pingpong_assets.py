"""Ping pong sprites: table 1024x1792, net 1024x96, paddles 256x384 (red/blue), balls 96x96, shadows.
blender -b --python pingpong_assets.py [-- table net paddles balls shadows]"""
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.path.join(ROOT, 'multiarena-godot', 'assets', 'sprites', 'pingpong')
BL = os.path.join(ROOT, 'art-src', 'blend')
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
want = lambda k: (not argv) or (k in argv)

def lights(strength=3.0, angle=0.12, amb=0.45, fill=40):
    world((0.8, 0.86, 1.0), amb)
    sun((0.5, -0.5, -0.85), strength, angle)
    bpy.ops.object.light_add(type='AREA', location=(-3, 4, 7)); f = bpy.context.object
    f.data.energy = fill; f.data.size = 8; f.rotation_euler = (math.radians(-30), math.radians(-25), 0)

def fine_matte(name, color, rough=0.6, bump=0.25, scale=500, coat=0.0, tint=0.07):
    m = principled(name, color, rough, coat=coat)
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 4
    tc = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
    bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = bump; bm.inputs['Distance'].default_value = 0.005
    nt.links.new(n.outputs['Fac'], bm.inputs['Height']); nt.links.new(bm.outputs[0], b.inputs['Normal'])
    # subtle colour variation
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = tint
    mx.inputs['A'].default_value = (*color, 1)
    n2 = nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 1.3; n2.inputs['Detail'].default_value = 2
    nt.links.new(tc.outputs['Object'], n2.inputs['Vector'])
    nt.links.new(n2.outputs['Color'], mx.inputs['B']); nt.links.new(mx.outputs['Result'], b.inputs['Base Color'])
    return m

# ------------------------------------------------------------------ TABLE
def table():
    W, H = 1024, 1792
    wx = lambda p: (p - W / 2) / PX
    wy = lambda p: (H / 2 - p) / PX
    new_scene(W, H, samples=int(os.environ.get('SAMPLES', 64)), ss=int(os.environ.get('SS', 1)))
    lights(2.5, 0.2, 0.28, 0)
    ortho_cam(H / PX, loc=(0, 0, 20))
    edge = principled('edge', hexc('#0B2347'), 0.35, coat=0.6)
    surf = fine_matte('surface', hexc('#134795'), 0.6, 0.3, 420, coat=0.0)
    white = principled('lines', hexc('#F4F1E8'), 0.5)
    lip_m = principled('lip', hexc('#F6F2E7'), 0.35, coat=0.35)
    # thick body with rounded (bevelled) edge -> visible side thickness
    body = box('body', wx(0), wx(W), wy(H), wy(0), -0.9, 0.35, 0.34, edge, seg=10)
    ZS = 0.35
    sx0, sy0, sx1, sy1 = 56, 56, 968, 1736   # playing surface rect (inside raised lip)
    box('surface', wx(sx0), wx(sx1), wy(sy1), wy(sy0), ZS - 0.05, ZS + 0.01, 0.004, surf, seg=2)
    # raised white lip (frame, bevelled), inset 34..56
    L0 = 34
    for nm, a, b_, c, d in [('lipT', L0, W - L0, L0, sy0), ('lipB', L0, W - L0, sy1, H - L0), ('lipL', L0, sx0, sy0, sy1), ('lipR', sx1, W - L0, sy0, sy1)]:
        box(nm, wx(a), wx(b_), wy(d), wy(c), ZS - 0.02, ZS + 0.13, 0.045, lip_m, seg=4)
    # painted lines (flat, just above the surface)
    zl0, zl1 = ZS + 0.008, ZS + 0.0125
    lw = 12
    def line(nm, a, b_, c, d): box(nm, wx(a), wx(b_), wy(d), wy(c), zl0, zl1, 0, white)
    line('side_l', 70, 70 + lw, 70 + lw, 1722 - lw); line('side_r', 954 - lw, 954, 70 + lw, 1722 - lw)
    line('end_t', 70, 954, 70, 70 + lw); line('end_b', 70, 954, 1722 - lw, 1722)
    line('centre', 509, 515, 70 + lw, 1722 - lw)
    render(os.path.join(OUT, 'table.png'), ss=int(os.environ.get('SS', 1)), size=(W, H))
    save_blend(os.path.join(BL, 'pingpong_table.blend'))

# ------------------------------------------------------------------ NET
def net():
    W, H = 1024, 96
    new_scene(W, H, samples=96, ss=2)
    lights(3.0, 0.15, 0.6)
    th = math.radians(52)
    tgt = Vector((0, 0, 0.42)); dirv = Vector((0, -math.sin(th), math.cos(th)))
    ortho_cam(10.24, loc=tuple(tgt + dirv * 12), rot=(th, 0, 0))
    tape = principled('tape', hexc('#F7F3E8'), 0.55)
    post_m = principled('post', hexc('#2A2F3A'), 0.3, metallic=0.9)
    knob = principled('knob', hexc('#BFC5CF'), 0.25, metallic=1.0)
    # mesh plane (vertical, XZ), alpha grid
    NW, NH = 9.2, 0.80
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0.06 + NH / 2), rotation=(math.radians(90), 0, 0))
    p = bpy.context.object; p.scale = (NW, NH, 1)
    mat = bpy.data.materials.new('mesh'); mat.use_nodes = True; nt = mat.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['UV'], sep.inputs[0])
    def grid(axis_out, cells, thick):
        m1 = nt.nodes.new('ShaderNodeMath'); m1.operation = 'MULTIPLY'; m1.inputs[1].default_value = cells
        nt.links.new(sep.outputs[axis_out], m1.inputs[0])
        m2 = nt.nodes.new('ShaderNodeMath'); m2.operation = 'PINGPONG'; m2.inputs[1].default_value = 1.0
        nt.links.new(m1.outputs[0], m2.inputs[0])
        m3 = nt.nodes.new('ShaderNodeMath'); m3.operation = 'LESS_THAN'; m3.inputs[1].default_value = thick
        nt.links.new(m2.outputs[0], m3.inputs[0]); return m3
    gu = grid('X', NW * PX / 12 , 0.07); gv = grid('Y', NH * PX / 12, 0.07)
    mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'MAXIMUM'
    nt.links.new(gu.outputs[0], mx.inputs[0]); nt.links.new(gv.outputs[0], mx.inputs[1])
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    df = nt.nodes.new('ShaderNodeBsdfDiffuse'); df.inputs['Color'].default_value = (*hexc('#E9ECF2'), 1)
    ms = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(mx.outputs[0], ms.inputs[0])
    nt.links.new(tr.outputs[0], ms.inputs[1]); nt.links.new(df.outputs[0], ms.inputs[2])
    out = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(ms.outputs[0], out.inputs[0])
    p.data.materials.append(mat)
    # darker backing for contrast (very light tint) so mesh reads on any table colour
    # top tape + bottom cord
    box('tape_top', -NW / 2, NW / 2, -0.03, 0.03, 0.06 + NH - 0.02, 0.06 + NH + 0.085, 0.015, tape, seg=3)
    box('cord_bot', -NW / 2, NW / 2, -0.012, 0.012, 0.05, 0.075, 0.005, tape)
    # posts + clamps at both ends
    for sx in (-1, 1):
        x = sx * 4.82
        cylinder('post', x, 0, 0.0, 1.02, 0.07, post_m, 32)
        cylinder('knob', x, 0, 1.02, 1.07, 0.085, knob, 32)
        box('clamp', x - 0.16 + (0 if sx < 0 else 0.0), x + 0.16, -0.12, 0.12, 0.0, 0.2, 0.03, post_m)
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.075, depth=1.02, location=(x, 0, 0.51))
    render(os.path.join(OUT, 'net.png'), ss=2, size=(W, H))
    save_blend(os.path.join(BL, 'pingpong_net.blend'))

# ------------------------------------------------------------------ PADDLE
def paddle(name, rubber_hex, rubber_dark):
    W, H = 256, 384
    new_scene(W, H, samples=128, ss=3)
    lights(3.0, 0.12, 0.5)
    cx = 0.0
    wx = lambda p: (p - W / 2) / PX
    wy = lambda p: (H / 2 - p) / PX
    ortho_cam(H / PX, loc=(0, 0, 20))
    BX, BY, RX, RY = 128, 118, 93, 97     # blade centre/radii px
    wood = wood_material('wood_' + name, '#B98B52', '#E3C089', freq=6.0, rough=0.35, axis='Y', distort=1.5, band_scale=0.9)
    tape = principled('edge_tape', hexc('#12151C'), 0.55)
    rub = fine_matte('rubber_' + name, hexc(rubber_hex), 0.42, 0.9, 55, coat=0.25, tint=0.0)
    # pimpled rubber: voronoi dot bump
    nt = rub.node_tree; b = nt.nodes['Principled BSDF']
    vor = nt.nodes.new('ShaderNodeTexVoronoi'); vor.inputs['Scale'].default_value = 150
    vor.feature = 'DISTANCE_TO_EDGE' if False else 'F1'
    tcc = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tcc.outputs['Object'], vor.inputs['Vector'])
    inv = nt.nodes.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1.0
    nt.links.new(vor.outputs['Distance'], inv.inputs[1])
    bm2 = nt.nodes.new('ShaderNodeBump'); bm2.inputs['Strength'].default_value = 0.55; bm2.inputs['Distance'].default_value = 0.006
    nt.links.new(inv.outputs[0], bm2.inputs['Height']); nt.links.new(bm2.outputs[0], b.inputs['Normal'])
    cc = nt.nodes.new('ShaderNodeMix'); cc.data_type = 'RGBA'; cc.blend_type = 'MULTIPLY'; cc.inputs['Factor'].default_value = 0.5
    cc.inputs['A'].default_value = (*hexc(rubber_hex), 1)
    gr = nt.nodes.new('ShaderNodeValToRGB'); gr.color_ramp.elements[0].color = (*hexc(rubber_dark), 1); gr.color_ramp.elements[1].color = (1, 1, 1, 1)
    gr.color_ramp.elements[0].position = 0.15; gr.color_ramp.elements[1].position = 0.7
    nt.links.new(inv.outputs[0], gr.inputs['Fac']); nt.links.new(gr.outputs[0], cc.inputs['B']); nt.links.new(cc.outputs[0], b.inputs['Base Color'])
    def ell(nm, rx, ry, z0, z1, mat, bev=0.0):
        bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=1, depth=z1 - z0, location=(wx(BX), wy(BY), (z0 + z1) / 2))
        o = bpy.context.object; o.name = nm; o.scale = (rx / PX, ry / PX, 1); bpy.ops.object.transform_apply(scale=True)
        if bev:
            m = o.modifiers.new('b', 'BEVEL'); m.width = bev; m.segments = 4; apply_mod(o, 'b')
        o.data.materials.append(mat); bpy.ops.object.shade_smooth(); return o
    ell('wood', RX + 4, RY + 4, 0.0, 0.07, wood, 0.012)
    ell('tape', RX + 4, RY + 4, 0.02, 0.105, tape, 0.02)
    ell('rubber', RX - 3, RY - 3, 0.03, 0.14, rub, 0.03)
    # handle: flared polygon extrude
    import bmesh
    pts = [(-10, 205), (-12, 232), (-17, 262), (-20, 292), (-22, 322), (-19, 346), (-10, 357)]
    full = [(128 + x, y) for x, y in pts] + [(128 - x, y) for x, y in pts[::-1]]
    me = bpy.data.meshes.new('handle'); o = bpy.data.objects.new('handle', me); bpy.context.collection.objects.link(o)
    bm = bmesh.new()
    vs = [bm.verts.new((wx(x), wy(y), 0.0)) for x, y in full]
    f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in [e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)]: v.co.z += 0.15
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    bpy.context.view_layer.objects.active = o
    m = o.modifiers.new('b', 'BEVEL'); m.width = 0.04; m.segments = 5; apply_mod(o, 'b')
    o.data.materials.append(wood); bpy.ops.object.shade_smooth()
    # throat flare: small wedge joining blade to handle
    # end-cap in dark brown to hint at a pommel
    render(os.path.join(OUT, 'paddle_%s.png' % name), ss=3, size=(W, H))
    save_blend(os.path.join(BL, 'pingpong_paddle_%s.blend' % name))

# ------------------------------------------------------------------ BALL
def ball(name, hexcol):
    S = 96
    new_scene(S, S, samples=128, ss=3)
    lights(2.6, 0.12, 0.12)
    bpy.ops.object.light_add(type='AREA', location=(-1.6, 1.6, 3.2)); k = bpy.context.object
    k.data.energy = 90; k.data.shape = 'SQUARE'; k.data.size = 0.7
    k.rotation_euler = Vector((1.6, -1.6, -3.2)).normalized().to_track_quat('-Z', 'Y').to_euler()
    R = 0.43
    ortho_cam(0.98)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=R, segments=96, ring_count=48, location=(0, 0, R))
    o = bpy.context.object; bpy.ops.object.shade_smooth()
    m = principled('celluloid_' + name, hexc(hexcol), 0.28, coat=0.5, spec=0.5)
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Coat Roughness'].default_value = 0.08
    b.inputs['Subsurface Weight'].default_value = 0.35; b.inputs['Subsurface Radius'].default_value = (0.3, 0.2, 0.1)
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 240; n.inputs['Detail'].default_value = 3
    tc = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
    bm_ = nt.nodes.new('ShaderNodeBump'); bm_.inputs['Strength'].default_value = 0.04
    nt.links.new(n.outputs['Fac'], bm_.inputs['Height']); nt.links.new(bm_.outputs[0], b.inputs['Normal'])
    o.data.materials.append(m)
    render(os.path.join(OUT, 'ball_%s.png' % name), ss=3, size=(S, S))
    save_blend(os.path.join(BL, 'pingpong_ball_%s.blend' % name))

# ------------------------------------------------------------------ SHADOWS
def shadows():
    S = 96
    shadow_scene(144, 144, 1.47, ss=3, samples=96, angle=0.26, direction=(0.3, -0.3, -0.9))
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.43, segments=48, ring_count=24, location=(0, 0, 0.43 + 0.08))
    bpy.context.object.visible_camera = False
    p = os.path.join(OUT, 'ball_shadow.png'); render(p, ss=3, size=(144, 144)); finish_shadow(p, 0.5)
    # paddle shadow: simplified blade + handle at hover height (matches paddle sprite layout, 256x384)
    W, H = 256, 384
    shadow_scene(W, H, H / PX, ss=2, samples=96, angle=0.16)
    wx = lambda q: (q - W / 2) / PX
    wy = lambda q: (H / 2 - q) / PX
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=1, depth=0.1, location=(wx(128), wy(118), 0.22))
    o = bpy.context.object; o.scale = (97 / PX, 101 / PX, 1); o.visible_camera = False
    box('h', wx(128 - 21), wx(128 + 21), wy(355), wy(205), 0.18, 0.3, 0.03).visible_camera = False
    p = os.path.join(OUT, 'paddle_shadow.png'); render(p, ss=2, size=(W, H)); finish_shadow(p, 0.5)

if want('table'): table()
if want('net'): net()
if want('paddles'):
    paddle('red', '#BE2A20', '#4A0F0C'); paddle('blue', '#2459C9', '#0E2860')
if want('balls'):
    ball('white', '#F7F4EA'); ball('orange', '#F59A3A')
if want('shadows'): shadows()
