"""Blender-side helpers for Mini Golf 2 art (1 Blender unit == 1 course unit). Run inside `blender -b --python`."""
import bpy, bmesh, math, os, sys, random, json
from mathutils import Vector, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

OUT = "/Users/harshkhokhariya/Desktop/MultiArena/multiarena-godot/assets/sprites/golf2"
SUN_DIR = (0.55, -0.5, -0.85)          # light from upper-left -> shadows fall to lower right on screen


def new_scene(w, h, ppu, tilt_deg=0.0, shadow=True, samples=48, ss=2, ambient=0.65, sun_strength=3.4, sun_angle=0.22,
              anchor=(0.5, 0.5), sun_color=(1.0, 0.97, 0.9), world_col=(0.85, 0.92, 1.0)):
    """Fresh scene; ortho camera; origin projects to `anchor` (fractions of the image, y from top)."""
    reset()
    setup_render(w, h, samples, ss)
    world(world_col, ambient)
    sun(SUN_DIR, sun_strength, sun_angle, sun_color)
    t = math.radians(tilt_deg)
    d = 60.0
    cam = ortho_cam(max(w, h) / ppu, loc=(0, -d * math.sin(t), d * math.cos(t)), rot=(t, 0, 0))
    # shift so the world origin lands on `anchor`
    m = max(w, h)
    cam.data.shift_x = (0.5 - anchor[0]) * w / m
    cam.data.shift_y = (anchor[1] - 0.5) * h / m * (1.0 / math.cos(t) if t else 1.0) * 0 + (anchor[1] - 0.5) * h / m
    if shadow:
        bpy.ops.mesh.primitive_plane_add(size=600, location=(0, 0, 0))
        p = bpy.context.object; p.is_shadow_catcher = True
    return cam


def mat(hexcol, rough=0.55, metal=0.0, coat=0.0, emit=None, emit_strength=0.0, alpha=None, spec=0.5, **kw):
    m = principled("m", hexc(hexcol), rough, metal, coat, spec)
    b = m.node_tree.nodes['Principled BSDF']
    if emit:
        b.inputs['Emission Color'].default_value = (*hexc(emit), 1)
        b.inputs['Emission Strength'].default_value = emit_strength
    if alpha is not None:
        b.inputs['Alpha'].default_value = alpha
    return m


def smooth(o, sub=0, auto=False):
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    if auto:
        bpy.ops.object.shade_auto_smooth(angle=math.radians(40)) if hasattr(bpy.ops.object, 'shade_auto_smooth') else bpy.ops.object.shade_smooth()
    else:
        bpy.ops.object.shade_smooth()
    if sub:
        m = o.modifiers.new("s", 'SUBSURF'); m.levels = sub; m.render_levels = sub
    o.select_set(False)


def sph(x, y, z, r, m, sx=1, sy=1, sz=1, seg=32, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=max(8, seg // 2), radius=r, location=(x, y, z))
    o = bpy.context.object; o.scale = (sx, sy, sz); o.rotation_euler = rot; o.data.materials.append(m); smooth(o)
    return o


def cyl(x, y, z0, h, r1, r2, m, verts=32, rot=(0, 0, 0), flat=False):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=h, location=(x, y, z0 + h / 2))
    o = bpy.context.object; o.rotation_euler = rot; o.data.materials.append(m)
    if not flat:
        smooth(o)
    return o


def bx(x, y, z0, sx, sy, h, m, bev=0.0, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(location=(x, y, z0 + h / 2))
    o = bpy.context.object; o.scale = (sx / 2, sy / 2, h / 2); o.rotation_euler = rot
    bpy.ops.object.transform_apply(scale=True); o.data.materials.append(m)
    if bev > 0:
        mo = o.modifiers.new("b", 'BEVEL'); mo.width = bev; mo.segments = 3
    smooth(o)
    return o


def blob(x, y, z, r, m, seed=0, amp=0.25, freq=1.4, sx=1, sy=1, sz=1, sub=3, facet=False):
    """Lumpy icosphere (rocks, bushes, snow piles)."""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1.0, location=(x, y, z))
    o = bpy.context.object
    for v in o.data.vertices:
        n = noise.noise(v.co * freq + Vector((seed * 7.3, seed * 3.1, seed * 1.7)))
        v.co *= (1 + amp * n)
    o.scale = (r * sx, r * sy, r * sz); o.data.materials.append(m)
    if not facet:
        smooth(o)
    return o


def cone(x, y, z0, h, r, m, verts=24, flat=False):
    return cyl(x, y, z0, h, r, 0.0, m, verts, flat=flat)


def join(objs, name="obj"):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    return bpy.context.object


def torus(x, y, z, R, r, m, rot=(0, 0, 0), seg=48, minor=16):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=seg, minor_segments=minor, location=(x, y, z))
    o = bpy.context.object; o.rotation_euler = rot; o.data.materials.append(m); smooth(o)
    return o


def tube(points, r, m, bevel_res=6):
    cu = bpy.data.curves.new("c", 'CURVE'); cu.dimensions = '3D'
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(points) - 1)
    for i, p in enumerate(points):
        bp = sp.bezier_points[i]; bp.co = p; bp.handle_left_type = 'AUTO'; bp.handle_right_type = 'AUTO'
    cu.bevel_depth = r; cu.bevel_resolution = bevel_res; cu.use_fill_caps = True
    o = bpy.data.objects.new("t", cu); bpy.context.collection.objects.link(o); o.data.materials.append(m)
    return o


def go(path, w, h, ss=2):
    """Render; ss supersample then Lanczos down to w x h."""
    render(os.path.join(OUT, path), ss, (w, h))
