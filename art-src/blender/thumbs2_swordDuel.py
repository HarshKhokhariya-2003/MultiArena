"""swordDuel thumbnail: blender -b --python thumbs2_swordDuel.py [-- W H samples]"""
import sys, os, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from thumbs2_lib import *
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
W, H, SM = (int(argv[0]), int(argv[1]), int(argv[2])) if argv else (640, 480, 16)
sc = setup(W, H, SM)
sc.view_settings.view_transform = 'Standard'
world('#1A2238', 0.35)
area((0, -6, 7), (0, 0, 1.2), 380, 6, '#BFD0FF'); area((0, -3, 4), (0, 0, 2), 150, 3, '#FFFFFF')           # cool moonlit key
sun((-0.3, 0.2, -1), 0.6, '#9FB4FF')

# stone floor
fm = bpy.data.materials.new('stone'); fm.use_nodes = True
nt = fm.node_tree; b = nt.nodes['Principled BSDF']
br = nt.nodes.new('ShaderNodeTexBrick'); br.inputs['Scale'].default_value = 1.6
br.inputs['Mortar Size'].default_value = 0.02; br.inputs['Bias'].default_value = 0
br.inputs['Color1'].default_value = (*lin('#7D7A8A'), 1); br.inputs['Color2'].default_value = (*lin('#5F5C6E'), 1)
br.inputs['Mortar'].default_value = (*lin('#33313D'), 1); br.offset = 0.5; br.inputs['Row Height'].default_value = 0.5; br.inputs['Brick Width'].default_value = 1.0
tc = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Object'], br.inputs['Vector'])
nt.links.new(br.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 0.75
bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = 0.4
nt.links.new(br.outputs['Fac'], bm.inputs['Height']); nt.links.new(bm.outputs[0], b.inputs['Normal'])
plane((0, 2, 0), (40, 24), fm)

# back wall with arches, banners, torches
wallm = mat('wall', '#58546A', 0.85)
box((0, 8.0, 3.2), (24, 1.2, 6.4), wallm)
pil = mat('pillar', '#6C6880', 0.8)
for x in (-6.5, -2.2, 2.2, 6.5):
    box((x, 7.2, 2.6), (0.9, 0.9, 5.2), pil, bevel=0.06)
    box((x, 7.2, 5.3), (1.2, 1.2, 0.3), pil, bevel=0.05)
    box((x, 7.2, 0.15), (1.2, 1.2, 0.3), pil, bevel=0.05)
for x in (-4.35, 4.35, 0):
    ell((x, 7.55, 2.6), (1.3, 0.2, 1.9), mat('niche', '#2A2840', 0.9))
# banners
bc = mat('banC', '#F16A55', 0.7); bb = mat('banB', '#548EFF', 0.7); gold = mat('gold', '#F3C66C', 0.35, metal=0.8)
for x, m in ((-2.2, bc), (2.2, bb)):
    box((x, 6.65, 3.2), (0.9, 0.05, 2.6), m, bevel=0.02)
    cyl((x - 0.55, 6.65, 4.5), (x + 0.55, 6.65, 4.5), 0.04, gold)
    ell((x, 6.6, 3.5), (0.22, 0.03, 0.28), mat('emblem', '#F8F3E7', 0.6))
# torches (flame = emissive) with warm point lights
flame = mat('flame', '#FFB347', 0.5, emit='#FF8A2A', emit_strength=14)
for x in (-6.5, 6.5, -2.2 * 0, ):
    pass
for x in (-4.35, 4.35):
    cyl((x, 6.8, 2.2), (x, 6.8, 3.0), 0.05, mat('tstick', '#3D2A1B', 0.8))
    ell((x, 6.8, 3.15), (0.14, 0.14, 0.26), flame)
    point((x, 6.5, 3.2), 260, '#FF9A3C', 0.2)
    ell((x, 6.8, 3.0), (0.12, 0.12, 0.05), mat('cup', '#2B2B30', 0.4, metal=0.8))
# low wall / ropes around arena + crowd-less foreground
ell((0, 0.3, 0.002), (3.6, 2.0, 0.01), mat('sand', '#A88B62', 0.95))

skinA = mat('skinA', '#F0BC94', 0.55, sss=0.2)
skinB = mat('skinB', '#B87648', 0.55, sss=0.2)
steel = mat('steel', '#E8EEF5', 0.3, metal=0.7, spec=0.8)
steelE = mat('steelE', '#FFFFFF', 0.1, metal=1.0)

def sword(hand, tip, guard_m):
    hand = V(hand); tip = V(tip)
    d = (tip - hand).normalized()
    base = hand + d * 0.1
    bl = (tip - base).length
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.17, radius2=0.02, depth=bl, location=(0, 0, 0))
    o = bpy.context.active_object
    o.rotation_euler = (0, 0, rad(45))
    bpy.ops.object.transform_apply(rotation=True)
    o.scale = (1.0, 0.2, 1.0)
    bpy.ops.object.transform_apply(scale=True)
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); o.location = (base + tip) / 2
    bpy.ops.object.shade_flat(); o.data.materials.append(steel)
    # guard + grip + pommel
    g = hand + d * 0.1
    box(g, (0.42, 0.07, 0.07), guard_m, rot=(0, 0, 0), bevel=0.012)
    cyl(hand - d * 0.1, hand + d * 0.1, 0.028, mat('grip', '#2A1A12', 0.7))
    ell(hand - d * 0.13, (0.045,) * 3, guard_m)

def fighter(sx, skin, tunic_h, trim_h, hair_h, style):
    """sx=-1 on left, faces +X."""
    f = -sx   # facing direction along X
    tunic = mat('tunic', tunic_h, 0.65); trim = mat('trim', trim_h, 0.5)
    pants = mat('pants', '#2A2F45', 0.7); boot = mat('boot', '#3D281C', 0.55)
    leath = mat('leather', '#6A4429', 0.6); hair = mat('hair', hair_h, 0.4)
    hx = sx * 1.25
    hip = V((hx, 0, 0.92))
    lean = rad(14)
    d = V((f * math.sin(lean), 0, math.cos(lean)))
    chest = hip + d * 0.6
    cone(hip, chest, 0.26, 0.3, tunic); ell(hip, (0.26,) * 3, tunic); ell(chest, (0.3, 0.32, 0.3), tunic)
    ell(hip + d * 0.06, (0.3, 0.3, 0.1), leath)    # belt
    ell(hip + d * 0.06 + V((0, -0.27 * 0.9, 0)), (0.07, 0.04, 0.09), gold)
    # tunic skirt
    cone(hip, hip - V((0, 0, 0.36)), 0.3, 0.38, tunic)
    # neck + head (3/4 to camera)
    neck = chest + d * 0.12
    cone(neck - d * 0.1, neck + d * 0.1, 0.1, 0.09, skin)
    head(neck + d * 0.33 + V((f * 0.03, 0, 0)), 0.34, skin, hair, yaw=-f * 125, pitch=-4, roll=f * 4, expr='focus', hair=style, extra=mat('hb', trim_h, 0.5))
    # shoulders
    shr = chest + V((0, 0.3, 0.02)); shl = chest + V((0, -0.3, 0.02))   # sword arm = shr (far from camera), off arm = shl (near camera)
    ell(shr, (0.15,) * 3, tunic); ell(shl, (0.15,) * 3, tunic)
    # sword arm: forward-up
    hand = V((hx + f * 0.62, 0.0, 1.5))
    el = ik(shr, hand, 0.36, 0.34, V((0, 1, -0.3)))
    cone(shr, el, 0.1, 0.085, tunic); ell(el, (0.09,) * 3, tunic); cone(el, hand, 0.08, 0.07, skin); ell(hand, (0.095,) * 3, skin)
    # bracer
    cone(el + (hand - el) * 0.35, hand - (hand - el) * 0.1, 0.085, 0.075, leath)
    # off arm: thrown back for balance
    h2 = chest + V((-f * 0.55, -0.62, -0.28))
    el2 = ik(shl, h2, 0.36, 0.34, V((-f * 0.5, -0.2, -1)))
    cone(shl, el2, 0.1, 0.085, tunic); ell(el2, (0.09,) * 3, tunic); cone(el2, h2, 0.08, 0.07, skin); ell(h2, (0.09,) * 3, skin)
    # legs: lunge (front leg bent, back leg extended)
    for i, (fx, y, z) in enumerate(((0.62, 0.16, 0.0), (-0.78, -0.14, 0.0))):
        foot = V((hx + f * fx, y, 0.09))
        hp = hip + V((0, y * 0.9, -0.05))
        kn = ik(hp, foot + V((0, 0, 0.1)), 0.5, 0.5, V((f * 1.0, 0, 0.1)))
        cone(hp, kn, 0.15, 0.12, pants); ell(hp, (0.15,) * 3, pants)
        cone(kn, foot + V((0, 0, 0.1)), 0.12, 0.085, pants); ell(kn, (0.12,) * 3, pants)
        # boot (taller, cuff)
        cone(foot + V((0, 0, 0.32)), foot + V((0, 0, 0.05)), 0.13, 0.1, boot)
        ell(foot + V((f * 0.09, 0, 0.02)), (0.22, 0.1, 0.09), boot)
    return hand

h1 = fighter(-1, skinA, '#F16A55', '#F3C66C', '#3B2316', 'short')
h2 = fighter(1, skinB, '#548EFF', '#F8F3E7', '#14100E', 'bun')
# crossing blades in the XZ plane: both tips pass through each other near x=0
cross = V((0, 0, 1.95))
sword(h1 + V((0, -0.05, 0)), V((0.62, -0.05, 2.4)), gold)
sword(h2 + V((0, 0.05, 0)), V((-0.62, 0.05, 2.4)), gold)

# sparks: tiny emissive dots around contact
point((0, -0.8, 1.95), 40, '#FFD080', 0.1)

camera((0.0, -6.8, 1.7), (0, 0, 1.25), lens=44, fstop=2.8, focus=6.9)
render('swordDuel')
