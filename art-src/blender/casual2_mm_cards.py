"""Memory Match 2: Blender card renders. Glossy plastic card slab (3.0 x 3.9 BU, 200 px/BU texture, 300x390 render, 100 px/BU in frame).
Run: Blender -b --python casual2_mm_cards.py -- <scratch_dir>   (needs casual2_mm_tex.py output in <scratch>/mm)
Writes <scratch>/mm/r_<kind>_<angle>.png (300x390 RGBA): kind = back_<coll> | blank ; angle = rotation about the vertical axis (0,20,40,60,80,90)."""
import bpy, bmesh, math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as C
from mathutils import Vector

SCR = sys.argv[sys.argv.index('--') + 1]
CW, CH = 300, 390
CARD_W, CARD_H, CARD_R, CARD_T = 3.0, 3.9, 0.36, 0.16
KINDS = ['back_animals', 'back_fresh', 'back_space', 'back_vehicles', 'blank']
ANGLES = [0, 20, 40, 60, 80, 90]


def rounded_slab(w, h, r, t, seg=8):
    pts = []
    for ci, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for k in range(seg + 1):
            a = math.radians(ci * 90 + k * 90 / seg)
            pts.append((sx * (w / 2 - r) + 0 if False else (sx * (w / 2 - r) + math.cos(a) * r * 1.0), sy * (h / 2 - r) + math.sin(a) * r))
    # recompute with correct corner centres/angles
    pts = []
    centres = [((w / 2 - r), (h / 2 - r), 0), (-(w / 2 - r), (h / 2 - r), 90), (-(w / 2 - r), -(h / 2 - r), 180), ((w / 2 - r), -(h / 2 - r), 270)]
    for cx, cy, a0 in centres:
        for k in range(seg + 1):
            a = math.radians(a0 + k * 90 / seg)
            pts.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
    me = bpy.data.meshes.new('slab')
    ob = bpy.data.objects.new('slab', me)
    bpy.context.collection.objects.link(ob)
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, -t / 2)) for x, y in pts]
    f = bm.faces.new(vs)
    res = bmesh.ops.extrude_face_region(bm, geom=[f])
    vv = [v for v in res['geom'] if isinstance(v, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=vv, vec=(0, 0, t))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bev = ob.modifiers.new('bev', 'BEVEL')
    bev.width = 0.05
    bev.segments = 4
    bev.limit_method = 'ANGLE'
    bev.angle_limit = math.radians(40)
    C.apply_mod(ob, 'bev')
    bpy.ops.object.shade_smooth()
    return ob


def card_material(texpath):
    m = bpy.data.materials.new('card')
    m.use_nodes = True
    nt = m.node_tree
    n, l = nt.nodes, nt.links
    b = n['Principled BSDF']
    tc = n.new('ShaderNodeTexCoord')
    add = n.new('ShaderNodeVectorMath')
    add.operation = 'ADD'
    add.inputs[1].default_value = (CARD_W / 2, CARD_H / 2, 0)
    mul = n.new('ShaderNodeVectorMath')
    mul.operation = 'MULTIPLY'
    mul.inputs[1].default_value = (1 / CARD_W, 1 / CARD_H, 1)
    l.new(tc.outputs['Object'], add.inputs[0])
    l.new(add.outputs[0], mul.inputs[0])
    im = n.new('ShaderNodeTexImage')
    im.image = bpy.data.images.load(texpath)
    im.interpolation = 'Cubic'
    im.extension = 'EXTEND'
    l.new(mul.outputs[0], im.inputs['Vector'])
    # top/bottom faces use the texture, the rim (and bevel) a cream-white plastic with a dark keyline feel
    sep = n.new('ShaderNodeSeparateXYZ')
    l.new(tc.outputs['Normal'], sep.inputs[0])
    ab = n.new('ShaderNodeMath')
    ab.operation = 'ABSOLUTE'
    l.new(sep.outputs['Z'], ab.inputs[0])
    sm = n.new('ShaderNodeMapRange')
    sm.inputs['From Min'].default_value = 0.55
    sm.inputs['From Max'].default_value = 0.9
    l.new(ab.outputs[0], sm.inputs['Value'])
    mix = n.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.inputs['A'].default_value = (*C.hexc('F4EBD3'), 1)
    l.new(sm.outputs['Result'], mix.inputs['Factor'])
    l.new(im.outputs['Color'], mix.inputs['B'])
    l.new(mix.outputs['Result'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.34
    b.inputs['Coat Weight'].default_value = 0.8
    b.inputs['Coat Roughness'].default_value = 0.06
    return m


def render_one(kind, ang, out):
    C.new_scene(CW, CH, samples=48, ss=2)
    C.world((1.0, 0.98, 0.96), 0.55)
    C.sun((0.35, 0.55, -0.85), 1.5, 0.3, (1.0, 0.96, 0.9))
    tex = os.path.join(SCR, 'mm', 'tex_%s.png' % kind)
    ob = rounded_slab(CARD_W, CARD_H, CARD_R, CARD_T)
    ob.data.materials.append(card_material(tex))
    ob.rotation_euler = (0, -math.radians(ang), 0)
    # perspective camera: card height 3.9 BU fills the frame at the card plane (ang 0)
    D = 30.0
    bpy.ops.object.camera_add(location=(0, 0, D), rotation=(0, 0, 0))
    cam = bpy.context.object
    cam.data.type = 'PERSP'
    cam.data.sensor_fit = 'VERTICAL'
    cam.data.sensor_height = 24
    cam.data.angle_y = 2 * math.atan((CARD_H / 2) / (D - CARD_T / 2))
    cam.data.clip_start = 1
    cam.data.clip_end = 100
    bpy.context.scene.camera = cam
    C.render(out, ss=2, size=(CW, CH))


if __name__ == '__main__':
    os.makedirs(os.path.join(SCR, 'mm'), exist_ok=True)
    only = os.environ.get('ONLY')
    for k in KINDS:
        for ang in ANGLES:
            if os.environ.get('ANG') and int(os.environ['ANG']) != ang:
                continue
            if only and only != k:
                continue
            if k != 'blank' and ang == 90:
                continue
            render_one(k, ang, os.path.join(SCR, 'mm', 'r_%s_%d.png' % (k, ang)))
            print('done', k, ang, flush=True)
