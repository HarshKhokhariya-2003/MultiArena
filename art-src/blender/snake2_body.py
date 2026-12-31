"""Seamless body strips: snake2_body_<skin>.png 72x56 (tile along the long axis = V/ y). blender -b --python snake2_body.py [-- skinid ...]"""
import bpy, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from snake2_lib import *
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
W, H = 72, 56
for sk in SKINS:
    if argv and sk['id'] not in argv: continue
    new_scene(W, H, samples=SAMPLES, ss=3)
    lights(3.0, 0.55, 25)
    bpy.context.scene.cycles.use_denoising = False   # keep the tile perfectly periodic
    ortho_cam(W / PX, loc=(0, 0, 20))
    mat = skin_material(sk)
    # long tube along Y so lighting is uniform over the window (pattern is exactly periodic in y)
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=0.37, depth=8, rotation=(math.pi / 2, 0, 0))
    o = bpy.context.object; bpy.ops.object.transform_apply(rotation=True); o.data.materials.append(mat); bpy.ops.object.shade_smooth()
    bpy.context.scene.cycles.samples = 96
    render(os.path.join(OUT, 'snake2_body_%s.png' % sk['id']), ss=3, size=(W, H))
