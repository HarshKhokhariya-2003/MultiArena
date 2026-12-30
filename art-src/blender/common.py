"""Shared helpers for MultiArena procedural sprite generation (run inside Blender -b)."""
import bpy, math, sys, os, subprocess, shutil
from mathutils import Vector

PX = 100.0  # pixels per Blender unit


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_render(w, h, samples=64, ss=1):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    try:
        sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception:
        pass
    sc.cycles.max_bounces = 6
    sc.render.film_transparent = True
    sc.render.resolution_x = w * ss
    sc.render.resolution_y = h * ss
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.render.image_settings.compression = 15
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    return sc


def world(color=(0.78, 0.84, 1.0), strength=0.45):
    w = bpy.data.worlds.new("W")
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value = (*color, 1)
    bg.inputs[1].default_value = strength


def sun(direction=(0.55, -0.5, -0.9), strength=3.0, angle=0.10, color=(1.0, 0.96, 0.9)):
    d = Vector(direction).normalized()
    bpy.ops.object.light_add(type='SUN')
    s = bpy.context.object
    s.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    s.data.energy = strength
    s.data.angle = angle
    s.data.color = color
    return s


def ortho_cam(scale, loc=(0, 0, 20), rot=(0, 0, 0)):
    bpy.ops.object.camera_add(location=loc, rotation=rot)
    c = bpy.context.object
    c.data.type = 'ORTHO'
    c.data.ortho_scale = scale
    c.data.clip_start = 0.1
    c.data.clip_end = 100
    bpy.context.scene.camera = c
    return c


def apply_mod(obj, name):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=name)


def box(name, x0, x1, y0, y1, z0, z1, bevel=0.0, mat=None, seg=3):
    bpy.ops.mesh.primitive_cube_add()
    o = bpy.context.object
    o.name = name
    o.scale = ((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2)
    o.location = ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    bpy.ops.object.transform_apply(scale=True)
    if bevel > 0:
        m = o.modifiers.new("bev", 'BEVEL')
        m.width = bevel
        m.segments = seg
        m.limit_method = 'ANGLE'
        apply_mod(o, "bev")
    if mat:
        o.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    return o


def cylinder(name, x, y, z0, z1, r, mat=None, verts=64):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=z1 - z0, location=(x, y, (z0 + z1) / 2))
    o = bpy.context.object
    o.name = name
    if mat:
        o.data.materials.append(mat)
    return o


def boolean_cut(obj, cutters):
    for i, c in enumerate(cutters):
        m = obj.modifiers.new("cut%d" % i, 'BOOLEAN')
        m.operation = 'DIFFERENCE'
        m.solver = 'EXACT'
        m.object = c
        apply_mod(obj, m.name)


def principled(name, color, rough=0.5, metallic=0.0, coat=0.0, spec=0.5, **kw):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metallic
    for k, v in (('Coat Weight', coat), ('Specular IOR Level', spec)):
        if k in b.inputs:
            b.inputs[k].default_value = v
    for k, v in kw.items():
        b.inputs[k.replace('_', ' ')].default_value = v
    return m


def hexc(h):
    h = h.lstrip('#')
    r, g, bl = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    f = lambda c: c ** 2.2  # sRGB -> linear approx
    return (f(r), f(g), f(bl))


def wood_material(name, dark='#2B170C', light='#6A3F22', freq=22.0, rough=0.32, axis='X', seed=0.0, distort=5.0, band_scale=1.5):
    """Walnut: distorted wave bands + fine noise, via object coordinates."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    n = nt.nodes
    l = nt.links
    b = n['Principled BSDF']
    tc = n.new('ShaderNodeTexCoord')
    mp = n.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (0.05, freq, freq) if axis == 'X' else (freq, 0.05, freq)
    mp.inputs['Location'].default_value = (seed, seed * 0.7, seed * 1.3)
    l.new(tc.outputs['Object'], mp.inputs['Vector'])
    wv = n.new('ShaderNodeTexWave')
    wv.wave_type = 'BANDS'
    wv.bands_direction = 'Y' if axis == 'X' else 'X'
    wv.inputs['Scale'].default_value = band_scale
    wv.inputs['Distortion'].default_value = distort
    wv.inputs['Detail'].default_value = 3.0
    wv.inputs['Detail Scale'].default_value = 1.6
    l.new(mp.outputs[0], wv.inputs['Vector'])
    nz = n.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 4.0
    nz.inputs['Detail'].default_value = 6.0
    l.new(mp.outputs[0], nz.inputs['Vector'])
    mix = n.new('ShaderNodeMath')
    mix.operation = 'MULTIPLY_ADD'
    mix.inputs[1].default_value = 0.30
    l.new(nz.outputs['Fac'], mix.inputs[0])
    l.new(wv.outputs['Fac'], mix.inputs[2])
    cr = n.new('ShaderNodeValToRGB')
    cr.color_ramp.elements[0].color = (*hexc(dark), 1)
    cr.color_ramp.elements[1].color = (*hexc(light), 1)
    cr.color_ramp.elements[0].position = 0.25
    cr.color_ramp.elements[1].position = 0.85
    l.new(mix.outputs[0], cr.inputs['Fac'])
    l.new(cr.outputs['Color'], b.inputs['Base Color'])
    bm = n.new('ShaderNodeBump')
    bm.inputs['Strength'].default_value = 0.08
    l.new(nz.outputs['Fac'], bm.inputs['Height'])
    l.new(bm.outputs[0], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = 0.45
    b.inputs['Coat Roughness'].default_value = 0.12
    return m


def shadow_catcher(size=40.0, z=0.0):
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, z))
    p = bpy.context.object
    p.is_shadow_catcher = True
    return p


def hide_from_camera(obj):
    obj.visible_camera = False


def render(path, ss=1, size=None):
    """Render to path; if ss>1, supersampled render is downsampled with ImageMagick."""
    sc = bpy.context.scene
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path if ss == 1 else path + ".ss.png"
    sc.render.filepath = tmp
    bpy.ops.render.render(write_still=True)
    if ss != 1:
        w, h = size
        subprocess.check_call(['magick', tmp, '-filter', 'Lanczos', '-resize', '%dx%d!' % (w, h), '-strip', path])
        os.remove(tmp)


def new_scene(w, h, samples=64, ss=1):
    reset()
    sc = setup_render(w, h, samples, ss)
    return sc


def save_blend(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=path)


def shadow_scene(w, h, cam_scale, ss=2, samples=64, angle=0.22, loc=(0, 0, 20), direction=(0.5, -0.5, -0.85)):
    """Scene for shadow-only sprites: sun only (world black) + shadow catcher; alpha = sun shadow."""
    new_scene(w, h, samples=samples, ss=ss)
    world((0, 0, 0), 0.0)
    sun(direction, 3.0, angle)
    ortho_cam(cam_scale, loc=loc)
    shadow_catcher(60, 0)


def finish_shadow(path, opacity=0.55):
    """Make the rendered shadow pure black with alpha scaled by opacity (shadow colour is baked, tint via modulate)."""
    subprocess.check_call(['magick', path, '-channel', 'RGB', '-evaluate', 'multiply', '0', '+channel',
                           '-channel', 'A', '-evaluate', 'multiply', str(opacity), '+channel', path])
