"""rockPaperScissors thumbnail: blender -b --python thumbs2_rockPaperScissors.py [-- W H samples]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from thumbs2_lib import *
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
W, H, SM = (int(argv[0]), int(argv[1]), int(argv[2])) if argv else (640, 480, 16)
sc = setup(W, H, SM)
sc.view_settings.view_transform = 'Standard'
sc.render.film_transparent = True
world('#202A44', 0.6)
area((-4, -7, 6), (0, 0, 1), 900, 5, '#FFEBD2')          # warm key
area((6, -3, 5), (0, 0, 1), 500, 4, '#8FB0FF')            # blue rim
area((-6, -2, 3), (0, 0, 1), 380, 3, '#FF9A85')           # coral rim
area((0, -7, -2), (0, 0, 1), 120, 6, '#FFFFFF')           # fill from below

def hand(skin_h, sleeve_h, cuff_h, pose, flip=1):
    root = bpy.data.objects.new('hand', None); link(root)
    skin = mat('skin', skin_h, 0.5, sss=0.35, spec=0.5)
    nail = mat('nail', '#F6D8CF', 0.25, coat=0.5)
    sleeve = mat('sleeve', sleeve_h, 0.65); cuff = mat('cuff', cuff_h, 0.5)
    P = root
    def S(p, r, m=skin): return ell(p, (r, r, r), m, parent=P)
    def Cn(a, b, ra, rb, m=skin): return cone(a, b, ra, rb, m, parent=P)
    # palm
    ell((0, 0.45, 0), (0.43, 0.46, 0.15), skin, parent=P)
    ell((0, 0.2, -0.02), (0.38, 0.3, 0.14), skin, parent=P)           # heel
    ell((0.28 * flip, 0.28, 0.06), (0.15, 0.22, 0.1), skin, parent=P)  # thumb pad
    # wrist + forearm + sleeve
    Cn((0, 0.05, -0.02), (0, -0.55, -0.04), 0.29, 0.31)
    Cn((0, -0.45, -0.04), (0, -1.0, -0.06), 0.4, 0.48, sleeve)
    Cn((0, -0.2, -0.03), (0, -0.48, -0.04), 0.37, 0.4, cuff)
    Cn((0, -1.0, -0.06), (0, -3.5, -0.1), 0.48, 0.55, sleeve)
    S((0, -0.45, -0.04), 0.4, cuff)
    # fingers
    xs = [(-0.3, 0.62, 0.30, 0.2, 0.17, 0.085), (-0.1, 0.9, 0.33, 0.22, 0.18, 0.09), (0.1, 0.88, 0.31, 0.21, 0.17, 0.088), (0.3, 0.78, 0.26, 0.16, 0.14, 0.078)]
    xs[0], xs[1], xs[2], xs[3] = (0.3 * flip, 0.78, 0.26, 0.16, 0.14, 0.078), (0.1 * flip, 0.88, 0.31, 0.21, 0.17, 0.088), (-0.1 * flip, 0.9, 0.33, 0.22, 0.18, 0.09), (-0.3 * flip, 0.82, 0.30, 0.2, 0.17, 0.085)
    # order: pinky(0) ring(1) middle(2) index(3) for flip=1 (thumb on +x side => index at +x? thumb side is index side)
    names = ['pinky', 'ring', 'middle', 'index']
    # re-assign: thumb at +x*flip -> index at +x*flip
    fing = {}
    fing['index'] = (0.3 * flip, 0.82, 0.30, 0.2, 0.17, 0.088)
    fing['middle'] = (0.1 * flip, 0.89, 0.33, 0.22, 0.18, 0.09)
    fing['ring'] = (-0.1 * flip, 0.86, 0.31, 0.21, 0.17, 0.085)
    fing['pinky'] = (-0.3 * flip, 0.78, 0.25, 0.16, 0.14, 0.075)
    for nm, (bx, by, l1, l2, l3, r) in fing.items():
        splay, curls = pose[nm]
        r = r * 1.22
        base = V((bx, by, 0.0))
        S(base, r * 1.05)
        p = base; ang = 0.0
        sp = rad(splay * flip)
        dxy = V((-math.sin(sp), math.cos(sp), 0))
        rr = [r, r * 0.95, r * 0.9, r * 0.86]
        for k, (L, c) in enumerate(zip((l1, l2, l3), curls)):
            ang += rad(c)
            d = V((dxy.x * math.cos(ang), dxy.y * math.cos(ang), math.sin(ang)))
            q = p + d * L
            Cn(p, q, rr[k], rr[k + 1]); S(q, rr[k + 1])
            if k == 2:
                # nail on the back side of the tip
                nrm = V((0, 0, -1)) if True else None
                ell(q - d * 0.07 + V((0, 0, -0.0)) + (V(d.cross(V((1, 0, 0)))).normalized() * (-0.045)), (rr[3] * 0.9, 0.09, 0.035), nail, parent=P)
            p = q
    # thumb: list of joints in local coords
    for pts in pose['thumb']:
        pass
    th = [V((p[0] * flip, p[1], p[2])) for p in pose['thumb']]
    rt = [0.11, 0.1, 0.088, 0.08]
    S(th[0], 0.14)
    for k in range(len(th) - 1):
        Cn(th[k], th[k + 1], rt[k], rt[k + 1]); S(th[k + 1], rt[k + 1])
    ell(th[-1] + V((0, 0, 0)), (0.05, 0.05, 0.03), nail, parent=P)
    return root

# poses: finger: (splay_deg, (curl1, curl2, curl3))
ROCK = dict(index=(0, (92, 98, 75)), middle=(0, (95, 100, 72)), ring=(0, (95, 100, 72)), pinky=(0, (92, 100, 70)),
            thumb=[(0.36, 0.22, 0.08), (0.2, 0.46, 0.42), (-0.12, 0.6, 0.5), (-0.3, 0.62, 0.42)])
PAPER = dict(index=(-9, (4, 4, 3)), middle=(-2, (2, 3, 3)), ring=(6, (3, 4, 3)), pinky=(15, (5, 5, 3)),
             thumb=[(0.36, 0.22, 0.04), (0.6, 0.42, 0.05), (0.8, 0.64, 0.05), (0.9, 0.84, 0.05)])
SCISS = dict(index=(-22, (6, 3, 2)), middle=(8, (4, 3, 2)), ring=(0, (95, 100, 72)), pinky=(0, (92, 100, 70)),
             thumb=[(0.36, 0.22, 0.08), (0.2, 0.46, 0.4), (-0.02, 0.58, 0.46), (-0.16, 0.62, 0.4)])

def place(h, loc, tilt, scale=1.0, yaw=0):
    h.location = loc
    h.rotation_euler = (rad(90), rad(tilt), rad(yaw))
    h.scale = (scale,) * 3

rock = hand('#EDBE97', '#F16A55', '#F8F3E7', ROCK, flip=-1)
sci = hand('#9B633F', '#548EFF', '#F8F3E7', SCISS, flip=1)
pap = hand('#C98E63', '#36B98A', '#F8F3E7', PAPER, flip=1)
place(rock, (-1.55, -0.6, -0.75), 18, 1.0, yaw=0)
place(sci, (1.55, -0.6, -0.75), -18, 1.0, yaw=0)
place(pap, (0.0, 0.5, -0.65), 0, 1.0)

camera((0.0, -5.9, -0.3), (0, 0, -0.38), lens=40)
render('rockPaperScissors')
