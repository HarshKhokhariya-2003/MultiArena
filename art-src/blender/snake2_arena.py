"""Arena backgrounds: snake2_arena_<id>.png, square ARENA_SIZE px (default 512) covering a 352x352 game-unit square centred on the playfield
(FIELD_CX,FIELD_CY)=(180,270): game rect (4,94)-(356,446). The playable field (18,110,324,320) sits inside with the wall frame around it.
blender -b --python snake2_arena.py [-- garden neon desert frozen space]"""
import bpy, sys, os, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from snake2_lib import *
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
SIZE = int(os.environ.get('ARENA_SIZE', 512))
HX, HY = 16.2, 16.0          # playable half extents in BU (1 BU = 10 game units)
EXT = 17.6                   # image half extent

def mat_noise(name, c1, c2, scale=3.0, rough=0.7, bump=0.0, bscale=80.0, stripes=None, emit=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 5
    nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
    col = MIX(nt, n.outputs['Fac'], (*hexc(c1), 1), (*hexc(c2), 1))
    if stripes:
        sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sep.inputs[0])
        tri = M(nt, 'PINGPONG', M(nt, 'DIVIDE', sep.outputs[1], stripes[0]), 1.0)
        col = MIX(nt, RANGE(nt, tri, 0.45, 0.55), col, stripes[1])
    nt.links.new(col, b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    if bump:
        n2 = nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = bscale; n2.inputs['Detail'].default_value = 6
        nt.links.new(tc.outputs['Object'], n2.inputs['Vector'])
        bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = bump; bm.inputs['Distance'].default_value = 0.05
        nt.links.new(n2.outputs['Fac'], bm.inputs['Height']); nt.links.new(bm.outputs[0], b.inputs['Normal'])
    return m

def ground(mat, z=0.0):
    bpy.ops.mesh.primitive_plane_add(size=44, location=(0, 0, z)); o = bpy.context.object; o.data.materials.append(mat); return o

def frame_boxes(thick, height, matf, z0=0.0, gap=0.0):
    """Four boxes forming the wall; inner faces at the playfield edge."""
    out = []
    T = thick
    specs = [(-HX - T - gap, -HX - gap, -HY - T - gap, HY + T + gap), (HX + gap, HX + T + gap, -HY - T - gap, HY + T + gap),
             (-HX - gap, HX + gap, HY + gap, HY + T + gap), (-HX - gap, HX + gap, -HY - T - gap, -HY - gap)]
    for i, (x0, x1, y0, y1) in enumerate(specs):
        out.append(box('wall%d' % i, x0, x1, y0, y1, z0, z0 + height, 0.12, matf, seg=3))
    return out

def blocks_ring(prefix, mats, h, zs=0.0, lmin=1.1, lmax=2.0, depth=1.5, bevel=0.12, jitter_h=0.15, seed=1):
    rnd = random.Random(seed)
    def run(axis, fixed0, fixed1, a0, a1):
        t = a0
        while t < a1:
            L = min(rnd.uniform(lmin, lmax), a1 - t)
            hh = h + rnd.uniform(-jitter_h, jitter_h)
            m = rnd.choice(mats)
            if axis == 'x': box(prefix, t + 0.03, t + L - 0.03, fixed0, fixed1, zs, zs + hh, bevel, m, seg=3)
            else: box(prefix, fixed0, fixed1, t + 0.03, t + L - 0.03, zs, zs + hh, bevel, m, seg=3)
            t += L
    run('x', HY, HY + depth, -HX - depth, HX + depth); run('x', -HY - depth, -HY, -HX - depth, HX + depth)
    run('y', -HX - depth, -HX, -HY, HY); run('y', HX, HX + depth, -HY, HY)

def scatter(n, mk, rnd, margin=(1.0, 3.0), seed=3):
    for i in range(n):
        side = rnd.randint(0, 3); d = rnd.uniform(*margin)
        if side < 2: x = rnd.uniform(-HX, HX); y = (HY - d) * (1 if side == 0 else -1)
        else: y = rnd.uniform(-HY, HY); x = (HX - d) * (1 if side == 2 else -1)
        mk(x, y, rnd)

def theme(tid):
    rnd = random.Random(11)
    dark = tid in ('neon', 'space')
    new_scene(SIZE, SIZE, samples=int(os.environ.get('ASAMPLES', 64)), ss=1)
    if dark:
        world((0.2, 0.2, 0.4), 0.25); sun((0.45, -0.5, -0.85), 1.6, 0.2, (0.8, 0.8, 1.0))
    else:
        world((0.82, 0.88, 1.0), 0.55); sun((0.45, -0.5, -0.85), 3.3, 0.16)
    ortho_cam(2 * EXT, loc=(0, 0, 30))
    if tid == 'garden':
        ground(mat_noise('grass', '#3FA14F', '#52B85E', 1.4, 0.85, 0.6, 140, stripes=(2.0, (*hexc('#37964A'), 1))))
        hedge = mat_noise('hedge', '#2A7A36', '#6CCB66', 9.0, 0.7, 1.0, 45)
        base = principled('base', hexc('#16401D'), 0.9)
        frame_boxes(2.0, 0.35, base)
        for side in range(4):
            for row in range(2):
                n = 90 if side < 2 else 90
                for i in range(n):
                    t = rnd.uniform(-EXT - 1, EXT + 1); off = 0.55 + row * 0.7 + rnd.uniform(-0.12, 0.12)
                    r = rnd.uniform(0.45, 0.8)
                    if side == 0: p = (t, HY + off)
                    elif side == 1: p = (t, -HY - off)
                    elif side == 2: p = (HX + off, t)
                    else: p = (-HX - off, t)
                    e = ellipsoid('h', (p[0], p[1], 0.45 + rnd.uniform(0.0, 0.4) + row * 0.2), (r, r, r * 0.9), hedge, seg=20, rings=12)
        petal_cols = [hexc('#FFFFFF'), hexc('#FFD23F'), hexc('#FF7AA8'), hexc('#B58CFF')]
        stem = principled('c', hexc('#FFD23F'), 0.5)
        def flower(x, y, r):
            pm = principled('pet', rnd.choice(petal_cols), 0.5)
            for k in range(5):
                a = k * 1.2566
                ellipsoid('p', (x + 0.13 * math.cos(a), y + 0.13 * math.sin(a), 0.06), (0.095, 0.095, 0.04), pm, seg=10, rings=6)
            ellipsoid('c', (x, y, 0.09), (0.07, 0.07, 0.04), stem, seg=10, rings=6)
        scatter(30, flower, rnd, (0.5, 3.8))
        pebm = mat_noise('peb', '#8C8C86', '#B5B2A8', 8, 0.8)
        scatter(26, lambda x, y, r: ellipsoid('pb', (x, y, 0.04), (r.uniform(0.07, 0.14),) * 2 + (0.06,), pebm, seg=10, rings=6), rnd, (0.4, 3.2))
    elif tid == 'desert':
        ground(mat_noise('sand', '#DDB06A', '#EBC78C', 1.0, 0.95, 1.0, 40, stripes=(1.8, (*hexc('#D6AA66'), 1))))
        base = principled('base', hexc('#6F4718'), 0.9)
        frame_boxes(2.0, 0.3, base)
        mats = [mat_noise('sb%d' % i, c1, c2, 6, 0.85, 0.7, 50) for i, (c1, c2) in enumerate([('#A8782F', '#C79A52'), ('#94672A', '#B58845'), ('#B98A3E', '#D4A862'), ('#8A5A22', '#A8782F')])]
        blocks_ring('sb', mats, 0.7, 0.2, 1.1, 2.0, 1.6, 0.14, 0.12, 5)
        pebm = mat_noise('peb', '#9C7B4B', '#C4A06A', 8, 0.9)
        scatter(40, lambda x, y, r: ellipsoid('pb', (x, y, 0.04), (r.uniform(0.07, 0.18), r.uniform(0.07, 0.14), 0.06), pebm, seg=10, rings=6), rnd, (0.4, 3.5))
    elif tid == 'frozen':
        ground(mat_noise('snow', '#A9D2EC', '#CDE8F8', 1.2, 0.5, 0.35, 60, stripes=(2.0, (*hexc('#98C8E6'), 1))))
        base = principled('base', hexc('#245C88'), 0.4)
        frame_boxes(2.0, 0.3, base)
        ice = [principled('ice%d' % i, hexc(c), 0.12, coat=0.9, spec=0.9) for i, c in enumerate(['#6BB6E0', '#5AA6D6', '#7CC4EA', '#4E94C4'])]
        blocks_ring('ib', ice, 0.9, 0.15, 1.2, 1.9, 1.6, 0.22, 0.2, 7)
        snow = principled('snowcap', hexc('#F4FBFF'), 0.7)
        for i in range(70):
            side = rnd.randint(0, 3); t = rnd.uniform(-EXT, EXT)
            pos = {0: (t, HY + 0.8), 1: (t, -HY - 0.8), 2: (HX + 0.8, t), 3: (-HX - 0.8, t)}[side]
            r = rnd.uniform(0.35, 0.6); ellipsoid('sn', (pos[0], pos[1], 1.0), (r, r * 0.8, 0.22), snow, seg=16, rings=8)
        pebm = principled('shard', hexc('#BFE2F5'), 0.15, coat=0.6)
        scatter(30, lambda x, y, r: ellipsoid('pb', (x, y, 0.04), (r.uniform(0.06, 0.12), r.uniform(0.06, 0.12), 0.05), pebm, seg=8, rings=6), rnd, (0.4, 3.5))
    elif tid in ('neon', 'space'):
        neon = tid == 'neon'
        floor_c = '#100E36' if neon else '#0E0A24'
        gm = mat_noise('floor', floor_c, '#1A1650' if neon else '#171040', 0.8, 0.45, 0.2, 90)
        nt = gm.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Metallic'].default_value = 0.6 if not neon else 0.3
        # grid lines (emission) every 2 BU
        tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sep.inputs[0])
        step = 2.0 if neon else 4.0
        gx = M(nt, 'PINGPONG', M(nt, 'DIVIDE', sep.outputs[0], step), 1.0); gy = M(nt, 'PINGPONG', M(nt, 'DIVIDE', sep.outputs[1], step), 1.0)
        lx = M(nt, 'SUBTRACT', 1.0, RANGE(nt, gx, 0.0, 0.03)); ly = M(nt, 'SUBTRACT', 1.0, RANGE(nt, gy, 0.0, 0.03))
        line = M(nt, 'MAXIMUM', lx, ly)
        b.inputs['Emission Color'].default_value = (*hexc('#3A34C8' if neon else '#4A3A9A'), 1)
        nt.links.new(M(nt, 'MULTIPLY', line, 0.9 if neon else 0.5), b.inputs['Emission Strength'])
        if not neon:
            # starfield specks in the deck: bright noise threshold
            n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 60; nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
        ground(gm)
        railc = '#2DE2E6' if neon else '#8F6BFF'
        hull = principled('hull', hexc('#0B0A20'), 0.35, metallic=0.8)
        frame_boxes(2.0, 0.5, hull, 0.0)
        glow = emission('rail', hexc(railc), 5.0 if neon else 3.5)
        # glowing rail on the inner edge + a second, thinner outer rail
        for off, w, hh in ((0.0, 0.16, 0.52), (1.1, 0.07, 0.52)):
            box('r', -HX - off - w, HX + off + w, HY + off, HY + off + w, 0.0, hh, 0.0, glow); box('r', -HX - off - w, HX + off + w, -HY - off - w, -HY - off, 0.0, hh, 0.0, glow)
            box('r', -HX - off - w, -HX - off, -HY - off, HY + off, 0.0, hh, 0.0, glow); box('r', HX + off, HX + off + w, -HY - off, HY + off, 0.0, hh, 0.0, glow)
        # hull panel plates and corner pylons
        plate = principled('plate', hexc('#17143C' if neon else '#1B1438'), 0.4, metallic=0.7)
        for i in range(36):
            side = rnd.randint(0, 3); t = rnd.uniform(-EXT, EXT); d = rnd.uniform(0.4, 1.8)
            pos = {0: (t, HY + d), 1: (t, -HY - d), 2: (HX + d, t), 3: (-HX - d, t)}[side]
            box('pl', pos[0] - 0.4, pos[0] + 0.4, pos[1] - 0.3, pos[1] + 0.3, 0.5, 0.58, 0.04, plate)
        for sx in (-1, 1):
            for sy in (-1, 1):
                box('cp', sx * HX - 0.45 + (0.45 if sx > 0 else -0.45) * 0 , sx * HX + 0.45 if False else sx * (HX + 0.55) + 0.55, sy * (HY + 0.55) - 0.55 if False else sy * (HY + 0.55) - 0.55, sy * (HY + 0.55) + 0.55, 0.0, 0.9, 0.1, plate)
        if not neon:
            sm = emission('star', (1, 1, 1), 6.0)
            for i in range(60):
                ellipsoid('st', (rnd.uniform(-HX, HX), rnd.uniform(-HY, HY), 0.01), (0.02, 0.02, 0.005), sm, seg=6, rings=4)
    render(os.path.join(OUT, 'snake2_arena_%s.png' % tid))

for tid in ['garden', 'neon', 'desert', 'frozen', 'space']:
    if argv and tid not in argv: continue
    theme(tid)
