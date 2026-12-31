"""Shared helpers for Spinner Battle sprite scripts (run inside Blender -b)."""
import bpy, bmesh, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(ROOT, 'multiarena-godot', 'assets', 'sprites', 'spinner')


def studio_world(top=1.6, horizon=0.12, tint=(0.80, 0.86, 1.0)):
    """Rotation-symmetric dome: bright zenith, dark horizon -> metal reads with soft rings."""
    w = bpy.data.worlds.new("SW")
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    for n in list(nt.nodes):
        if n.type != 'OUTPUT_WORLD':
            nt.nodes.remove(n)
    out = nt.nodes['World Output']
    bg = nt.nodes.new('ShaderNodeBackground')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    nt.links.new(sep.outputs['Z'], ramp.inputs['Fac'])
    e = ramp.color_ramp.elements
    e[0].position = 0.5; e[0].color = (horizon * tint[0], horizon * tint[1], horizon * tint[2], 1)
    e[1].position = 1.0; e[1].color = (top * tint[0], top * tint[1], top * tint[2], 1)
    nt.links.new(ramp.outputs['Color'], bg.inputs[0])
    nt.links.new(bg.outputs[0], out.inputs[0])


def poly_prism(name, pts, z0, z1, mat=None, bevel=0.012, rot=0.0):
    """pts: list of (r, deg) polar points forming a closed polygon. Extruded z0..z1."""
    bm = bmesh.new()
    vs = []
    for r, d in pts:
        a = math.radians(d + rot)
        vs.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z0)))
    f = bm.faces.new(vs)
    ret = bmesh.ops.extrude_face_region(bm, geom=[f])
    vv = [e for e in ret['geom'] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(0, 0, z1 - z0), verts=vv)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    if bevel > 0:
        m = o.modifiers.new('bev', 'BEVEL'); m.width = bevel; m.segments = 3
        m.limit_method = 'ANGLE'
        apply_mod(o, 'bev')
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    bpy.ops.object.shade_smooth()
    if mat:
        o.data.materials.append(mat)
    return o


def disc(name, r, z0, z1, mat, verts=96, bevel=0.012, x=0, y=0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=z1 - z0, location=(x, y, (z0 + z1) / 2))
    o = bpy.context.object; o.name = name
    if bevel > 0:
        m = o.modifiers.new('bev', 'BEVEL'); m.width = min(bevel, r * 0.4); m.segments = 3
        m.limit_method = 'ANGLE'
        apply_mod(o, 'bev')
    bpy.ops.object.shade_smooth()
    o.data.materials.append(mat)
    return o


def ring(name, r_out, r_in, z0, z1, mat, verts=96, bevel=0.012):
    o = disc(name, r_out, z0, z1, mat, verts, bevel=0)
    c = disc('cut', r_in, z0 - 0.1, z1 + 0.1, mat, verts, bevel=0)
    boolean_cut(o, [c])
    bpy.data.objects.remove(c, do_unlink=True)
    if bevel > 0:
        m = o.modifiers.new('bev', 'BEVEL'); m.width = bevel; m.segments = 3
        m.limit_method = 'ANGLE'
        apply_mod(o, 'bev')
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.shade_smooth()
    return o


def brushed_steel(name, color=(0.62, 0.66, 0.72), rough=0.32, aniso=0.0):
    m = principled(name, color, rough=rough, metallic=1.0)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (90, 4, 1)
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 6.0; nz.inputs['Detail'].default_value = 8
    bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = 0.06
    nt.links.new(tc.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], nz.inputs[0])
    nt.links.new(nz.outputs['Fac'], bm.inputs['Height']); nt.links.new(bm.outputs[0], b.inputs['Normal'])
    return m
