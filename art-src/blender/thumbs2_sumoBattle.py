"""sumoBattle thumbnail (3D re-render): blender -b --python thumbs2_sumoBattle.py [-- W H samples]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from thumbs2_lib import *
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
W, H, SM = (int(argv[0]), int(argv[1]), int(argv[2])) if argv else (640, 480, 16)
sc = setup(W, H, SM)
sc.view_settings.view_transform = 'Standard'
world('#1B1410', 0.25)
area((0, -4, 7), (0, 0, 1), 420, 4, '#FFE2B8')
area((-5, -5, 3), (0, 0, 1), 200, 4, '#FFC9A0')
area((5, -4, 3), (0, 0, 1), 200, 4, '#C0D4FF')
# hall floor + dohyo
plane((0, 0, -0.35), (60, 40), mat('hall', '#3A2A1E', 0.7))
clay = mat('clay', '#9C7549', 0.95)
cyl((0, 0, -0.35), (0, 0, 0.0), 3.5, clay, verts=96)
ell((0, 0, 0.0), (3.35, 3.35, 0.012), mat('sandtop', '#B8905E', 0.95))
bpy.ops.mesh.primitive_torus_add(major_radius=2.7, minor_radius=0.09, major_segments=96, minor_segments=14, location=(0, 0, 0.04))
tr = bpy.context.active_object; bpy.ops.object.shade_smooth(); tr.data.materials.append(mat('straw', '#C9A24A', 0.85))
for i in range(64):
    a = i / 64 * 2 * math.pi
    ell((2.7 * math.cos(a), 2.7 * math.sin(a), 0.04), (0.07, 0.04, 0.08), mat('strawD', '#8A6A22', 0.9), rot=(0, 0, math.degrees(a) + 40))
for x in (-0.2, 0.2):
    box((x, 0.1, 0.01), (0.1, 0.7, 0.012), mat('sline', '#F8F3E7', 0.8))
# wall lanterns / banners
for x, c in ((-4.0, '#F16A55'), (4.0, '#548EFF')):
    box((x, 8, 3.2), (1.2, 0.06, 3.6), mat('ban', c, 0.7), bevel=0.02)
for x in (-5.2, 5.2):
    ell((x, 7, 3.0), (0.4, 0.4, 0.55), mat('lant', '#FFB347', 0.5, emit='#FF8A2A', emit_strength=9))
    point((x, 6.5, 3.0), 400, '#FF9A3C', 0.2)
box((0, 9, 3), (40, 0.5, 8), mat('wallb', '#2A1D14', 0.9))

def wrestler(sx, skin_h, maw_h, expr):
    """sx=-1 left, faces +X."""
    f = -sx
    skin = mat('skin', skin_h, 0.55, sss=0.25); skin2 = mat('skin2', skin_h, 0.6)
    maw = mat('maw', maw_h, 0.5); mawd = mat('mawd', maw_h, 0.6); hair = mat('hair', '#15101F', 0.35)
    base = -sx * 0.0
    cx = sx * 0.92
    # legs: wide crouch
    hip = V((cx, 0, 0.95))
    for s in (-1, 1):
        foot = V((cx + f * 0.05 - f * 0.0, s * 0.72, 0.1))
        hp = hip + V((0, s * 0.28, -0.1))
        kn = ik(hp, foot + V((0, 0, 0.08)), 0.6, 0.55, V((f * 0.5, s * 1.0, 0.2)))
        cone(hp, kn, 0.27, 0.2, skin); ell(hp, (0.27,) * 3, skin); cone(kn, foot + V((0, 0, 0.08)), 0.19, 0.12, skin); ell(kn, (0.2,) * 3, skin)
        ell(foot + V((f * 0.12, 0, 0.0)), (0.3, 0.14, 0.1), skin2)
    # body
    ell(hip + V((f * 0.12, 0, 0.45)), (0.62, 0.74, 0.7), skin)       # big belly
    ell(hip + V((f * 0.05, 0, 0.95)), (0.55, 0.66, 0.42), skin)       # chest
    ell(hip + V((f * 0.0, 0, 0.1)), (0.55, 0.62, 0.3), maw)           # mawashi seat
    bpy.ops.mesh.primitive_torus_add(major_radius=0.7, minor_radius=0.1, major_segments=48, minor_segments=14, location=hip + V((f * 0.12, 0, 0.36)))
    bt = bpy.context.active_object; bt.scale = (0.86, 1.0, 1.0); bt.rotation_euler = (0, 0, 0); bpy.ops.object.shade_smooth(); bt.data.materials.append(maw)
    ell(hip + V((f * 0.55, 0, 0.2)), (0.05, 0.4, 0.34), maw)          # front apron
    for i in range(7):
        y = -0.3 + i * 0.1
        cone(hip + V((f * 0.6, y, 0.28)), hip + V((f * 0.62, y, -0.12)), 0.035, 0.028, mawd)
    # head
    hc = hip + V((f * 0.32, 0, 1.52))
    head(hc, 0.37, skin, hair, yaw=-f * 120, pitch=-4, roll=0, expr=expr, hair='bun')
    # arms: push forward onto the opponent's belly/shoulder
    for s in (-1, 1):
        sh = hip + V((f * 0.05, s * 0.6, 1.1))
        hand = V((0.18 * -f * 0 + f * -0.12, s * 0.42, 1.0)) if False else V((0.0 - f * 0.1, s * 0.5, 1.12))
        el = ik(sh, hand, 0.55, 0.5, V((-f * 0.3, s * 1.0, -0.2)))
        cone(sh, el, 0.2, 0.16, skin); ell(sh, (0.2,) * 3, skin); cone(el, hand, 0.16, 0.13, skin); ell(el, (0.165,) * 3, skin); ell(hand, (0.15,) * 3, skin)
wrestler(-1, '#EDB48A', '#F16A55', 'strain')
wrestler(1, '#E2A27A', '#548EFF', 'strain')
# dust
camera((0.0, -7.6, 2.4), (0, 0, 0.95), lens=36, fstop=3.2, focus=7.3)
render('sumoBattle')
