"""Penalty Shootout 2 sprite helpers (run inside blender -b). Original, Blender-rendered."""
import bpy, math, os, sys
from mathutils import Vector, Quaternion
V = Vector
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(os.path.join(HERE, '..', '..', 'multiarena-godot', 'assets', 'sprites', 'penalty2'))
TMP = '/private/tmp/claude-501/s/955192614905/scratchpad/pen2'
os.makedirs(OUT, exist_ok=True); os.makedirs(TMP, exist_ok=True)

def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

def mat(name, hexc, rough=0.5, metal=0.0, sheen=0.0, coat=0.0, spec=0.4, emit=None, es=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*lin(hexc), 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Specular IOR Level'].default_value = spec
    if sheen: b.inputs['Sheen Weight'].default_value = sheen
    if coat:
        b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = 0.08
    if emit:
        b.inputs['Emission Color'].default_value = (*lin(emit), 1); b.inputs['Emission Strength'].default_value = es
    return m

def setup(w, h, samples=48):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples
    sc.cycles.use_denoising = True; sc.cycles.max_bounces = 6; sc.cycles.sample_clamp_indirect = 6
    sc.render.resolution_x = w; sc.render.resolution_y = h; sc.render.resolution_percentage = 100
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    return sc

def world(hexc, strength):
    w = bpy.data.worlds.new('W'); bpy.context.scene.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (*lin(hexc), 1); bg.inputs[1].default_value = strength

def area(loc, target, energy, size, color='#FFFFFF'):
    bpy.ops.object.light_add(type='AREA', location=loc)
    a = bpy.context.object; a.data.energy = energy; a.data.size = size; a.data.color = lin(color)
    a.rotation_euler = (V(target) - V(loc)).to_track_quat('-Z', 'Y').to_euler(); return a

def link(o):
    if o.name not in bpy.context.scene.collection.objects:
        bpy.context.scene.collection.objects.link(o)

def clear():
    for o in list(bpy.data.objects):
        if o.type in ('MESH', 'CURVE'): bpy.data.objects.remove(o, do_unlink=True)

def shade(o, m):
    bpy.ops.object.shade_smooth()
    o.data.materials.clear(); o.data.materials.append(m)

def sphere(c, r, m, scale=(1, 1, 1), seg=32):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=c, segments=seg, ring_count=seg // 2)
    o = bpy.context.object; o.scale = scale; shade(o, m); return o

def tube(a, b, r0, r1, m, seg=24, caps=True, squash=1.0):
    """Tapered cylinder from a to b with spherical end caps."""
    a = V(a); b = V(b); d = b - a; L = d.length
    if L < 1e-5: return sphere(a, r0, m)
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r0, radius2=r1, depth=L, location=(a + b) / 2)
    o = bpy.context.object
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = V((0, 0, 1)).rotation_difference(d.normalized())
    shade(o, m)
    if caps:
        sphere(a, r0, m, seg=seg); sphere(b, r1, m, seg=seg)
    return o

def finish(path, cam_loc, ortho=None, lens=None, shift=(0, 0), rot=None, fit='HORIZONTAL'):
    bpy.ops.object.camera_add(location=cam_loc)
    c = bpy.context.object
    c.rotation_euler = rot if rot else (math.pi / 2, 0, 0)
    c.data.sensor_fit = fit
    if ortho:
        c.data.type = 'ORTHO'; c.data.ortho_scale = ortho
    else:
        c.data.lens = lens; c.data.sensor_width = 36
    c.data.shift_x, c.data.shift_y = shift
    c.data.clip_start = 0.05; c.data.clip_end = 200
    bpy.context.scene.camera = c
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(c, do_unlink=True)

def downscale(src, dst, size, crop=None):
    from PIL import Image
    im = Image.open(src).convert('RGBA')
    if crop: im = im.crop(crop)
    im = im.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')
    im.save(dst, optimize=True)
