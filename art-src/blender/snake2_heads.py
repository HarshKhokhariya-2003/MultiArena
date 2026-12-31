"""Head (160x176, facing UP) and tail-tip (96x128) sprites per skin, plus tongue.
Head anchor: game head position = pixel (80,96); neck joins body at bottom edge (y=176, width 72).
Tail anchor: top edge centre (48,0) joins the last body segment (width 72).
blender -b --python snake2_heads.py [-- skinid ...]"""
import bpy, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from snake2_lib import *
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
HW, HH = 160, 176
K = float(os.environ.get('K', 1.5))
TW, TH = 96, 128

def lum(h):
    r, g, b = [int(h.lstrip('#')[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return 0.3 * r + 0.59 * g + 0.11 * b

# head shape presets: skull(rx,ry,y), snout(rx,ry,y), jaw width scale
SHAPES = {
    'dragon': dict(sk=(0.50, 0.50, -0.02), sn=(0.30, 0.42, 0.40), ez=0.27, ex=0.31, ey=0.20),
    'round':  dict(sk=(0.56, 0.54, 0.00), sn=(0.38, 0.32, 0.38), ez=0.30, ex=0.33, ey=0.20),
    'viper':  dict(sk=(0.52, 0.42, -0.14), sn=(0.24, 0.50, 0.36), ez=0.27, ex=0.33, ey=0.10),
    'python': dict(sk=(0.50, 0.50, -0.04), sn=(0.34, 0.46, 0.36), ez=0.27, ex=0.31, ey=0.16),
    'cobra':  dict(sk=(0.44, 0.50, 0.00), sn=(0.30, 0.42, 0.34), ez=0.27, ex=0.28, ey=0.18),
    'frost':  dict(sk=(0.50, 0.44, -0.06), sn=(0.28, 0.48, 0.36), ez=0.27, ex=0.30, ey=0.14),
    'shadow': dict(sk=(0.46, 0.46, -0.04), sn=(0.26, 0.48, 0.38), ez=0.26, ex=0.28, ey=0.16),
    'runner': dict(sk=(0.58, 0.56, 0.02), sn=(0.36, 0.34, 0.40), ez=0.32, ex=0.34, ey=0.20),
}

BROW = {'dragon': 22, 'round': -4, 'viper': 26, 'python': 8, 'cobra': 18, 'frost': 10, 'shadow': 24, 'runner': -8}

def surf_z(o, x, y, rad=0.05):
    z = -9
    for v in o.data.vertices:
        if (v.co.x - x) ** 2 + (v.co.y - y) ** 2 < rad * rad and v.co.z > z: z = v.co.z
    return z

def eyes(sk, S, hd):
    ec = sk['eye_color']; dark = lum(ec) < 0.35
    glow = sk['eye'] == 'glow'
    scl = hexc('#F4F1E6') if dark else hexc(ec)
    if glow:
        sclm = emission('eyeg', hexc(ec), 1.7)
    else:
        sclm = principled('sclera', scl, 0.25, coat=0.6)
    pup = principled('pupil', hexc(ec) if dark else hexc('#06040A'), 0.15, coat=0.8)
    blk = principled('pblk', (0.01, 0.008, 0.012), 0.2)
    er = 0.155 if sk['eye'] in ('wide', 'round') else 0.135
    if sk['eye'] == 'wide': er = 0.175
    for sx in (-1, 1):
        zz = surf_z(hd, sx * S['ex'], S['ey']) - er * 0.30
        c = (sx * S['ex'], S['ey'], zz)
        ellipsoid('eye', c, (er, er * 1.05, er * 0.85), sclm)
        if sk['eye'] == 'slit':
            ellipsoid('pu', (c[0], c[1] + 0.005, c[2] + er * 0.72), (er * 0.2, er * 0.78, er * 0.2), blk)
        elif sk['eye'] == 'glow':
            ellipsoid('pu', (c[0], c[1] + 0.01, c[2] + er * 0.78), (er * 0.38, er * 0.38, er * 0.18), blk)
        else:
            pr = er * (0.62 if sk['eye'] == 'wide' else 0.5)
            ellipsoid('pu', (c[0], c[1] + 0.02, c[2] + er * 0.66), (pr, pr, pr * 0.4), pup if dark else blk)
            if dark:
                ellipsoid('pu2', (c[0], c[1] + 0.02, c[2] + er * 0.74), (pr * 0.5, pr * 0.5, pr * 0.3), blk)
        # catch-light
        ellipsoid('hl', (c[0] + 0.035, c[1] + 0.06, c[2] + er * 0.95), (er * 0.16, er * 0.16, er * 0.08), emission('hl', (1, 1, 1), 8.0))
        # brow / eyelid ridge for expression
        ellipsoid('brow', (c[0] + sx * 0.01, c[1] + er * 0.95, c[2] + er * 0.25), (er * 1.2, er * 0.26, er * 0.5), S['mat'],
                  rot=(0, 0, math.radians(sx * BROW[sk['head']])))

def extras(sk, S, secm, glowm, hd):
    h = sk['head']
    zt = lambda x, y: surf_z(hd, x, y, 0.08)
    z = 0.12
    if h == 'dragon':
        for sx in (-1, 1):
            cone('horn', (sx * 0.26, -0.10, zt(sx * 0.26, -0.10) - 0.03), 0.085, 0.01, 0.62, secm, rot=(math.radians(90 + 12), 0, math.radians(sx * -32)))
            cone('hornb', (sx * 0.38, -0.34, zt(sx * 0.38, -0.34) - 0.02), 0.05, 0.005, 0.30, secm, rot=(math.radians(90 + 5), 0, math.radians(sx * -60)))
            # jaw spike
            cone('spk', (sx * 0.44, 0.10, zt(sx * 0.44, 0.10) - 0.1), 0.045, 0.0, 0.2, secm, rot=(0, math.radians(sx * 90), 0))
    elif h == 'round':
        for sx in (-1, 1):   # cheek fins
            ellipsoid('fin', (sx * 0.58, -0.12, 0.0), (0.12, 0.30, 0.03), secm, rot=(0, 0, math.radians(sx * -20)))
            ellipsoid('fin2', (sx * 0.54, -0.38, 0.0), (0.10, 0.22, 0.025), secm, rot=(0, 0, math.radians(sx * -30)))
        ellipsoid('crest', (0, -0.18, zt(0, -0.18) - 0.02), (0.06, 0.40, 0.07), secm)
    elif h == 'viper':
        for sx in (-1, 1):
            ellipsoid('pit', (sx * 0.12, 0.50, zt(sx * 0.12, 0.50)), (0.035, 0.03, 0.02), principled('d', (0.01, 0.01, 0.01), 0.5))
        for k in range(3):
            ellipsoid('ridge', (0, -0.32 + k * 0.1, zt(0, -0.32 + k * 0.1)), (0.05, 0.035, 0.03), glowm)
    elif h == 'python':
        ellipsoid('blot', (0, -0.22, zt(0, -0.22) - 0.02), (0.11, 0.20, 0.03), secm)
        for sx in (-1, 1):
            ellipsoid('stripe', (sx * 0.30, -0.18, zt(sx * 0.30, -0.18) - 0.03), (0.05, 0.20, 0.03), secm, rot=(0, 0, math.radians(sx * 20)))
    elif h == 'cobra':
        hood = ellipsoid('hood', (0, -0.22, -0.04), (0.64, 0.40, 0.08), S['mat'])
        ellipsoid('hoodp', (0, -0.24, 0.04), (0.46, 0.30, 0.02), secm)
        # hood eye-spot markings
        for sx in (-1, 1):
            ellipsoid('mk', (sx * 0.28, -0.22, 0.06), (0.09, 0.12, 0.02), principled('mk', hexc(sk['belly']), 0.4))
    elif h == 'frost':
        for k, (x, y, s) in enumerate([(-0.22, -0.28, 0.5), (0.22, -0.28, 0.5), (0.0, -0.42, 0.7), (-0.38, -0.10, 0.34), (0.38, -0.10, 0.34)]):
            cone('ice', (x, y, zt(x, y) - 0.04), 0.07 * s * 1.6, 0.0, 0.5 * s, secm, rot=(math.radians(90 - 20), 0, math.radians(x * 60)))
    elif h == 'shadow':
        for sx in (-1, 1):
            cone('wisp', (sx * 0.30, -0.18, zt(sx * 0.30, -0.18) - 0.05), 0.06, 0.0, 0.6, glowm, rot=(math.radians(90 + 20), 0, math.radians(sx * -30)))
        cone('wisp2', (0, -0.40, zt(0, -0.40) - 0.05), 0.06, 0.0, 0.5, glowm, rot=(math.radians(90 + 30), 0, 0))
    elif h == 'runner':
        for k, sx in enumerate((-1, 0, 1)):   # head feathers/crest in rainbow colours
            col = ['#FF5CA8', '#FFD23F', '#3DD6FF'][k]
            ellipsoid('ft', (sx * 0.14, -0.30, zt(sx * 0.14, -0.30) - 0.02), (0.07, 0.32, 0.04), principled('ft%d' % k, hexc(col), 0.4, coat=0.3), rot=(0, 0, math.radians(sx * 22)))
        for sx in (-1, 1):
            ellipsoid('blush', (sx * 0.38, 0.12, zt(sx * 0.38, 0.12) - 0.03), (0.09, 0.07, 0.03), principled('bl', hexc('#FF9AC8'), 0.5))

def build_head(sk):
    new_scene(HW, HH, samples=SAMPLES, ss=SS)
    lights(3.2, 0.6, 30)
    ortho_cam(HH / PX, loc=(0, 0.08, 20))
    S = SHAPES[sk['head']].copy()
    mat = skin_material(sk, scale_bump=0.3)
    S['mat'] = mat
    secm = principled('sec', hexc(sk['secondary']), 0.35, coat=0.4)
    glowm = emission('glow', hexc(sk['glow']), 1.1)
    sx_, sy_, sy0 = S['sk']; nx, ny, nyy = S['sn']
    # neck tube so the head blends into the 72px body
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=0.37, depth=0.9, location=(0, -1.15, 0), rotation=(math.pi / 2, 0, 0))
    bpy.ops.object.transform_apply(rotation=True, location=True)
    nk = bpy.context.object; nk.data.materials.append(mat); bpy.ops.object.shade_smooth()
    bpy.ops.object.transform_apply(location=False)
    # head as an organic blend of ellipsoids
    el = [('ELLIPSOID', (0, sy0, 0.0), 1.0, (sx_ * K, sy_ * K, 0.7), 2.0),
          ('ELLIPSOID', (0, nyy, -0.03), 1.0, (nx * K, ny * K, 0.6), 2.0),
          ('ELLIPSOID', (0, sy0 - 0.30, -0.02), 1.0, (0.75 * K / 1.75, 0.65 * K / 1.75, 0.6), 2.0),
          ('ELLIPSOID', (0, -0.86, 0.0), 1.0, (0.60, 1.0, 0.6), 2.0)]
    hd = metaball('head', el, mat, threshold=0.5, res=0.012)
    xs = [v.co.x for v in hd.data.vertices]; ys = [v.co.y for v in hd.data.vertices]
    print('BBOX', sk['id'], round(min(xs),2), round(max(xs),2), round(min(ys),2), round(max(ys),2))
    front = max(v.co.y for v in hd.data.vertices)
    S['front'] = front
    dk = principled('nostril', (0.015, 0.01, 0.015), 0.5)
    for sx in (-1, 1):
        zz = surf_z(hd, sx * 0.08, front - 0.10)
        ellipsoid('nos', (sx * 0.08, front - 0.10, zz - 0.005), (0.03, 0.022, 0.016), dk)
    eyes(sk, S, hd)
    extras(sk, S, secm, glowm, hd)
    render(os.path.join(OUT, 'snake2_head_%s.png' % sk['id']), ss=SS, size=(HW, HH))

def build_tail(sk):
    new_scene(TW, TH, samples=SAMPLES, ss=SS)
    lights(3.2, 0.6, 30)
    ortho_cam(TH / PX, loc=(0, 0, 20))
    mat = skin_material(sk, scale_bump=0.4)
    secm = principled('sec', hexc(sk['secondary']), 0.35, coat=0.4)
    t = sk['tail']
    # taper from full body width at the top edge (y=+0.64) down to a tip
    prof = []
    N = 18
    L = {'point': 1.05, 'spade': 0.75, 'fin': 0.85, 'flame': 0.72, 'rattle': 0.7}[t]
    for i in range(N + 1):
        u = i / N
        r = 0.37 * (1 - u ** 1.6) ** 0.75
        prof.append((0.64 - L * u - 0.0, max(r, 0.0)))
    prof = [(0.80, 0.37)] + prof     # lead-in above the tile edge, hidden by the crop
    prof = [(y, r) for y, r in prof]
    lathe('tail', prof, mat, zscale=0.85)
    end = 0.64 - L
    if t == 'flame':
        fl = emission('flame', hexc('#FF7A2D'), 1.3); fl2 = emission('flame2', hexc('#FFC83A'), 1.8)
        for dx, ln, rr in [(-0.12, 0.30, 0.07), (0.12, 0.30, 0.07), (0.0, 0.46, 0.10)]:
            cone('f', (dx, end + 0.03 - ln / 2, 0.05), rr, 0.0, ln, fl, rot=(math.radians(90), 0, math.radians(dx * -40)))
        cone('f2', (0, end + 0.03 - 0.17, 0.08), 0.055, 0.0, 0.34, fl2, rot=(math.radians(90), 0, 0))
    elif t == 'fin':
        for sx in (-1, 1):
            ellipsoid('lobe', (sx * 0.19, end + 0.06, 0.02), (0.20, 0.17, 0.03), secm, rot=(0, 0, math.radians(sx * -30)))
        ellipsoid('lobe', (0, end - 0.02, 0.02), (0.07, 0.20, 0.03), secm)
    elif t == 'spade':
        poly_prism('sp', [(0, end + 0.10), (0.27, end - 0.06), (0, end - 0.34), (-0.27, end - 0.06)], -0.04, 0.05, secm, bevel=0.035)
    elif t == 'rattle':
        rm = principled('rat', hexc('#5A4B86'), 0.3, coat=0.5); gm = emission('rg', hexc(sk['glow']), 1.6)
        for k, rr in enumerate((0.20, 0.17, 0.14)):
            ellipsoid('rat', (0, end - 0.08 - k * 0.15, 0.0), (rr, 0.095, rr * 0.8), rm)
            ellipsoid('rg', (0, end - 0.08 - k * 0.15 - 0.09, 0.0), (rr * 0.8, 0.012, rr * 0.7), gm)
    # camera so the lead-in top lands exactly at pixel row 0: top edge y=+0.64
    bpy.context.scene.camera.location = (0, 0, 20)
    render(os.path.join(OUT, 'snake2_tail_%s.png' % sk['id']), ss=SS, size=(TW, TH))

def build_tongue():
    new_scene(48, 64, samples=SAMPLES, ss=SS)
    lights(3, 0.7, 20)
    ortho_cam(0.64, loc=(0, 0, 20))
    m = principled('tongue', hexc('#E8325A'), 0.35, coat=0.4)
    cyl = lambda *a, **k: cylinder(*a, **k)
    # y axis along sprite; base at bottom (y=-0.30), fork up
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.035, depth=0.26, location=(0, -0.17, 0.02), rotation=(math.pi / 2, 0, 0)); o = bpy.context.object; o.data.materials.append(m); bpy.ops.object.shade_smooth()
    for sx in (-1, 1):
        bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.028, depth=0.24, location=(sx * 0.055, 0.06, 0.02), rotation=(math.pi / 2, 0, math.radians(sx * -24)))
        o = bpy.context.object; o.data.materials.append(m); bpy.ops.object.shade_smooth()
        ellipsoid('tip', (sx * 0.093, 0.165, 0.02), (0.028, 0.028, 0.028), m)
    render(os.path.join(OUT, 'snake2_tongue.png'), ss=SS, size=(48, 64))

for sk in SKINS:
    if argv and sk['id'] not in argv: continue
    if 'tail' not in argv or len(argv) > 1: build_head(sk)
    build_tail(sk)
if not argv or 'tongue' in argv: build_tongue()
