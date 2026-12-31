"""Shared helpers for the Snake Battle (snake2) sprite set. Run inside Blender -b."""
import bpy, bmesh, sys, os, math, random, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.path.join(ROOT, 'multiarena-godot', 'assets', 'sprites', 'snake2')
SAMPLES = int(os.environ.get('SAMPLES', 48))
SS = int(os.environ.get('SS', 2))

SKINS = [
    dict(id="crimson", primary="#D7263D", secondary="#FF8A3D", belly="#7A0F1E", glow="#FF6A3D", pattern="scales", head="dragon", eye="slit", eye_color="#FFD84A", tail="flame"),
    dict(id="ocean", primary="#1B9AAA", secondary="#7FE3F0", belly="#0B4F5B", glow="#5BE0F2", pattern="bands", head="round", eye="round", eye_color="#FFFFFF", tail="fin"),
    dict(id="neon", primary="#39FF14", secondary="#0B2E0B", belly="#0E5A0A", glow="#8CFF6A", pattern="diamond", head="viper", eye="glow", eye_color="#FF2D95", tail="point"),
    dict(id="golden", primary="#E8B923", secondary="#8A4B12", belly="#9A6A0C", glow="#FFE07A", pattern="spots", head="python", eye="round", eye_color="#2B1A05", tail="point"),
    dict(id="emerald", primary="#0FA968", secondary="#C9F5D9", belly="#06573A", glow="#4BF0A5", pattern="stripes", head="cobra", eye="slit", eye_color="#FFF27A", tail="point"),
    dict(id="frost", primary="#9FD8FF", secondary="#FFFFFF", belly="#4C86B8", glow="#D6F0FF", pattern="dots", head="frost", eye="wide", eye_color="#1A4E8A", tail="spade"),
    dict(id="shadow", primary="#2A2438", secondary="#7B5BD6", belly="#120F1B", glow="#9A7BFF", pattern="mist", head="shadow", eye="glow", eye_color="#C9A6FF", tail="rattle"),
    dict(id="rainbow", primary="#FF5CA8", secondary="#FFD23F", belly="#6A2A8A", glow="#FFFFFF", pattern="rainbow", head="runner", eye="wide", eye_color="#2B1A4A", tail="point"),
]

# ---------------------------------------------------------------- node helpers
def M(nt, op, *args):
    """Math node; args are sockets or floats. Returns the output socket."""
    n = nt.nodes.new('ShaderNodeMath'); n.operation = op
    for i, a in enumerate(args):
        if isinstance(a, (int, float)):
            n.inputs[i].default_value = a
        else:
            nt.links.new(a, n.inputs[i])
    return n.outputs[0]

def RANGE(nt, v, a, b, c=0.0, d=1.0, smooth=False):
    n = nt.nodes.new('ShaderNodeMapRange'); n.clamp = True
    if smooth: n.interpolation_type = 'SMOOTHSTEP'
    nt.links.new(v, n.inputs[0])
    n.inputs[1].default_value = a; n.inputs[2].default_value = b
    n.inputs[3].default_value = c; n.inputs[4].default_value = d
    return n.outputs[0]

def MIX(nt, fac, a, b):
    n = nt.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'
    if isinstance(fac, (int, float)): n.inputs['Factor'].default_value = fac
    else: nt.links.new(fac, n.inputs['Factor'])
    for key, v in (('A', a), ('B', b)):
        if isinstance(v, tuple): n.inputs[key].default_value = (*v, 1) if len(v) == 3 else v
        else: nt.links.new(v, n.inputs[key])
    return n.outputs['Result']

def tint(c, k):
    return tuple(min(1.0, max(0.0, v * k)) for v in c)

# ---------------------------------------------------------------- snake skin material
PERIOD = 0.28   # tile length along the body (BU) -> 56 px at 100 px/BU
WX = 0.18

def skin_material(sk, name=None, scale_bump=0.55):
    m = bpy.data.materials.new(name or ('skin_' + sk['id'])); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    pr, se, be, gl = hexc(sk['primary']), hexc(sk['secondary']), hexc(sk['belly']), hexc(sk['glow'])
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Object'], sep.inputs[0]); x, y = sep.outputs[0], sep.outputs[1]
    P = PERIOD
    xs = M(nt, 'DIVIDE', x, WX); ys = M(nt, 'DIVIDE', y, P)
    a = M(nt, 'ADD', xs, ys); c = M(nt, 'SUBTRACT', xs, ys)
    fa = M(nt, 'PINGPONG', M(nt, 'MULTIPLY', a, 2.0), 1.0)
    fc = M(nt, 'PINGPONG', M(nt, 'MULTIPLY', c, 2.0), 1.0)
    cell = M(nt, 'MINIMUM', fa, fc)
    sc_mask = RANGE(nt, cell, 0.0, 0.55, 0.0, 1.0, True)           # 0 at scale seams, 1 on scale face
    hi = RANGE(nt, cell, 0.35, 1.0)
    pat = sk['pattern']
    pm = None
    if pat == 'scales':
        pm = M(nt, 'MULTIPLY', hi, 0.45)
    elif pat == 'bands':
        tri = M(nt, 'PINGPONG', M(nt, 'MULTIPLY', y, 4.0 / P), 1.0)
        pm = RANGE(nt, tri, 0.35, 0.62)
    elif pat == 'diamond':
        d1 = M(nt, 'PINGPONG', M(nt, 'MULTIPLY', M(nt, 'ADD', M(nt, 'DIVIDE', x, 2 * WX), ys), 2.0), 1.0)
        d2 = M(nt, 'PINGPONG', M(nt, 'MULTIPLY', M(nt, 'SUBTRACT', M(nt, 'DIVIDE', x, 2 * WX), ys), 2.0), 1.0)
        pm = RANGE(nt, M(nt, 'MINIMUM', d1, d2), 0.40, 0.55)
    elif pat in ('spots', 'dots'):
        W = 2 * WX if pat == 'spots' else WX
        PP = P if pat == 'spots' else P / 2
        s = M(nt, 'MULTIPLY', M(nt, 'COSINE', M(nt, 'MULTIPLY', x, 2 * math.pi / W)), M(nt, 'COSINE', M(nt, 'MULTIPLY', y, 2 * math.pi / PP)))
        pm = RANGE(nt, s, 0.32, 0.5) if pat == 'spots' else RANGE(nt, s, 0.55, 0.7)
    elif pat == 'stripes':
        tri = M(nt, 'PINGPONG', M(nt, 'MULTIPLY', x, 2.0 / 0.17), 1.0)
        pm = M(nt, 'SUBTRACT', 1.0, RANGE(nt, tri, 0.14, 0.26))
    col = (*pr, 1)
    if pat == 'rainbow':
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        stops = ['#FF5CA8', '#FFD23F', '#7CFF6B', '#3DD6FF', '#9A6BFF', '#FF5CA8']
        ramp.color_ramp.elements[0].color = (*hexc(stops[0]), 1); ramp.color_ramp.elements[0].position = 0.0
        ramp.color_ramp.elements[1].color = (*hexc(stops[-1]), 1); ramp.color_ramp.elements[1].position = 1.0
        for i in range(1, 5):
            e = ramp.color_ramp.elements.new(i / 5); e.color = (*hexc(stops[i]), 1)
        nt.links.new(M(nt, 'FRACT', M(nt, 'ADD', ys, 0.0)), ramp.inputs['Fac'])
        col = ramp.outputs['Color']
    else:
        col = (*pr, 1)
    if pm is not None:
        col = MIX(nt, pm, col, (*se, 1))
    # darken the seams between scales, tint the scale face
    col = MIX(nt, M(nt, 'SUBTRACT', 1.0, sc_mask), col, MIX_DARK(nt, col))
    lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = 0.5
    face = RANGE(nt, lw.outputs['Facing'], 0.35, 0.92, 1.0, 0.0)
    col = MIX(nt, face, (*be, 1), col)
    nt.links.new(col, b.inputs['Base Color'])
    bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = scale_bump; bm.inputs['Distance'].default_value = 0.03
    nt.links.new(sc_mask, bm.inputs['Height']); nt.links.new(bm.outputs[0], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = 0.34
    b.inputs['Coat Weight'].default_value = 0.35; b.inputs['Coat Roughness'].default_value = 0.18
    if pat == 'mist' or sk['id'] in ('neon',):
        edge = M(nt, 'SUBTRACT', 1.0, RANGE(nt, cell, 0.0, 0.14)) if pat == 'mist' else None
        if edge is not None:
            b.inputs['Emission Color'].default_value = (*se, 1)
            nt.links.new(M(nt, 'MULTIPLY', edge, 1.6), b.inputs['Emission Strength'])
    return m

def MIX_DARK(nt, col):
    """col * 0.5 as a socket."""
    n = nt.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = 'MULTIPLY'
    n.inputs['Factor'].default_value = 1.0
    if isinstance(col, tuple): n.inputs['A'].default_value = col
    else: nt.links.new(col, n.inputs['A'])
    n.inputs['B'].default_value = (0.6, 0.6, 0.64, 1)
    return n.outputs['Result']

# ---------------------------------------------------------------- geometry helpers
def link(o):
    if o.name not in bpy.context.scene.collection.objects:
        bpy.context.scene.collection.objects.link(o)
    return o

def set_mat(o, mat):
    o.data.materials.clear(); o.data.materials.append(mat)

def ellipsoid(name, loc, scale, mat, rot=(0, 0, 0), seg=40, rings=24, smooth=True):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=1, location=loc)
    o = bpy.context.object; o.name = name; o.scale = scale; o.rotation_euler = rot
    if mat: o.data.materials.append(mat)
    if smooth: bpy.ops.object.shade_smooth()
    return o

def cone(name, loc, r0, r1, depth, mat, rot=(0, 0, 0), verts=24):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r0, radius2=r1, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.data.materials.append(mat); bpy.ops.object.shade_smooth(); return o

def lathe(name, profile, mat, axis='Y', seg=64, zscale=1.0, loc=(0, 0, 0)):
    """Solid of revolution about the Y axis; profile = [(y, r), ...] with r(first/last) allowed to be 0."""
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    rings = []
    for (yy, r) in profile:
        ring = []
        for i in range(seg):
            t = 2 * math.pi * i / seg
            ring.append(bm.verts.new((r * math.cos(t), yy, r * math.sin(t) * zscale)))
        rings.append(ring)
    for k in range(len(rings) - 1):
        for i in range(seg):
            j = (i + 1) % seg
            try: bm.faces.new((rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]))
            except ValueError: pass
    for ring in (rings[0], rings[-1]):
        try: bm.faces.new(ring)
        except ValueError: pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); link(o); o.location = loc
    o.data.materials.append(mat)
    for p in o.data.polygons: p.use_smooth = True
    return o

def metaball(name, elems, mat, threshold=0.55, res=0.01):
    """elems = [(type, (x,y,z), radius, (sx,sy,sz), stiffness)]."""
    mb = bpy.data.metaballs.new(name); mb.resolution = res; mb.render_resolution = res; mb.threshold = threshold
    for t, co, r, sz, st in elems:
        e = mb.elements.new(type=t); e.co = co; e.radius = r; e.stiffness = st
        e.size_x, e.size_y, e.size_z = sz
    o = bpy.data.objects.new(name, mb); link(o); mb.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.object
    for p in o.data.polygons: p.use_smooth = True
    return o

def poly_prism(name, pts, z0, z1, mat, bevel=0.0):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    vs = [bm.verts.new((px, py, z0)) for px, py in pts]
    f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    vv = [e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)]
    for v in vv: v.co.z = z1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); link(o); o.data.materials.append(mat)
    bpy.context.view_layer.objects.active = o
    if bevel > 0:
        md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = 3
        apply_mod(o, 'b')
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    bpy.ops.object.shade_smooth()
    return o

def emission(name, color, strength=4.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*color, 1); e.inputs[1].default_value = strength
    o = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0], o.inputs[0])
    return m

def lights(strength=3.0, amb=0.5, fill=30):
    world((0.82, 0.88, 1.0), amb)
    sun((0.45, -0.55, -0.85), strength, 0.18)
    bpy.ops.object.light_add(type='AREA', location=(-2, 3, 5)); f = bpy.context.object
    f.data.energy = fill; f.data.size = 5; f.rotation_euler = (math.radians(-30), math.radians(-20), 0)

def tilt_cam(scale, tilt_deg=0, dist=20, target=(0, 0, 0)):
    t = math.radians(tilt_deg)
    loc = (target[0], target[1] - dist * math.sin(t), target[2] + dist * math.cos(t))
    return ortho_cam(scale, loc=loc, rot=(t, 0, 0))

def montage(paths, out, direction='+append'):
    subprocess.check_call(['magick'] + paths + [direction, '-strip', out])
    for p in paths: os.remove(p)
