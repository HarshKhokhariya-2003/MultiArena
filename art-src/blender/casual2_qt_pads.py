"""Quick Tap 2: tactile reaction pads rendered in Blender (top-down ortho, key light from the top-left for P1 / bottom-right for P2).
Run: Blender -b --python casual2_qt_pads.py -- <scratch_dir>   (env SIZE=small|big, STATE=..., PLAYERS=1,2, Q=1)
small: game rect 960x300 (duel / colour / precision pad), canvas 1008x348 at 1:1 (24 px margin), big: game rect 960x1054 (Speed Tap pad), canvas rendered at HALF size 504x551.
Output <scratch>/qt/pad_<size>_<state>_p<1|2>.png"""
import bpy, bmesh, math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as C

SCR = sys.argv[sys.argv.index('--') + 1]
QUICK = bool(os.environ.get('Q'))
MARGIN = 24
SIZES = {'small': (960, 300, 1.0), 'big': (960, 1054, 0.5)}  # game px, render scale
# state: (pad colour, emission strength, pad top height BU, rim tint)
STATES = {
    'idle': ('4B5278', 0.0, 0.62, '6C7394'),
    'wait': ('9A2D2A', 0.12, 0.62, '6C7394'),
    'go': ('1FB955', 0.9, 0.70, '8FD9A8'),
    'go_audio': ('E9A21C', 0.8, 0.70, 'D9BE80'),
    'pressed': ('2F6BD6', 0.3, 0.40, '6C7394'),
    'false': ('E5281F', 0.9, 0.62, 'D99A94'),
    'locked': ('23263D', 0.0, 0.50, '474C66'),
}


def rounded_slab(w, h, r, t, z0, bevel, seg=6, name='slab'):
    pts = []
    for cx, cy, a0 in [((w / 2 - r), (h / 2 - r), 0), (-(w / 2 - r), (h / 2 - r), 90), (-(w / 2 - r), -(h / 2 - r), 180), ((w / 2 - r), -(h / 2 - r), 270)]:
        for k in range(seg * 2 + 1):
            a = math.radians(a0 + k * 90 / (seg * 2))
            pts.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
    me = bpy.data.meshes.new(name)
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, z0)) for x, y in pts]
    f = bm.faces.new(vs)
    res = bmesh.ops.extrude_face_region(bm, geom=[f])
    vv = [v for v in res['geom'] if isinstance(v, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=vv, vec=(0, 0, t))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    if bevel <= 0:
        bpy.ops.object.shade_smooth()
        return ob
    bv = ob.modifiers.new('bev', 'BEVEL')
    bv.width = bevel
    bv.segments = 6
    bv.limit_method = 'ANGLE'
    bv.angle_limit = math.radians(35)
    C.apply_mod(ob, 'bev')
    bpy.ops.object.shade_smooth()
    return ob


def build(w, h, state):
    col, emi, top, rimc = STATES[state]
    # housing: dark gunmetal
    hs = rounded_slab(w, h, 0.62, 0.30, 0.0, 0.07, name='housing')
    hs.data.materials.append(C.principled('housing', C.hexc('23283F'), rough=0.35, metallic=0.75, coat=0.3))
    # rim ring (slab with a hole)
    rm = rounded_slab(w - 0.14, h - 0.14, 0.55, 0.26, 0.30, 0.07, name='rim')
    cut = rounded_slab(w - 0.50, h - 0.50, 0.40, 0.6, 0.20, 0.0, name='cut')
    C.boolean_cut(rm, [cut])
    bpy.data.objects.remove(cut, do_unlink=True)
    rm.data.materials.append(C.principled('rim', C.hexc(rimc), rough=0.33, metallic=0.9, coat=0.0))
    bpy.context.view_layer.objects.active = rm
    bpy.ops.object.shade_smooth()
    # the pad itself: pillowy glossy plastic, top height varies by state (pressed = sunk below the rim)
    pd = rounded_slab(w - 0.60, h - 0.60, 0.36, top - 0.12, 0.12, 0.26, name='pad')
    m = C.principled('pad', C.hexc(col), rough=0.2, coat=0.9, spec=0.6)
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Coat Roughness'].default_value = 0.05
    if emi > 0:
        b.inputs['Emission Color'].default_value = (*C.hexc(col), 1)
        b.inputs['Emission Strength'].default_value = emi
    pd.data.materials.append(m)
    # engraved concentric guide ring on the pad top (subtle)
    ring = rounded_slab(w - 1.45, h - 1.45, max(0.2, 0.3), 0.025, top - 0.045, 0.01, name='guide')
    gm = C.principled('guide', C.hexc(col), rough=0.15, coat=1.0)
    gb = gm.node_tree.nodes['Principled BSDF']
    gb.inputs['Base Color'].default_value = (*[min(1, c * 1.35 + 0.02) for c in C.hexc(col)], 1)
    if emi > 0:
        gb.inputs['Emission Color'].default_value = (*C.hexc(col), 1)
        gb.inputs['Emission Strength'].default_value = emi * 1.4
    ring.data.materials.append(gm)


def render_one(size, state, player, out):
    gw, gh, rs = SIZES[size]
    w, h = gw / 100.0, gh / 100.0
    cw, ch = int(round((gw + 2 * MARGIN) * rs)), int(round((gh + 2 * MARGIN) * rs))
    C.new_scene(cw, ch, samples=24 if QUICK else 64, ss=1 if QUICK else 2)
    C.world((0.9, 0.93, 1.0), 0.32)
    key = (0.55, -0.65, -0.62) if player == 1 else (-0.55, 0.65, -0.62)
    C.sun(key, 2.4, 0.22, (1.0, 0.96, 0.9))
    build(w, h, state)
    cam = C.ortho_cam(max(gw, gh) / 100.0 + 2 * MARGIN / 100.0, loc=(0, 0, 30))
    if gh > gw:
        cam.data.ortho_scale = gh / 100.0 + 2 * MARGIN / 100.0
    # shadow catcher for a baked soft contact shadow
    C.shadow_catcher(40, -0.01)
    C.render(out, ss=1 if QUICK else 2, size=(cw, ch))


if __name__ == '__main__':
    sizes = os.environ.get('SIZE', 'small,big').split(',')
    states = os.environ.get('STATE', ','.join(STATES)).split(',')
    players = [int(x) for x in os.environ.get('PLAYERS', '1,2').split(',')]
    for sz in sizes:
        for st in states:
            for pl in players:
                render_one(sz, st, pl, os.path.join(SCR, 'qt', f'pad_{sz}_{st}_p{pl}.png'))
                print('done', sz, st, pl, flush=True)
