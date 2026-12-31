"""Air Hockey sprites: table (4 themes) 1024x1714, mallets 256x256 (8), pucks 128x128 (4), soft shadows.
Mapping: one game unit = 1024/356 = 2.8764 sprite px. Frame = ARENA(14,14,332,572) grown by 12 -> 356x596 units.
blender -b --python airhockey_assets.py [-- table mallets pucks]   then airhockey_post.py (holes, markings, trims)."""
import bpy, bmesh, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.path.join(ROOT, 'multiarena-godot', 'assets', 'sprites', 'airhockey')
RAW = os.path.join(ROOT, 'art-src', 'render', 'airhockey')
BL = os.path.join(ROOT, 'art-src', 'blend')
os.makedirs(RAW, exist_ok=True)
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
want = lambda k: (not argv) or (k in argv)

K = 1024.0 / 356.0            # sprite px per game unit
W, H = 1024, 1714
THEMES = {
    'classic':      dict(surf='#EAF3F7', rail='#1B2430', hi='#47566B', p1='#E5583B', p2='#2F7CC1', puck='#1B1F26', ring='#FFFFFF'),
    'neon':         dict(surf='#0E1230', rail='#10163A', hi='#27F0FF', p1='#FF3D6E', p2='#27C9FF', puck='#F2F6FF', ring='#FFE14D'),
    'galaxy':       dict(surf='#1A1245', rail='#2A1D6B', hi='#A99BFF', p1='#FF5C8A', p2='#38D6FF', puck='#FFFFFF', ring='#FFD76A'),
    'championship': dict(surf='#16233A', rail='#6E5624', hi='#F3D98B', p1='#E5383B', p2='#3B82F6', puck='#F5F1E6', ring='#C9A24A'),
}

def px(u):            # game units -> blender units (1 bu = 100 px)
    return u * K / PX

def lights():
    world((0.75, 0.82, 1.0), 0.35)
    sun((0.35, -0.55, -0.9), 1.5, 0.18)
    bpy.ops.object.light_add(type='AREA', location=(-2.5, 5.5, 9)); f = bpy.context.object
    f.data.energy = 120; f.data.size = 9; f.rotation_euler = (math.radians(-18), math.radians(-12), 0); f.visible_glossy = False

def poly_prism(name, pts, z0, z1, mat, bevel=0.0):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, z0)) for x, y in pts]
    f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    vv = [v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)]
    for v in vv: v.co.z = z1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    o.data.materials.append(mat)
    if bevel > 0:
        m = o.modifiers.new('bev', 'BEVEL'); m.width = bevel; m.segments = 4; m.limit_method = 'ANGLE'
        apply_mod(o, 'bev')
    bpy.ops.object.shade_smooth()
    return o

def rounded_rect(x0, y0, x1, y1, r, n=8):
    pts = []
    for cx, cy, a0 in [(x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180), (x1 - r, y0 + r, 270)]:
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n); pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts

def table(tid):
    t = THEMES[tid]
    new_scene(W, H, samples=int(os.environ.get('SAMPLES', 48)), ss=1)
    lights()
    ortho_cam(H / PX, loc=(0, 0, 20))
    cx, cy = W / 2.0, H / 2.0
    X = lambda p: (p - cx) / PX
    Y = lambda p: (cy - p) / PX
    rail_m = principled('rail', hexc(t['rail']), 0.28, metallic=0.55, coat=0.5)
    hi_m = principled('hi', hexc(t['hi']), 0.18, metallic=0.9)
    surf_m = principled('surf', hexc(t['surf']), 0.42, coat=0.15)
    dark = principled('dark', hexc('#05070B'), 0.8)
    # outer cabinet (rounded, thick) -> reads as a physical table edge
    outer = rounded_rect(X(2), Y(H - 2), X(W - 2), Y(2), 0.5, 8)
    poly_prism('body', outer, -0.5, 0.40, rail_m, bevel=0.10)
    # playfield polygon with 26-unit chamfered corners (matches AHParams.corner_segments)
    m = 34.5; c = 26 * K
    x0, x1, y0, y1 = m, W - m, m, H - m
    field = [(x0 + c, y0), (x1 - c, y0), (x1, y0 + c), (x1, y1 - c), (x1 - c, y1), (x0 + c, y1), (x0, y1 - c), (x0, y0 + c)]
    fld = [(X(a), Y(b)) for a, b in field]
    # cut the playfield out of the rail top, then lay the glossy surface lower
    cut = poly_prism('cut', fld, -0.2, 1.0, dark)
    body = bpy.data.objects['body']
    mod = body.modifiers.new('cut', 'BOOLEAN'); mod.operation = 'DIFFERENCE'; mod.solver = 'EXACT'; mod.object = cut
    apply_mod(body, 'cut'); bpy.data.objects.remove(cut, do_unlink=True)
    poly_prism('surface', fld, 0.10, 0.18, surf_m)
    # metal inner lip strip around the field (accent)
    inset = [(x0 - 9, y0 - 9), (x1 + 9, y0 - 9), (x1 + 9, y1 + 9), (x0 - 9, y1 + 9)]
    # goal notches: dark recess through the end rails, 116 units wide
    gw = 116 * K
    for top in (True, False):
        ya, yb = (0, m + 6) if top else (H - m - 6, H)
        box('goal', X(cx - gw / 2), X(cx + gw / 2), Y(yb), Y(ya), 0.0, 0.55, 0.02, dark, seg=2)
    # accent trim on the rail top (thin raised line following the field)
    outline = [(X(a - (1 if a < cx else -1) * 0), Y(b)) for a, b in field]
    render(os.path.join(RAW, 'table_%s.png' % tid), size=(W, H))

def mallet(tid, who):
    t = THEMES[tid]
    S = 256
    new_scene(S, S, samples=int(os.environ.get('SAMPLES', 96)), ss=2)
    world((0.85, 0.9, 1.0), 0.4); sun((0.4, -0.5, -0.85), 2.2, 0.15)
    bpy.ops.object.light_add(type='AREA', location=(-1.8, 1.8, 4)); k = bpy.context.object
    k.data.energy = 140; k.data.size = 1.2; k.rotation_euler = Vector((1.8, -1.8, -4)).normalized().to_track_quat('-Z', 'Y').to_euler()
    ortho_cam(2.56)
    col = hexc(t[who])
    r = 1.0   # 100 px = collision radius 27 units
    body = principled('body', col, 0.22, coat=0.85)
    rubber = principled('rubber', tuple(c * 0.22 for c in col), 0.75)
    metal = principled('metal', hexc('#C8CED8'), 0.22, metallic=1.0)
    cylinder('base', 0, 0, 0.0, 0.22, r, rubber, 96)
    cylinder('disc', 0, 0, 0.22, 0.30, r * 0.93, body, 96)
    # groove ring
    cylinder('groove', 0, 0, 0.30, 0.33, r * 0.70, rubber, 96)
    cylinder('plate', 0, 0, 0.33, 0.40, r * 0.66, body, 96)
    # handle: stem + domed knob
    cylinder('stem', 0, 0, 0.40, 0.70, r * 0.30, metal, 64)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r * 0.50, location=(0, 0, 0.78), segments=64, ring_count=32)
    kn = bpy.context.object; kn.scale = (1, 1, 0.62); kn.data.materials.append(body); bpy.ops.object.shade_smooth()
    for o in bpy.data.objects:
        if o.type == 'MESH':
            m = o.modifiers.new('bev', 'BEVEL'); m.width = 0.02; m.segments = 3
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.shade_smooth()
    render(os.path.join(RAW, 'mallet_%s_%s.png' % (tid, who)), ss=2, size=(S, S))

def puck(tid):
    t = THEMES[tid]
    S = 128
    new_scene(S, S, samples=int(os.environ.get('SAMPLES', 96)), ss=2)
    world((0.85, 0.9, 1.0), 0.4); sun((0.4, -0.5, -0.85), 2.2, 0.15)
    bpy.ops.object.light_add(type='AREA', location=(-1.8, 1.8, 4)); k = bpy.context.object
    k.data.energy = 120; k.data.size = 1.2; k.rotation_euler = Vector((1.8, -1.8, -4)).normalized().to_track_quat('-Z', 'Y').to_euler()
    ortho_cam(2.56)
    body = principled('puck', hexc(t['puck']), 0.28, coat=0.7)
    ring = principled('ring', hexc(t['ring']), 0.3, coat=0.6)
    cylinder('puck', 0, 0, 0, 0.30, 1.0, body, 96)
    cylinder('ring', 0, 0, 0.30, 0.33, 0.80, ring, 96)
    cylinder('inner', 0, 0, 0.33, 0.36, 0.66, body, 96)
    cylinder('dot', 0, 0, 0.36, 0.38, 0.30, ring, 64)
    for o in bpy.data.objects:
        if o.type == 'MESH':
            m = o.modifiers.new('bev', 'BEVEL'); m.width = 0.035; m.segments = 3
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.shade_smooth()
    render(os.path.join(RAW, 'puck_%s.png' % tid), ss=2, size=(S, S))

if want('table'):
    for tid in THEMES: table(tid)
if want('mallets'):
    for tid in THEMES:
        for who in ('p1', 'p2'): mallet(tid, who)
if want('pucks'):
    for tid in THEMES: puck(tid)
