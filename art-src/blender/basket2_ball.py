"""Render basketball frames: 24-frame rotation about the screen X axis per skin (96x96), lit sphere using the equirect skins
(basket2_tex.py) through the same u/t mapping as games/pool/ball_sphere.gdshader.
  blender -b --python basket2_ball.py [-- skin_id ...]   -> scratch frames bb2/ball_<id>_<k>.png (post: basket2_post.py)"""
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
TMP = '/private/tmp/claude-501/s/955192614905/scratchpad/bb2'
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ids = argv or ['classic', 'midnight', 'crimson', 'ocean', 'golden', 'neon', 'galaxy', 'frost']
S = 96; R = 0.5; N = 24
def build(bid):
    new_scene(S, S, samples=48, ss=2)
    world((0.85, 0.88, 1.0), 0.35)
    sun((0.5, -0.5, -0.8), 2.6, 0.14)
    bpy.ops.object.light_add(type='AREA', location=(-1.8, 1.8, 3.0)); k = bpy.context.object
    k.data.energy = 120; k.data.size = 1.0; k.rotation_euler = Vector((1.8, -1.8, -3.0)).normalized().to_track_quat('-Z', 'Y').to_euler()
    ortho_cam(1.04)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=R, segments=96, ring_count=48, location=(0, 0, 0))
    o = bpy.context.object; bpy.ops.object.shade_smooth()
    m = bpy.data.materials.new('ball'); m.use_nodes = True; nt = m.node_tree; nd = nt.nodes; ln = nt.links
    b = nd['Principled BSDF']
    tc = nd.new('ShaderNodeTexCoord'); sep = nd.new('ShaderNodeSeparateXYZ'); nrm = nd.new('ShaderNodeVectorMath'); nrm.operation = 'NORMALIZE'
    ln.new(tc.outputs['Object'], nrm.inputs[0]); ln.new(nrm.outputs['Vector'], sep.inputs[0])
    # shader body frame (x,y,z) = (Oy, Ox, Oz); u = 0.5 - atan2(z, y)/2pi ; t = acos(x)/pi
    def mth(op, a=None, b_=None, val=None):
        n = nd.new('ShaderNodeMath'); n.operation = op
        if a is not None: ln.new(a, n.inputs[0])
        if b_ is not None: ln.new(b_, n.inputs[1])
        if val is not None: n.inputs[1].default_value = val
        return n
    at = mth('ARCTAN2', sep.outputs['Z'], sep.outputs['X'])
    u = mth('DIVIDE', at.outputs[0], val=-2 * math.pi); u2 = mth('ADD', u.outputs[0], val=0.5)
    cl = mth('MULTIPLY', sep.outputs['Y'], val=1.0)
    ac = mth('ARCCOSINE', cl.outputs[0]); t = mth('DIVIDE', ac.outputs[0], val=math.pi)
    # blender image v is bottom-up: texture row 0 (top) is t=0 -> v = 1 - t
    t2 = mth('SUBTRACT', None, t.outputs[0]); t2.inputs[0].default_value = 1.0
    comb = nd.new('ShaderNodeCombineXYZ'); ln.new(u2.outputs[0], comb.inputs['X']); ln.new(t2.outputs[0], comb.inputs['Y'])
    def img(path, nc=False):
        t_ = nd.new('ShaderNodeTexImage'); t_.image = bpy.data.images.load(path); t_.extension = 'EXTEND'; t_.interpolation = 'Cubic'
        if nc: t_.image.colorspace_settings.name = 'Non-Color'
        ln.new(comb.outputs[0], t_.inputs['Vector']); return t_
    alb = img(f'{TMP}/skin_{bid}.png'); hgt = img(f'{TMP}/height_{bid}.png', True)
    ln.new(alb.outputs['Color'], b.inputs['Base Color'])
    bp = nd.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1.0; bp.inputs['Distance'].default_value = 0.02
    ln.new(hgt.outputs['Color'], bp.inputs['Height']); ln.new(bp.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = 0.62; b.inputs['Specular IOR Level'].default_value = 0.35
    if bid == 'neon':
        em = img(f'{TMP}/emit_{bid}.png'); ln.new(em.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 2.2
    if bid in ('galaxy', 'frost'):
        b.inputs['Coat Weight'].default_value = 0.35; b.inputs['Coat Roughness'].default_value = 0.2
    o.data.materials.append(m)
    return o
for bid in ids:
    o = build(bid)
    for k in range(N):
        o.rotation_euler = (math.radians(15 * k), 0, 0)   # +X rotation: front surface moves down (topspin, flying away)
        # camera sees +Z; rotating about +X moves +Z towards -Y (down) -> topspin
        render(f'{TMP}/ball_{bid}_{k:02d}.png', ss=2, size=(S, S))
    print('done', bid)
