"""Shared helpers for the arcade2 (Hungry Hippos / Triple Match / Number Clash / Line Them Up / Tug of War) Blender scripts.
Run inside Blender: blender -b --python script.py -- <outdir> [args]. Import with sys.path insert of this directory."""
import bpy, math, os, sys, bmesh
from mathutils import Vector

rad = math.radians


def lin(h):
    h = h.lstrip('#')
    return tuple((int(h[i:i + 2], 16) / 255.0) ** 2.2 for i in (0, 2, 4))


def args():
    return sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []


def reset(res_x, res_y, samples=48, bounces=6):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    try:
        sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception:
        pass
    sc.cycles.max_bounces = bounces
    sc.cycles.transparent_max_bounces = 12
    sc.render.resolution_x = res_x
    sc.render.resolution_y = res_y
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    return sc


def set_world(color=(0.7, 0.74, 0.85), strength=0.9):
    bg = bpy.context.scene.world.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (*color, 1)
    bg.inputs['Strength'].default_value = strength


def sun(name, pos, energy, angle=25, color=(1, 1, 1)):
    ld = bpy.data.lights.new(name, 'SUN')
    ld.energy = energy
    ld.angle = rad(angle)
    ld.color = color
    o = bpy.data.objects.new(name, ld)
    bpy.context.scene.collection.objects.link(o)
    o.location = pos
    o.rotation_euler = (Vector((0, 0, 0)) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    return o


def area(name, pos, energy, size=3.0, target=(0, 0, 0), color=(1, 1, 1)):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.energy = energy
    ld.size = size
    ld.color = color
    o = bpy.data.objects.new(name, ld)
    bpy.context.scene.collection.objects.link(o)
    o.location = pos
    o.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    return o


def studio(strength=0.8):
    set_world((0.72, 0.76, 0.86), strength)
    sun('key', (-3, -4, 8), 3.2, 20, (1.0, 0.96, 0.9))
    sun('fill', (4, -1, 4), 0.7, 40, (0.85, 0.9, 1.0))
    sun('rim', (0, 5, 5), 0.8, 30)


def ortho(scale, loc, rot_deg, shift=(0, 0)):
    cam = bpy.data.cameras.new('cam')
    cam.type = 'ORTHO'
    cam.ortho_scale = scale
    cam.shift_x, cam.shift_y = shift
    cam.clip_start = 0.1
    cam.clip_end = 100
    o = bpy.data.objects.new('cam', cam)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = tuple(rad(a) for a in rot_deg)
    bpy.context.scene.camera = o
    return o


def tilt_cam(scale, tilt_deg, dist=14.0, target=(0, 0, 0), shift=(0, 0)):
    """Camera looks from -Y towards +Y, pitched tilt_deg off vertical (0 = straight down)."""
    t = rad(tilt_deg)
    loc = (target[0], target[1] - dist * math.sin(t), target[2] + dist * math.cos(t))
    return ortho(scale, loc, (tilt_deg, 0, 0), shift)


def mat(name, color, rough=0.4, metal=0.0, coat=0.0, coat_rough=0.05, trans=0.0, ior=1.45, emit=None, emit_str=1.0, sheen=0.0, spec=0.5):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    c = color if len(color) == 4 else (*color, 1)
    b.inputs['Base Color'].default_value = c
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    for k, v in (('Coat Weight', coat), ('Coat Roughness', coat_rough), ('Transmission Weight', trans), ('IOR', ior), ('Specular IOR Level', spec), ('Sheen Weight', sheen)):
        if k in b.inputs:
            b.inputs[k].default_value = v
    if emit is not None:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = emit_str
    return m


def assign(o, m):
    o.data.materials.clear()
    o.data.materials.append(m)
    return o


def smooth(o):
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def sphere(name, loc, r, m=None, scale=(1, 1, 1), seg=48):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=seg, ring_count=seg // 2)
    o = bpy.context.object
    o.name = name
    o.scale = scale
    smooth(o)
    if m:
        assign(o, m)
    return o


def cyl(name, loc, r, depth, m=None, rot=(0, 0, 0), seg=48, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, location=loc, rotation=tuple(rad(a) for a in rot), vertices=seg)
    o = bpy.context.object
    o.name = name
    o.scale = scale
    smooth(o)
    if m:
        assign(o, m)
    return o


def capsule(name, p0, p1, r0, r1, m=None, seg=24):
    """Tapered capsule between two points (cone + spheres)."""
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    L = d.length
    bpy.ops.mesh.primitive_cone_add(radius1=r0, radius2=r1, depth=L, location=(p0 + p1) / 2, vertices=seg)
    o = bpy.context.object
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    o.name = name
    smooth(o)
    if m:
        assign(o, m)
    s0 = sphere(name + 'a', p0, r0, m, seg=seg)
    s1 = sphere(name + 'b', p1, r1, m, seg=seg)
    return [o, s0, s1]


def bevel(o, w=0.03, seg=3):
    mod = o.modifiers.new('bev', 'BEVEL')
    mod.width = w
    mod.segments = seg
    mod.limit_method = 'ANGLE'
    return mod


def subsurf(o, lv=2):
    mod = o.modifiers.new('ss', 'SUBSURF')
    mod.levels = lv
    mod.render_levels = lv
    smooth(o)


def poly_prism(name, pts, z0, z1, m=None, bev=0.0, bev_seg=4):
    """Extrude 2D polygon (list of (x,y)) between z0 and z1."""
    me = bpy.data.meshes.new(name)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, z0)) for x, y in pts]
    bm.faces.new(vs)
    bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    res = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:])
    ve = [e for e in res['geom'] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=ve, vec=(0, 0, z1 - z0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    if m:
        assign(o, m)
    if bev > 0:
        mod = o.modifiers.new('bev', 'BEVEL')
        mod.width = bev
        mod.segments = bev_seg
        mod.limit_method = 'NONE'
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        bpy.ops.object.modifier_apply(modifier=mod.name)
        flat_smooth(o)
    return o


def flat_smooth(o, ang=35):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.shade_smooth_by_angle(angle=rad(ang))


def rounded_box(name, w, h, d, r, loc=(0, 0, 0), m=None, seg=6):
    """Rounded-rectangle slab (w x h in XY, thickness d in Z), with a soft bevel."""
    pts = []
    n = 10
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(n + 1):
            a = rad(a0 + 90 * i / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    o = poly_prism(name, pts, -d / 2, d / 2, m, bev=min(d * 0.35, r * 0.4), bev_seg=seg)
    o.location = loc
    return o


def render(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def save_blend(path):
    bpy.ops.wm.save_as_mainfile(filepath=path)


def noise_bump(m, scale=40.0, strength=0.05):
    nt = m.node_tree
    n = nt.nodes.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value = scale
    n.inputs['Detail'].default_value = 6
    b = nt.nodes.new('ShaderNodeBump')
    b.inputs['Strength'].default_value = strength
    nt.links.new(n.outputs['Fac'], b.inputs['Height'])
    nt.links.new(b.outputs['Normal'], nt.nodes['Principled BSDF'].inputs['Normal'])
