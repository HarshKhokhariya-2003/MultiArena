"""Pool cue 1200x48, horizontal, butt at left, tip at right (+X = aim direction)."""
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.path.join(ROOT, 'multiarena-godot', 'assets', 'sprites', 'pool')
W, H = 1200, 48
new_scene(W, H, samples=96, ss=2)
world((0.8, 0.85, 1.0), 0.18)
sun((0.55, -0.5, -0.9), 2.6, 0.10)
bpy.ops.object.light_add(type='AREA', location=(-2, 3, 5)); f = bpy.context.object
f.data.energy = 80; f.data.size = 8; f.rotation_euler = (math.radians(-30), math.radians(-20), 0)
ortho_cam(12.0, loc=(0, 0, 10))
X0 = -6.0
def px(v): return X0 + v / PX
def seg(name, a, b, ra, rb, mat, z=0.2):
    # solid of revolution along X between pixel positions a..b with radii ra..rb (px)
    bpy.ops.mesh.primitive_cone_add(vertices=64, radius1=ra / PX, radius2=rb / PX, depth=(b - a) / PX,
                                    location=((px(a) + px(b)) / 2, 0, z), rotation=(0, math.radians(90), 0))
    o = bpy.context.object; o.name = name
    # cone axis: radius1 at -depth/2 along local Z; after Y+90, local +Z -> +X so radius1 sits at the left (a)
    bpy.ops.object.shade_smooth(); o.data.materials.append(mat); return o
Z = 0.0
walnut = wood_material('walnut_butt', '#1E0F07', '#4E2C17', freq=7.0, rough=0.28, distort=1.6)
maple = wood_material('maple_shaft', '#C8A06A', '#EBCB93', freq=6.0, rough=0.3, seed=2.0, distort=1.2)
rub = principled('bumper', hexc('#101010'), 0.7)
gold = principled('gold', hexc('#F3C66C'), 0.25, metallic=1.0)
ivory = principled('ferrule', hexc('#F4EEDD'), 0.25, coat=0.6)
steel = principled('steel', hexc('#BFC4CC'), 0.22, metallic=1.0)
chalk = principled('tip', hexc('#3C6FD8'), 0.8)
# linen wrap
wrap = principled('wrap', hexc('#141820'), 0.75)
nt = wrap.node_tree; b = nt.nodes['Principled BSDF']
tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 1, 1)
wv = nt.nodes.new('ShaderNodeTexWave'); wv.wave_type = 'BANDS'; wv.bands_direction = 'X'
wv.inputs['Scale'].default_value = 90; wv.inputs['Distortion'].default_value = 0.8
cr = nt.nodes.new('ShaderNodeValToRGB')
cr.color_ramp.elements[0].color = (*hexc('#0D1017'), 1); cr.color_ramp.elements[1].color = (*hexc('#2B3240'), 1)
nt.links.new(tc.outputs['Object'], wv.inputs['Vector']); nt.links.new(wv.outputs['Fac'], cr.inputs['Fac'])
nt.links.new(cr.outputs['Color'], b.inputs['Base Color'])
bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = 0.6
nt.links.new(wv.outputs['Fac'], bm.inputs['Height']); nt.links.new(bm.outputs[0], b.inputs['Normal'])
coral = principled('coral_ring', hexc('#F16A55'), 0.4, coat=0.4)

seg('bumper', 2, 30, 12.0, 13.6, rub)
seg('butt_cap', 30, 38, 13.6, 14.0, gold)
seg('butt', 38, 330, 14.0, 13.2, walnut)
seg('ring1', 330, 336, 13.3, 13.3, gold)
seg('wrapA', 336, 346, 13.2, 13.2, coral)
seg('wrap', 346, 640, 13.0, 12.1, wrap)
seg('wrapB', 640, 650, 12.1, 12.1, coral)
seg('joint', 650, 662, 12.2, 12.2, steel)
seg('shaft', 662, 1130, 11.9, 6.0, maple)
seg('ferrule', 1130, 1166, 6.1, 5.6, ivory)
seg('tipbase', 1166, 1172, 5.5, 5.4, principled('tipleather', hexc('#6E4A2A'), 0.8))
# domed tip
bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=48, ring_count=24, location=(px(1172), 0, 0.2))
t = bpy.context.object; t.scale = (11 / PX, 5.4 / PX, 5.4 / PX); t.data.materials.append(chalk); bpy.ops.object.shade_smooth()
# gold tape at shaft/butt join stays minimal; hide nothing else
for o in bpy.data.objects:
    if o.type == 'MESH': o.location.z = max(o.location.z, 0.14)
render(os.path.join(OUT, 'cue_stick.png'), ss=2, size=(W, H))
save_blend(os.path.join(ROOT, 'art-src', 'blend', 'pool_cue.blend'))
