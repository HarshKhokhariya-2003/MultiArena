"""Goal frame + net layers rendered with the game's own pinhole camera (PenPhysics: cam (0,2.6,-3.5), focal 640, centre (180,106), 360x640 logical).
blender -b --python penalty2_goal.py   -> scratch renders at 4 px / logical px, cropped region y 95..235"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from penalty2_lib import *

W_L, H_L = 360, 640; K = 4                      # 4 px per logical px (supersample of the 2x deliverable)
Y0, Y1 = 90, 240                                # logical rows kept
HW, GH, GZ, ND, PR = 3.66, 2.44, 11.0, 2.0, 0.06

def G(x, y, z): return (x, z, y)                # game (x, up, forward) -> blender (x, forward, up)

def camera_render(path):
    sc = bpy.context.scene
    sc.render.resolution_x = W_L * K; sc.render.resolution_y = H_L * K
    sc.render.use_border = True; sc.render.use_crop_to_border = True
    sc.render.border_min_x = 0.0; sc.render.border_max_x = 1.0
    sc.render.border_min_y = 1 - Y1 / H_L; sc.render.border_max_y = 1 - Y0 / H_L
    finish(path, G(0, 2.6, -3.5), lens=640.0 / 360.0 * 36.0, shift=(0, -(H_L / 2 - 106) / W_L))

def net_panel(c00, c10, c01, c11, nx, ny, m, th=0.008):
    verts = []; faces = []
    for j in range(ny + 1):
        for i in range(nx + 1):
            a = V(c00).lerp(V(c10), i / nx); b = V(c01).lerp(V(c11), i / nx); verts.append(tuple(a.lerp(b, j / ny)))
    for j in range(ny):
        for i in range(nx):
            k = j * (nx + 1) + i; faces.append((k, k + 1, k + nx + 2, k + nx + 1))
    me = bpy.data.meshes.new('net'); me.from_pydata(verts, [], faces); me.update()
    o = bpy.data.objects.new('net', me); link(o)
    md = o.modifiers.new('w', 'WIREFRAME'); md.thickness = th; md.use_replace = True; md.use_even_offset = True
    o.data.materials.append(m)
    return o

def flat_panel(c00, c10, c01, c11, m):
    me = bpy.data.meshes.new('fp'); me.from_pydata([c00, c10, c11, c01], [], [(0, 1, 2, 3)]); me.update()
    o = bpy.data.objects.new('fp', me); link(o); o.data.materials.append(m); return o

def light_rig():
    area((-6, -2, 8), (0, 11, 1), 3500, 8, '#FFF4E6')
    area((7, 0, 5), (0, 11, 1), 900, 8, '#CFE0FF')
    world('#9AA6BD', 0.8)

def frame():
    post = mat('post', '#FFFFFF', 0.28, coat=0.6, spec=0.5)
    stripe = mat('stripe', '#2A2F3A', 0.4)
    px = HW + PR; by = GH + PR
    for s in (-1, 1):
        tube(G(s * px, 0, GZ), G(s * px, by, GZ), PR, PR, post, seg=32)
        tube(G(s * px, by, GZ), G(s * px, 0, GZ + ND), 0.028, 0.028, post, seg=12)      # rear diagonal
        # feet collars + dark base bands
    tube(G(-px, by, GZ), G(px, by, GZ), PR, PR, post, seg=32)
    bpy.ops.mesh.primitive_plane_add(size=80, location=G(0, 0, 15)); gp = bpy.context.object
    gp.is_shadow_catcher = True

def nets_back():
    nm = mat('net', '#FFFFFF', 0.8, spec=0.1)
    dark = mat('dark', '#05080C', 1.0)
    dark.blend_method = 'BLEND' if hasattr(dark, 'blend_method') else None
    b = dark.node_tree.nodes['Principled BSDF']; b.inputs['Alpha'].default_value = 0.32
    z2 = GZ + ND
    flat_panel(G(-HW, 0, z2), G(HW, 0, z2), G(-HW, GH, z2), G(HW, GH, z2), dark)
    NX, NY = 42, 16
    net_panel(G(-HW, 0, z2), G(HW, 0, z2), G(-HW, GH, z2), G(HW, GH, z2), NX, NY, nm)
    fr = mat('rear', '#E6E9EE', 0.4)
    tube(G(-HW, GH, z2), G(HW, GH, z2), 0.022, 0.022, fr); tube(G(-HW, 0, z2), G(HW, 0, z2), 0.022, 0.022, fr)
    for s in (-1, 1): tube(G(s * HW, 0, z2), G(s * HW, GH, z2), 0.022, 0.022, fr)
    tube(G(-HW, 0, GZ), G(-HW, 0, z2), 0.02, 0.02, fr); tube(G(HW, 0, GZ), G(HW, 0, z2), 0.02, 0.02, fr)

def nets_side():
    nm = mat('net', '#FFFFFF', 0.8, spec=0.1)
    z2 = GZ + ND
    for s in (-1, 1):
        net_panel(G(s * HW, 0, GZ), G(s * HW, 0, z2), G(s * HW, GH, GZ), G(s * HW, GH, z2), 10, 12, nm)
    net_panel(G(-HW, GH, GZ), G(HW, GH, GZ), G(-HW, GH, z2), G(HW, GH, z2), 42, 10, nm)

def main():
    which = os.environ.get('PEN_GOAL', 'frame,back,side').split(',')
    for w in which:
        setup(W_L * K, H_L * K, 48 if w != 'frame' else 64)
        light_rig()
        {'frame': frame, 'back': nets_back, 'side': nets_side}[w]()
        camera_render(os.path.join(TMP, f'goal_{w}.png'))
        print('done', w)
main()
