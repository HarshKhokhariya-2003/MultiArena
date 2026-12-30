"""tugOfWar thumbnail: blender -b --python thumbs2_tugOfWar.py [-- W H samples]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from thumbs2_lib import *
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
W, H, SM = (int(argv[0]), int(argv[1]), int(argv[2])) if argv else (640, 480, 16)
sc = setup(W, H, SM)
sc.view_settings.view_transform = 'Standard'
world('#7FA6D8', 0.9)
sun((0.5, 0.45, -0.55), 4.2, '#FFE7C2', 0.06)
area((-4, -6, 5), (0, 0, 1), 260, 7, '#CFE0FF')

# ground: trampled grass + mud disc
g = plane((0, 0, 0), (80, 60), grass_material('#5AB062', '#348445', stripe=0.9))
mud = mat('mud', '#7A5232', 0.95)
ell((0, 0, 0.0), (1.5, 0.7, 0.01), mud, name='mudpatch')
ell((0, 0, 0.0), (0.9, 0.45, 0.02), mat('mud2', '#5B3A22', 0.9), name='mudcore')
box((0, 0, 0.012), (0.07, 1.6, 0.01), mat('line', '#F8F3E7', 0.8))   # centre line

skinA = mat('skinA', '#E9B58B', 0.55, sss=0.2)
skinB = mat('skinB', '#8A5532', 0.55, sss=0.2)
def fighter(sx, skin, shirt_h, hair_h, hairstyle, band_h=None):
    """sx=-1: left side leaning to -X, rope is on +X side."""
    shirt = mat('shirt', shirt_h, 0.6)
    shirt_d = mat('shirt_d', shirt_h, 0.6)
    pants = mat('pants', '#1C2748', 0.65)
    shoe = mat('shoe', '#F8F3E7', 0.5)
    sole = mat('sole', '#26211F', 0.7)
    hair = mat('hair', hair_h, 0.4)
    band = mat('band', band_h or '#F8F3E7', 0.6)
    t = rad(40)
    hx = sx * 1.55
    dirx = -sx                                # toward the rope
    hip = V((hx, 0, 0.8))
    d = V((-dirx * math.sin(t), 0, math.cos(t)))   # torso axis (leans away from rope)
    chest = hip + d * 0.62
    neck = hip + d * 0.80
    sh_c = hip + d * 0.62
    side = V((0, 1, 0))
    sh = [sh_c + side * 0.26, sh_c - side * 0.26]
    # torso: tapered capsule + belt
    cone(hip, chest, 0.24, 0.3, shirt)
    ell(hip, (0.25, 0.25, 0.25), shirt); ell(chest, (0.28, 0.34, 0.3), shirt)
    ell(hip + d * 0.05, (0.27, 0.3, 0.12), mat('belt', '#2A2A33', 0.5), rot=(0, math.degrees(math.atan2(d.x, d.z)) * -1, 0))
    # shoulder balls
    for s in sh: ell(s, (0.14, 0.14, 0.14), shirt)
    # head leaned forward: looking toward rope but face to camera slightly
    hc = neck + d * 0.26 + V((dirx * 0.12, 0, 0))
    cone(neck - d * 0.1, neck + d * 0.12, 0.1, 0.09, skin)
    head(hc, 0.31, skin, hair, yaw=-dirx * 140, pitch=-8, roll=0, expr='strain', hair=hairstyle, extra=band)
    # arms to rope
    ropeZ = 1.0
    for i, s in enumerate(sh):
        hand = V((hx + dirx * (0.82 + 0.1 * i), s.y * 0.55, ropeZ))
        el = ik(s, hand, 0.34, 0.33, V((0, -0.2 if i == 0 else 0.2, -1)))
        cone(s, el, 0.1, 0.085, shirt)         # sleeve
        cone(el, hand, 0.075, 0.065, skin)
        ell(el, (0.085, 0.085, 0.085), skin)
        ell(hand, (0.1, 0.1, 0.1), skin)
    # legs
    for i, (fx, y) in enumerate(((0.55, 0.14), (-0.1, -0.14))):
        foot = V((hx + dirx * fx, y, 0.1))
        hp = hip + V((0, y * 1.2, 0))
        kn = ik(hp, foot + V((0, 0, 0.1)), 0.45, 0.45, V((dirx * 1.0, 0, 0.2)))
        cone(hp, kn, 0.14, 0.11, pants); ell(hp, (0.14,) * 3, pants)
        cone(kn, foot + V((0, 0, 0.08)), 0.105, 0.075, pants); ell(kn, (0.11,) * 3, pants)
        # shoe
        ell(foot + V((dirx * 0.08, 0, 0.0)), (0.22, 0.11, 0.1), shoe, rot=(0, 0, 0))
        ell(foot + V((dirx * 0.08, 0, -0.06)), (0.23, 0.115, 0.04), sole)
    return hip

fighter(-1, skinA, '#F16A55', '#3B2316', 'band', '#F8F3E7')
fighter(1, skinB, '#548EFF', '#15110F', 'afro')

# rope: thick, slightly twisted look via two strands
rope_m = mat('rope', '#C9A24A', 0.85)
rope_d = mat('ropeD', '#8A6A22', 0.9)
N = 60
pts = []
cd = bpy.data.curves.new('rope', 'CURVE'); cd.dimensions = '3D'; cd.bevel_depth = 0.055; cd.bevel_resolution = 6
sp = cd.splines.new('POLY'); sp.points.add(N)
import math as _m
for i in range(N + 1):
    x = -3.2 + 6.4 * i / N
    z = 1.0 + 0.012 * (1 - (x / 3.2) ** 2) * -1
    sp.points[i].co = (x, 0, z, 1)
ro = bpy.data.objects.new('rope', cd); link(ro); cd.materials.append(rope_m)
# twist bands
for i in range(0, 64):
    x = -3.0 + 6.0 * i / 63
    ell((x, 0, 1.0), (0.025, 0.062, 0.062), rope_d, rot=(0, 0, 40))
# centre marker ribbon (gold flag)
box((0, 0, 0.78), (0.06, 0.02, 0.44), mat('flagpole', '#F3C66C', 0.4), bevel=0.01)
ell((0, 0, 1.0), (0.09, 0.09, 0.1), mat('flagknot', '#F3C66C', 0.4))
tri = box((0, 0, 0.66), (0.06, 0.02, 0.3), mat('ribbon', '#F8F3E7', 0.5), bevel=0.01)

# hills and trees backdrop
hill = mat('hill', '#3C8A52', 0.95); hill2 = mat('hill2', '#2C6B45', 0.95); trunk = mat('trunk', '#5B3A22', 0.9)
ell((-14, 34, -4), (22, 10, 9), hill2); ell((16, 30, -5), (20, 9, 9), hill)
import random; random.seed(4)
for i in range(26):
    x = random.uniform(-26, 26); y = random.uniform(16, 24)
    ell((x, y, 1.6), (1.6, 1.6, 2.2), mat('tree', random.choice(['#2F7A47', '#3A8C52', '#27663F']), 0.9))
camera((0.1, -6.6, 2.5), (0, 0, 0.62), lens=41, fstop=3.2, focus=6.9)
render('tugOfWar')
