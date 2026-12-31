"""Barrier Battle pawns + barriers (Blender -b --python strategy2_barrier.py -- <outdir>).
Pawns: 128x160 canvas, 100 px/unit, 30 deg elevation, base centre at pixel (64,128). Barriers: top-down, 256x48 canvas (horizontal), 212 px long body.
Original lathe/box geometry; no third-party assets."""
import bpy, bmesh, math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as C

OUT = sys.argv[sys.argv.index('--') + 1]
SS = 2

def lathe(name, pts, mat, bevel=0.0, steps=64):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vs = [bm.verts.new((max(r, 0.0), 0, z)) for r, z in pts]
    for a, b in zip(vs, vs[1:]):
        bm.edges.new((a, b))
    bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], cent=(0, 0, 0), axis=(0, 0, 1), angle=math.tau, steps=steps, use_merge=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    o.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    return o

def arc(cr, cz, R, a0, a1, n=12):
    return [(cr + R * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cz + R * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]

def pawn_scene(kind, color_hex):
    C.reset()
    sc = C.setup_render(128, 160, samples=64, ss=1)
    sc.render.resolution_x = 128 * SS; sc.render.resolution_y = 160 * SS
    body = C.principled('body', C.hexc(color_hex), rough=0.22, coat=1.0, spec=0.6)
    trim = C.principled('trim', C.hexc('#F4E3AE'), rough=0.25, metallic=0.9)
    dark = C.principled('dark', C.hexc('#1B1B22'), rough=0.4)
    if kind == 'round':
        # classic pawn: base disc, collar, tapered neck, ball head
        prof = [(0, 0.0), (0.33, 0.0), (0.35, 0.02), (0.35, 0.07)] + arc(0.0, 0.0, 0.0, 0, 0, 1)[:0]
        prof += [(0.30, 0.10), (0.20, 0.13), (0.19, 0.20), (0.15, 0.36), (0.13, 0.52), (0.17, 0.54), (0.24, 0.57), (0.24, 0.60), (0.17, 0.62), (0.12, 0.64)]
        head = arc(0, 0.82, 0.19, -100, 90, 18)
        prof += [(max(0.0, r), z) for r, z in head]
        lathe('pawn', prof, body, steps=72)
        lathe('ring', [(0.285, 0.085), (0.31, 0.09), (0.31, 0.115), (0.285, 0.12)], trim, steps=72)
        lathe('ring2', [(0.25, 0.575), (0.255, 0.575), (0.255, 0.598), (0.25, 0.598)], trim, steps=72)
    else:
        # cone pawn: wide base, conical body, collar ring and a faceted jewel
        prof = [(0, 0.0), (0.36, 0.0), (0.37, 0.025), (0.37, 0.08), (0.32, 0.12), (0.27, 0.16), (0.22, 0.30), (0.16, 0.52), (0.11, 0.70), (0.10, 0.76), (0.15, 0.78), (0.15, 0.82), (0.09, 0.84), (0.0, 0.84)]
        lathe('pawn', prof, body, steps=72)
        lathe('ring', [(0.355, 0.085), (0.385, 0.09), (0.385, 0.115), (0.355, 0.12)], trim, steps=72)
        lathe('ring2', [(0.15, 0.775), (0.162, 0.775), (0.162, 0.828), (0.15, 0.828)], trim, steps=72)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.11, location=(0, 0, 0.95))
        j = bpy.context.object; j.scale = (1, 1, 1.35); bpy.ops.object.transform_apply(scale=True)
        j.data.materials.append(C.principled('jewel', C.hexc('#FFE9A8'), rough=0.12, metallic=0.6))
    C.world((0.9, 0.93, 1.0), 0.6)
    C.sun((0.5, -0.45, -0.75), 3.4, 0.14)
    el = math.radians(30)
    d = 12
    bpy.ops.object.camera_add(location=(0, -d * math.cos(el), d * math.sin(el)), rotation=(math.pi / 2 - el, 0, 0))
    cam = bpy.context.object
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.6
    bpy.context.scene.camera = cam
    # shift so base centre lands at pixel (64,128) of 128x160 (canvas 1.28 x 1.6 units)
    cam.data.shift_y = -(0.5 - 128 / 160) * 0 + 0.0
    C.shadow_catcher(60, 0)
    return cam

el_ = math.radians(30)
def render_pawn(kind, hexcol, name):
    cam = pawn_scene(kind, hexcol)
    # image centre = look point. we want world origin at pixel y=128 (of 160): offset (128-80)/160 = 0.3 of height
    cam.data.shift_y = 0.3 / math.cos(0) * math.cos(el_)
    C.render(os.path.join(OUT, name), ss=SS, size=(128, 160))

render_pawn('round', '#F2554C', 'pawn_p1.png')
render_pawn('cone', '#3C8DF0', 'pawn_p2.png')

# ---------------- barriers ----------------
def barrier(name, face, edge, kind):
    C.reset()
    sc = C.setup_render(256, 48, samples=64, ss=1)
    sc.render.resolution_x = 256 * SS; sc.render.resolution_y = 48 * SS
    L = 2.12; Wd = 0.17; H = 0.13
    if kind == 'wood':
        faceM = C.wood_material('w', dark=edge, light=face, freq=40.0, rough=0.35, axis='X', seed=1.0, distort=3.0, band_scale=1.0)
    else:
        faceM = C.principled('face', C.hexc(face), rough=0.35, coat=0.4)
    edgeM = C.principled('edge', C.hexc(edge), rough=0.4)
    C.box('plank', -L / 2, L / 2, -Wd / 2, Wd / 2, 0.0, H, 0.04, faceM, seg=4)
    C.box('cap', -L / 2 + 0.04, L / 2 - 0.04, -Wd / 2 + 0.04, Wd / 2 - 0.04, H - 0.002, H + 0.018, 0.012, faceM, seg=2)
    # two inlaid end pegs
    for sx in (-1, 1):
        C.cylinder('peg', sx * (L / 2 - 0.22), 0, H, H + 0.03, 0.035, edgeM, verts=24)
    C.world((0.9, 0.93, 1.0), 0.55)
    C.sun((0.5, -0.5, -0.9), 3.4, 0.12)
    C.ortho_cam(2.56, loc=(0, 0, 20))
    C.shadow_catcher(60, -0.02)
    C.render(os.path.join(OUT, name), ss=SS, size=(256, 48))

barrier('wall_mint_h.png', '#F5E6B8', '#B9944A', 'lacquer')
barrier('wall_wood_h.png', '#4A2C16', '#0F0803', 'wood')
barrier('wall_slate_h.png', '#F0B24A', '#9A6A1E', 'lacquer')
