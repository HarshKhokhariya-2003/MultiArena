"""Shared Blender helpers for thumbnail set 2 (run inside blender -b). Stylised soft-clay characters from tapered capsules."""
import bpy, math, os, sys
from mathutils import Vector, Quaternion

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'thumbs2_out')
os.makedirs(OUT, exist_ok=True)
V = Vector
rad = math.radians

def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

def mat(name, hexc, rough=0.5, metal=0.0, sss=0.0, coat=0.0, emit=None, emit_strength=0.0, spec=0.4):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*lin(hexc), 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Specular IOR Level'].default_value = spec
    if coat:
        b.inputs['Coat Weight'].default_value = coat
        b.inputs['Coat Roughness'].default_value = 0.06
    if sss:
        b.inputs['Subsurface Weight'].default_value = sss
        b.inputs['Subsurface Radius'].default_value = (0.8, 0.3, 0.2)
        b.inputs['Subsurface Scale'].default_value = 0.05
    if emit:
        b.inputs['Emission Color'].default_value = (*lin(emit), 1)
        b.inputs['Emission Strength'].default_value = emit_strength
    return m

def setup(w, h, samples=32):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 6
    sc.cycles.sample_clamp_indirect = 8
    sc.render.resolution_x = w
    sc.render.resolution_y = h
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Filmic' if 'Filmic' in bpy.types.ColorManagedViewSettings.bl_rna.properties['view_transform'].enum_items.keys() else 'AgX'
    return sc

def world(hexc, strength=0.3):
    w = bpy.data.worlds.new('W')
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value = (*lin(hexc), 1)
    bg.inputs[1].default_value = strength

def sun(direction, strength, color='#FFF1DD', angle=0.08):
    bpy.ops.object.light_add(type='SUN')
    s = bpy.context.object
    s.rotation_euler = V(direction).normalized().to_track_quat('-Z', 'Y').to_euler()
    s.data.energy = strength; s.data.color = lin(color); s.data.angle = angle
    return s

def area(loc, target, energy, size, color='#FFFFFF', shape='SQUARE'):
    bpy.ops.object.light_add(type='AREA', location=loc)
    a = bpy.context.object
    a.data.energy = energy; a.data.size = size; a.data.shape = shape; a.data.color = lin(color)
    a.rotation_euler = (V(target) - V(loc)).to_track_quat('-Z', 'Y').to_euler()
    return a

def point(loc, energy, color='#FFAA55', r=0.1):
    bpy.ops.object.light_add(type='POINT', location=loc)
    p = bpy.context.object
    p.data.energy = energy; p.data.color = lin(color); p.data.shadow_soft_size = r
    return p

def camera(loc, target, lens=40, fstop=None, focus=None):
    bpy.ops.object.camera_add(location=loc)
    c = bpy.context.object
    c.rotation_euler = (V(target) - V(loc)).to_track_quat('-Z', 'Y').to_euler()
    c.data.lens = lens
    c.data.clip_end = 500
    if fstop:
        c.data.dof.use_dof = True
        c.data.dof.aperture_fstop = fstop
        c.data.dof.focus_distance = focus if focus else (V(target) - V(loc)).length
    bpy.context.scene.camera = c
    return c

def render(name):
    sc = bpy.context.scene
    sc.render.filepath = os.path.join(OUT, name + '.png')
    bpy.ops.render.render(write_still=True)

_sph = None
def sph_mesh():
    global _sph
    if _sph is None:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, radius=1)
        o = bpy.context.active_object
        _sph = o.data
        for p in _sph.polygons: p.use_smooth = True
        bpy.data.objects.remove(o)
    return _sph

def link(o, parent=None):
    bpy.context.scene.collection.objects.link(o)
    if parent: o.parent = parent
    return o

def ell(loc, scl, m, rot=(0, 0, 0), parent=None, name='e'):
    o = bpy.data.objects.new(name, sph_mesh().copy())
    link(o, parent)
    o.location = loc; o.scale = scl; o.rotation_euler = [rad(r) for r in rot]
    o.data.materials.append(m)
    return o

def cone(a, b, ra, rb, m, parent=None, verts=28, caps=True):
    a = V(a); b = V(b)
    d = b - a
    L = d.length
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=ra, radius2=rb, depth=L, location=(a + b) / 2)
    o = bpy.context.active_object
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    for p in o.data.polygons: p.use_smooth = True
    o.data.materials.append(m)
    if parent: o.parent = parent
    return o

def capsule(a, b, ra, rb, m, parent=None):
    cone(a, b, ra, rb, m, parent)
    ell(a, (ra,) * 3, m, parent=parent)
    ell(b, (rb,) * 3, m, parent=parent)

def box(loc, size, m, rot=(0, 0, 0), bevel=0.0, parent=None):
    bpy.ops.mesh.primitive_cube_add(location=loc)
    o = bpy.context.active_object
    o.scale = (size[0] / 2, size[1] / 2, size[2] / 2)
    o.rotation_euler = [rad(r) for r in rot]
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = 3
    bpy.ops.object.shade_smooth()
    o.data.materials.append(m)
    if parent: o.parent = parent
    return o

def cyl(a, b, r, m, verts=32, parent=None):
    return cone(a, b, r, r, m, parent, verts)

def plane(loc, size, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc)
    o = bpy.context.active_object
    o.scale = (size[0], size[1], 1)
    o.rotation_euler = [rad(r) for r in rot]
    o.data.materials.append(m)
    return o

def ik(a, c, l1, l2, hint):
    """2-bone IK: returns mid joint between a and c with bone lengths l1,l2, bending toward hint direction."""
    a = V(a); c = V(c)
    d = c - a
    dist = min(d.length, l1 + l2 - 1e-4)
    dn = d.normalized()
    x = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist)
    h = math.sqrt(max(l1 * l1 - x * x, 0))
    hv = V(hint) - dn * V(hint).dot(dn)
    hv = hv.normalized() if hv.length > 1e-6 else V((0, 0, 1))
    return a + dn * x + hv * h

def hexs(h): return h

def head(center, r, skin, hair_m, yaw=0, pitch=0, roll=0, expr='neutral', hair='short', eye_m=None, extra=None):
    """Stylised head. Face looks toward +Y in local space; yaw rotates about Z (0 = looks +Y)."""
    root = bpy.data.objects.new('head', None); link(root)
    root.location = center
    root.rotation_euler = (rad(pitch), rad(roll), rad(yaw))
    root.scale = (r, r, r)
    white = mat('eyew', '#FBFBF8', 0.25)
    dark = mat('pupil', '#1A1620', 0.15, spec=0.9)
    skin_d = mat('skin_d', '#000000', 0.6)
    ell((0, 0, 0), (1.0, 1.0, 1.06), skin, parent=root, name='skull')
    ell((0, 0.08, -0.28), (0.82, 0.82, 0.7), skin, parent=root, name='jaw')
    ell((0, 0.97, -0.08), (0.14, 0.12, 0.17), skin, parent=root, name='nose')
    ell((-0.98, 0, -0.05), (0.12, 0.2, 0.28), skin, parent=root, name='earL')
    ell((0.98, 0, -0.05), (0.12, 0.2, 0.28), skin, parent=root, name='earR')
    strain = expr in ('strain', 'yell', 'focus')
    ey = 0.82
    for s in (-1, 1):
        sq = 0.62 if strain else 1.0   # squint
        ell((s * 0.38, ey, 0.14), (0.2, 0.12, 0.2 * sq), white, parent=root, name='eye')
        ell((s * 0.38 + s * 0.015, ey + 0.095, 0.14), (0.095, 0.06, 0.095 * (0.8 if strain else 1)), dark, parent=root, name='pupil')
        ell((s * 0.38 + s * 0.04, ey + 0.14, 0.17), (0.028, 0.02, 0.028), white, parent=root, name='glint')
        # brow
        tilt = -s * 26 if strain else s * -4
        if expr == 'focus': tilt = -s * 14
        ell((s * 0.4, ey + 0.02, 0.4 if not strain else 0.33), (0.27, 0.07, 0.07), hair_m, rot=(0, tilt, 0), parent=root, name='brow')
        # cheek blush
        ell((s * 0.55, 0.78, -0.22), (0.17, 0.05, 0.1), mat('blush', '#E98574', 0.8), parent=root, name='blush')
    if expr in ('strain', 'yell'):
        ell((0, 0.9, -0.42), (0.34, 0.14, 0.2), mat('mouth', '#4A121B', 0.5), parent=root, name='mouth')
        ell((0, 1.0, -0.33), (0.28, 0.06, 0.07), white, parent=root, name='teethU')
        ell((0, 0.98, -0.5), (0.22, 0.06, 0.05), white, parent=root, name='teethL')
        ell((0, 0.92, -0.55), (0.18, 0.08, 0.07), mat('tongue', '#D8606E', 0.5), parent=root, name='tongue')
    elif expr == 'focus':
        ell((0, 0.9, -0.45), (0.22, 0.08, 0.06), mat('mouth2', '#6A2A2A', 0.5), parent=root, name='mouth')
    else:
        ell((0, 0.9, -0.44), (0.2, 0.06, 0.04), mat('mouth3', '#7A3030', 0.5), parent=root, name='mouth')
    # hair
    if hair == 'short':
        ell((0, -0.1, 0.3), (1.06, 1.04, 0.86), hair_m, parent=root, name='hair')
        ell((0, 0.55, 0.78), (0.9, 0.5, 0.35), hair_m, rot=(15, 0, 0), parent=root, name='fringe')
    elif hair == 'bun':
        ell((0, -0.08, 0.28), (1.06, 1.04, 0.88), hair_m, parent=root, name='hair')
        ell((0, -0.2, 1.1), (0.34, 0.34, 0.34), hair_m, parent=root, name='bun')
    elif hair == 'band':
        ell((0, -0.1, 0.3), (1.06, 1.04, 0.86), hair_m, parent=root, name='hair')
        ell((0, 0.0, 0.52), (1.03, 1.02, 0.2), extra, parent=root, name='headband')
    elif hair == 'afro':
        ell((0, -0.5, 0.35), (1.25, 1.0, 1.05), hair_m, parent=root, name='hair')
    elif hair == 'bald':
        pass
    return root

def hand_blob(p, r, m, parent=None):
    return ell(p, (r, r * 0.9, r * 0.85), m, parent=parent, name='hand')

def grass_material(c1='#2E8F4E', c2='#1F6B3A', stripe=None, scale=3.0):
    m = bpy.data.materials.new('grass')
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 40; nz.inputs['Detail'].default_value = 8
    nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    cr = nt.nodes.new('ShaderNodeValToRGB')
    cr.color_ramp.elements[0].color = (*lin(c2), 1); cr.color_ramp.elements[1].color = (*lin(c1), 1)
    nt.links.new(nz.outputs['Fac'], cr.inputs['Fac'])
    last = cr.outputs['Color']
    if stripe:
        mp = nt.nodes.new('ShaderNodeMapping')
        nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
        wv = nt.nodes.new('ShaderNodeTexWave'); wv.wave_type = 'BANDS'; wv.bands_direction = 'Y'; wv.wave_profile = 'SAW'
        wv.inputs['Scale'].default_value = stripe; wv.inputs['Distortion'].default_value = 0
        nt.links.new(mp.outputs[0], wv.inputs['Vector'])
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'
        mx.inputs[0].default_value = 1.0
        lt = nt.nodes.new('ShaderNodeMath'); lt.operation = 'GREATER_THAN'; lt.inputs[1].default_value = 0.5
        nt.links.new(wv.outputs['Fac'], lt.inputs[0])
        mv = nt.nodes.new('ShaderNodeMapRange'); mv.inputs[3].default_value = 0.72; mv.inputs[4].default_value = 1.0
        nt.links.new(lt.outputs[0], mv.inputs[0])
        nt.links.new(last, mx.inputs[6])
        gr = nt.nodes.new('ShaderNodeCombineColor')
        for i in range(3): nt.links.new(mv.outputs[0], gr.inputs[i])
        nt.links.new(gr.outputs[0], mx.inputs[7])
        last = mx.outputs[2]
    nt.links.new(last, b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.9
    return m
