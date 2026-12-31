"""Naval Battle ships, top-down (Blender -b --python strategy2_ships.py -- <outdir>).
1 cell = 96 px. Horizontal sprites, bow toward +X. Canvas = len*96 x 96 (hull beam <= ~66 px, rest is shadow/wake margin).
Original procedural geometry (hull outline extrusion, cylinders, boxes). No third-party assets."""
import bpy, bmesh, math, sys, os
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as C

OUT = sys.argv[sys.argv.index('--') + 1]
CELL = 96
SS = 2

def mats():
    M = {}
    M['hull'] = C.principled('hull', C.hexc('#566472'), rough=0.45, metallic=0.35)
    M['deck'] = C.principled('deck', C.hexc('#8693A0'), rough=0.6, metallic=0.15)
    M['dark'] = C.principled('dark', C.hexc('#2C333C'), rough=0.5, metallic=0.4)
    M['red'] = C.principled('red', C.hexc('#B3342C'), rough=0.5)
    M['white'] = C.principled('white', C.hexc('#E9EDF0'), rough=0.5)
    M['sub'] = C.principled('sub', C.hexc('#38424E'), rough=0.38, metallic=0.5)
    M['wood'] = C.principled('wood', C.hexc('#9C7A4E'), rough=0.7)
    M['flight'] = C.principled('flight', C.hexc('#6F7882'), rough=0.6, metallic=0.2)
    M['yellow'] = C.principled('yellow', C.hexc('#E2B73A'), rough=0.5)
    return M

def outline_hull(length, beam, bow_frac, stern_round, mat, z0=-0.10, z1=0.0, taper=0.78, name='hull', pointy=1.0):
    """Hull from top-down outline; bow at +x. Returns object."""
    L = length
    pts = []
    n = 40
    hb = beam / 2
    for i in range(n + 1):
        t = i / n               # 0 stern .. 1 bow
        x = -L / 2 + t * L
        # half width profile: stern rounded, mid full, bow pointed
        if t < stern_round:
            u = t / stern_round
            w = hb * (0.72 + 0.28 * math.sin(u * math.pi / 2))
        elif t > 1 - bow_frac:
            u = (t - (1 - bow_frac)) / bow_frac
            w = hb * (1 - u ** (1.6 / pointy)) ** 0.62 if u < 1 else 0
        else:
            w = hb
        pts.append((x, w))
    top = [(x, w) for x, w in pts] + [(x, -w) for x, w in reversed(pts[:-1])]
    bm = bmesh.new()
    vt = [bm.verts.new((x, y, z1)) for x, y in top]
    vb = [bm.verts.new((x * 1.0, y * taper, z0)) for x, y in top]
    nn = len(vt)
    bm.faces.new(vt)
    bm.faces.new(list(reversed(vb)))
    for i in range(nn):
        j = (i + 1) % nn
        bm.faces.new((vt[i], vb[i], vb[j], vt[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(mat)
    bpy.context.view_layer.objects.active = o
    m = o.modifiers.new('b', 'BEVEL'); m.width = 0.012; m.segments = 2
    C.apply_mod(o, 'b')
    bpy.ops.object.shade_smooth()
    return o

def deck_plate(length, beam, bow_frac, stern_round, mat, inset=0.92, z=0.0, h=0.015, pointy=1.0):
    return outline_hull(length * inset, beam * inset * 0.92, bow_frac * 1.0, stern_round, mat, z0=z, z1=z + h, taper=1.0, name='deckp', pointy=pointy)

def turret(x, y, s, mats_, dirn=1, barrels=2, blen=0.34):
    C.cylinder('tur', x, y, 0.0, 0.07 * s, 0.085 * s, mats_['dark'], verts=32)
    C.box('tcap', x - 0.075 * s, x + 0.075 * s, y - 0.065 * s, y + 0.065 * s, 0.05 * s, 0.10 * s, 0.02 * s, mats_['hull'])
    for k in range(barrels):
        off = (k - (barrels - 1) / 2) * 0.05 * s
        bx0 = x + 0.04 * s * dirn
        bx1 = bx0 + blen * s * dirn
        C.box('bar', min(bx0, bx1), max(bx0, bx1), y + off - 0.012 * s, y + off + 0.012 * s, 0.065 * s, 0.09 * s, 0.006, mats_['dark'])

def funnel(x, y, rx, ry, h, mat, cap=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=1, depth=h, location=(x, y, h / 2))
    o = bpy.context.object; o.scale = (rx, ry, 1); bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(mat); bpy.ops.object.shade_smooth()
    if cap:
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=1, depth=0.02, location=(x, y, h + 0.01))
        c = bpy.context.object; c.scale = (rx * 0.92, ry * 0.92, 1); bpy.ops.object.transform_apply(scale=True)
        c.data.materials.append(cap)

def rail_line(x0, x1, y, mat, z=0.035):
    C.box('rail', x0, x1, y - 0.004, y + 0.004, 0.0, z, 0.0, mat)

def waterline_stripe(L, beam, mat):
    pass

def build(kind, M):
    if kind == 'carrier':
        L, B = 4.84, 0.80
        outline_hull(L, B * 0.86, 0.12, 0.10, M['hull'])
        # flight deck (overhangs)
        fd = outline_hull(L * 0.97, B * 1.02, 0.10, 0.06, M['deck'], z0=0.0, z1=0.05, taper=0.92, name='fd', pointy=0.6)
        # deck markings
        C.box('cl', -L * 0.40, L * 0.38, -0.009, 0.009, 0.05, 0.056, 0, M['white'])
        for k in range(9):
            C.box('dash', -L * 0.40 + k * 0.50, -L * 0.40 + k * 0.50 + 0.22, -0.01, 0.01, 0.05, 0.058, 0, M['white'])
        C.box('ang', -L * 0.30, L * 0.30, 0.17, 0.185, 0.05, 0.056, 0, M['yellow'])
        # island on starboard (y negative = right when bow +x seen from above? keep y+)
        C.box('isl', -0.30, 0.40, 0.30, 0.46, 0.05, 0.26, 0.02, M['hull'])
        C.box('isl2', -0.10, 0.28, 0.32, 0.44, 0.26, 0.36, 0.015, M['dark'])
        C.cylinder('radar', 0.05, 0.38, 0.36, 0.44, 0.01, M['dark'], verts=12)
        C.box('mast', 0.10, 0.12, 0.37, 0.39, 0.36, 0.55, 0, M['dark'])
        # parked aircraft
        for ax, ay in [(-1.7, -0.22), (-1.35, -0.26), (-1.0, -0.22), (1.3, -0.24)]:
            C.box('fus', ax - 0.12, ax + 0.12, ay - 0.018, ay + 0.018, 0.05, 0.075, 0.01, M['flight'])
            C.box('wing', ax - 0.03, ax + 0.03, ay - 0.13, ay + 0.13, 0.05, 0.062, 0.006, M['flight'])
            C.box('tail', ax - 0.12, ax - 0.09, ay - 0.05, ay + 0.05, 0.05, 0.06, 0.004, M['flight'])
    elif kind == 'battleship':
        L, B = 3.84, 0.70
        outline_hull(L, B, 0.16, 0.09, M['hull'])
        deck_plate(L, B, 0.16, 0.09, M['deck'], z=0.0, h=0.03)
        turret(1.25, 0, 1.4, M, 1, 3, 0.36)
        turret(0.78, 0, 1.4, M, 1, 3, 0.36)
        turret(-1.15, 0, 1.4, M, -1, 3, 0.36)
        C.box('br', -0.12, 0.30, -0.13, 0.13, 0.03, 0.20, 0.02, M['hull'])
        C.box('br2', -0.05, 0.20, -0.09, 0.09, 0.20, 0.30, 0.015, M['dark'])
        C.box('mast', 0.05, 0.08, -0.015, 0.015, 0.30, 0.52, 0, M['dark'])
        funnel(-0.42, 0, 0.13, 0.09, 0.16, M['hull'], M['dark'])
        funnel(-0.68, 0, 0.12, 0.08, 0.14, M['hull'], M['dark'])
        for sx in (-0.2, 0.2):
            C.cylinder('aa', 0.45, sx, 0.03, 0.08, 0.03, M['dark'], 16)
            C.cylinder('aa', -0.8, sx, 0.03, 0.08, 0.03, M['dark'], 16)
        rail_line(-L * 0.38, L * 0.36, 0.30, M['white'])
        rail_line(-L * 0.38, L * 0.36, -0.30, M['white'])
    elif kind == 'cruiser':
        L, B = 2.88, 0.60
        outline_hull(L, B, 0.18, 0.10, M['hull'])
        deck_plate(L, B, 0.18, 0.10, M['deck'], z=0.0, h=0.03)
        turret(0.82, 0, 1.15, M, 1, 2, 0.32)
        turret(-0.85, 0, 1.15, M, -1, 2, 0.32)
        C.box('br', -0.10, 0.25, -0.11, 0.11, 0.03, 0.17, 0.02, M['hull'])
        C.box('br2', -0.03, 0.17, -0.075, 0.075, 0.17, 0.25, 0.012, M['dark'])
        funnel(-0.30, 0, 0.11, 0.075, 0.14, M['hull'], M['dark'])
        funnel(-0.55, 0, 0.10, 0.07, 0.12, M['hull'], M['dark'])
        C.box('mast', 0.04, 0.06, -0.01, 0.01, 0.25, 0.42, 0, M['dark'])
        rail_line(-L * 0.38, L * 0.36, 0.25, M['white'])
        rail_line(-L * 0.38, L * 0.36, -0.25, M['white'])
    elif kind == 'submarine':
        L, B = 2.88, 0.46
        h = outline_hull(L, B, 0.30, 0.34, M['sub'], z0=-0.14, z1=0.08, taper=0.85, pointy=0.7)
        # casing/deck strip
        C.box('casing', -L * 0.40, L * 0.30, -0.06, 0.06, 0.07, 0.095, 0.02, M['dark'])
        # conning tower
        C.box('sail', -0.18, 0.28, -0.08, 0.08, 0.08, 0.26, 0.04, M['sub'])
        C.cylinder('peri', 0.15, 0, 0.26, 0.36, 0.012, M['dark'], 12)
        C.box('hatch', -0.10, 0.08, -0.05, 0.05, 0.26, 0.285, 0.01, M['dark'])
        for sx in (-0.25, 0.25):
            C.box('fin', 0.78, 0.98, sx - 0.002 if False else sx * 0.5 - 0.1, sx * 0.5 + 0.1, 0.05, 0.065, 0.004, M['dark'])
            C.box('rud', -L * 0.5 + 0.05, -L * 0.5 + 0.30, sx * 0.8 - 0.1, sx * 0.8 + 0.1, 0.0, 0.015, 0.004, M['dark'])
        C.box('stripe', -L * 0.45, L * 0.2, -0.004, 0.004, 0.095, 0.1, 0, M['red'])
    elif kind == 'destroyer':
        L, B = 1.90, 0.50
        outline_hull(L, B, 0.26, 0.10, M['hull'], pointy=1.2)
        deck_plate(L, B, 0.26, 0.10, M['deck'], z=0.0, h=0.03, pointy=1.2)
        turret(0.55, 0, 0.95, M, 1, 1, 0.26)
        turret(-0.55, 0, 0.8, M, -1, 1, 0.22)
        C.box('br', -0.05, 0.20, -0.09, 0.09, 0.03, 0.14, 0.015, M['hull'])
        C.box('br2', 0.0, 0.14, -0.06, 0.06, 0.14, 0.20, 0.01, M['dark'])
        funnel(-0.18, 0, 0.09, 0.06, 0.12, M['hull'], M['dark'])
        funnel(-0.36, 0, 0.08, 0.055, 0.10, M['hull'], M['dark'])
        C.box('tt', 0.22, 0.42, -0.07, 0.07, 0.03, 0.06, 0.01, M['dark'])
        C.box('mast', 0.04, 0.055, -0.008, 0.008, 0.20, 0.34, 0, M['dark'])
    return L

def go(kind, state=None):
    C.reset()
    sc = C.setup_render(1, 1, samples=48, ss=1)
    M = mats()
    L = build(kind, M)
    cells = {'carrier': 5, 'battleship': 4, 'cruiser': 3, 'submarine': 3, 'destroyer': 2}[kind]
    W, H = cells * CELL, CELL
    sc.render.resolution_x = W * SS; sc.render.resolution_y = H * SS
    C.world((0.8, 0.88, 1.0), 0.38)
    C.sun((0.45, -0.5, -0.9), 3.2, 0.12)
    C.ortho_cam(cells, loc=(0, 0, 20))
    # camera ortho scale is the larger dimension (width) = cells units
    C.shadow_catcher(60, -0.20)
    C.render(os.path.join(OUT, kind + '_h.png'), ss=SS, size=(W, H))

for k in ['carrier', 'battleship', 'cruiser', 'submarine', 'destroyer']:
    go(k)
