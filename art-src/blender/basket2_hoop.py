"""Hoop hardware renders (Blender): rim halves (orange/green), rim mount bracket, backboard slabs, support poles. 200 px/m, front view.
  blender -b --python basket2_hoop.py   -> scratch bb2/hoop_*.png (post: basket2_post.py)"""
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
TMP = '/private/tmp/claude-501/s/955192614905/scratchpad/bb2'
PPM = 200.0
def base(w, h, ortho, loc, rot, ss=3):
    new_scene(w, h, samples=64, ss=ss)
    world((0.88, 0.9, 1.0), 0.55)
    sun((0.45, 0.6, -0.7), 2.4, 0.15)
    bpy.ops.object.light_add(type='AREA', location=(-2.5, -3, 2.5)); k = bpy.context.object
    k.data.energy = 140; k.data.size = 3.0; k.rotation_euler = Vector((2.5, 3, -2.5)).normalized().to_track_quat('-Z', 'Y').to_euler()
    ortho_cam(ortho, loc=loc, rot=rot)
# ---------------- rim (two halves) ----------------
RIM_R = 0.2286; TUBE = 0.021
def arc_obj(name, a0, a1, mat, n=48):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = TUBE; cu.bevel_resolution = 6; cu.use_fill_caps = True
    sp = cu.splines.new('POLY'); sp.points.add(n)
    for i in range(n + 1):
        a = a0 + (a1 - a0) * i / n
        sp.points[i].co = (math.cos(a) * RIM_R, math.sin(a) * RIM_R, 0, 1)
    o = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(o); o.data.materials.append(mat); return o
ALPHA = math.radians(5.2)
def rim_scene(col, emit=0.0):
    W, H = 128, 40
    base(W, H, W / PPM, (0, -10 * math.cos(ALPHA), -10 * math.sin(ALPHA)), (math.pi / 2 + ALPHA, 0, 0))
    m = principled('rim', hexc(col), rough=0.28, metallic=0.55, coat=0.5)
    if emit: m.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (*hexc(col), 1); m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = emit
    return m, W, H
for name, col, emit in (('orange', '#FF5A1F', 0.0), ('green', '#39FF88', 0.8)):
    for half in ('back', 'front'):
        m, W, H = rim_scene(col, emit)
        if half == 'back': arc_obj('r', -0.03, math.pi + 0.03, m)       # y>0 : far side (behind the ball)
        else: arc_obj('r', math.pi - 0.03, 2 * math.pi + 0.03, m)       # y<0 : near side (in front of the ball)
        render(f'{TMP}/hoop_rim_{name}_{half}.png', ss=3, size=(W, H))
# ---------------- bracket / rim mount plate (front view) ----------------
for name, col, emit in (('orange', '#FF5A1F', 0.0), ('green', '#39FF88', 0.8)):
    W, H = 64, 48
    base(W, H, W / PPM, (0, -10, 0), (math.pi / 2, 0, 0))
    m = principled('br', hexc(col), rough=0.3, metallic=0.5, coat=0.4)
    steel = principled('st', hexc('#9aa3b0'), rough=0.35, metallic=0.9)
    box('plate', -0.14, 0.14, 0.0, 0.03, -0.085, 0.05, bevel=0.01, mat=m)
    box('gus', -0.025, 0.025, -0.10, 0.03, -0.075, -0.03, bevel=0.008, mat=m)
    for sx in (-0.095, 0.095):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.014, location=(sx, -0.008, 0.012)); bpy.context.object.data.materials.append(steel); bpy.ops.object.shade_smooth()
    render(f'{TMP}/hoop_bracket_{name}.png', ss=3, size=(W, H))
# ---------------- backboards ----------------
for cid in ('arena', 'street', 'rooftop', 'neon', 'beach'):
    W, H = 384, 228
    base(W, H, W / PPM, (0, -10, 0), (math.pi / 2, 0, 0))
    m = bpy.data.materials.new('bd'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sp.inputs[0])
    u = nt.nodes.new('ShaderNodeMath'); u.operation = 'MULTIPLY_ADD'; u.inputs[1].default_value = 1 / 1.83; u.inputs[2].default_value = 0.5
    v = nt.nodes.new('ShaderNodeMath'); v.operation = 'MULTIPLY_ADD'; v.inputs[1].default_value = 1 / 1.05; v.inputs[2].default_value = 0.5
    nt.links.new(sp.outputs['X'], u.inputs[0]); nt.links.new(sp.outputs['Z'], v.inputs[0])
    cb = nt.nodes.new('ShaderNodeCombineXYZ'); nt.links.new(u.outputs[0], cb.inputs['X']); nt.links.new(v.outputs[0], cb.inputs['Y'])
    im = nt.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(f'{TMP}/board_{cid}.png'); im.extension = 'EXTEND'
    nt.links.new(cb.outputs[0], im.inputs['Vector']); nt.links.new(im.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.35 if cid in ('arena', 'rooftop', 'neon') else 0.6
    b.inputs['Coat Weight'].default_value = 0.6 if cid in ('arena', 'rooftop', 'neon') else 0.1
    if cid == 'neon':
        nt.links.new(im.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 0.7
    o = box('board', -0.915, 0.915, 0.0, 0.045, -0.525, 0.525, bevel=0.012, mat=m)
    # backboard is seen from the front (-Y side): face at y=0 -> mapping uses object coords so decal lands on the face
    render(f'{TMP}/hoop_board_{cid}.png', ss=3, size=(W, H))
# ---------------- poles ----------------
POLES = {'arena': ('#3A4254', '#E8501C'), 'street': ('#2B2D42', '#2B2D42'), 'rooftop': ('#2B2D42', '#1E4FD9'), 'neon': ('#2A2048', '#FF3DA1'), 'beach': ('#7A5A36', '#00A6A6')}
for cid, (pc, trim) in POLES.items():
    W, H = 64, 640
    base(W, H, H / PPM, (0, -10, 1.6), (math.pi / 2, 0, 0))
    wood = cid == 'beach'
    m = wood_material('pw', dark='#4A3016', light='#9A7344', freq=14, rough=0.5, axis='X') if wood else principled('pm', hexc(pc), rough=0.4, metallic=0.7, coat=0.25)
    pad = principled('pad', hexc(trim), rough=0.7, coat=0.1)
    cylinder('pole', 0, 0, 0.0, 3.1, 0.085, m, verts=64)
    cylinder('base', 0, 0, 0.0, 0.07, 0.15, m, verts=64)           # floor flange
    cylinder('pad', 0, 0, 0.07, 1.05, 0.125, pad, verts=64)        # foam pad low on the pole
    cylinder('cap', 0, 0, 1.05, 1.09, 0.13, m, verts=64)
    cylinder('top', 0, 0, 3.06, 3.14, 0.11, m, verts=64)           # arm flange where it meets the board
    if cid == 'neon':
        em = principled('em', hexc('#FF3DA1'), rough=0.3); b = em.node_tree.nodes['Principled BSDF']
        b.inputs['Emission Color'].default_value = (*hexc('#FF3DA1'), 1); b.inputs['Emission Strength'].default_value = 3.0
        cylinder('glow', 0, 0, 1.6, 2.9, 0.092, em, verts=64)
    for o in bpy.data.objects:
        if o.type == 'MESH': bpy.context.view_layer.objects.active = o; bpy.ops.object.shade_smooth()
    render(f'{TMP}/hoop_pole_{cid}.png', ss=3, size=(W, H))
print('hoop done')
