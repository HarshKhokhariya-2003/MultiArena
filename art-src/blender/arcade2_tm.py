"""Triple Match collectible gems. blender -b --python arcade2_tm.py -- <rawdir>  -> gem_<shape>.png 192px"""
import bpy, sys, os, math, bmesh
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arcade2_lib import *
raw = args()[0]
os.makedirs(raw, exist_ok=True)
KINDS = [('circle', 'F0524D'), ('triangle', 'F5C34D'), ('square', '397FE8'), ('star', 'F58A3C'), ('diamond', '39B87F'), ('heart', 'E05CB0'), ('hex', '7959CF')]


def outline(shape):
    P = []
    if shape == 'circle':
        n = 20
        P = [(math.cos(2 * math.pi * i / n), math.sin(2 * math.pi * i / n)) for i in range(n)]
    elif shape == 'triangle':
        P = [(0, 1.35), (-1.25, -0.9), (1.25, -0.9)]
        # trim corners for a jewel look
        Q = []
        for i in range(3):
            a, b = P[i], P[(i + 1) % 3]
            Q += [(a[0] + (b[0] - a[0]) * 0.18, a[1] + (b[1] - a[1]) * 0.18), (a[0] + (b[0] - a[0]) * 0.82, a[1] + (b[1] - a[1]) * 0.82)]
        P = Q
    elif shape == 'square':
        k = 0.88
        c = 0.28
        P = [(-k + c, -k), (k - c, -k), (k, -k + c), (k, k - c), (k - c, k), (-k + c, k), (-k, k - c), (-k, -k + c)]
    elif shape == 'star':
        for i in range(10):
            a = math.pi / 2 + 2 * math.pi * i / 10
            r = 1.12 if i % 2 == 0 else 0.5
            P.append((r * math.cos(a), r * math.sin(a)))
    elif shape == 'diamond':
        P = [(0, 1.15), (0.85, 0), (0, -1.15), (-0.85, 0)]
    elif shape == 'heart':
        n = 28
        for i in range(n):
            t = 2 * math.pi * i / n
            x = 16 * math.sin(t) ** 3
            y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
            P.append((x / 16 * 1.05, (y + 3) / 16 * 1.05))
    elif shape == 'hex':
        P = [(math.cos(math.radians(60 * i + 30)) * 1.05, math.sin(math.radians(60 * i + 30)) * 1.05) for i in range(6)]
    return P


def gem(shape, m, facet_m=None):
    P = outline(shape)
    n = len(P)
    cx = sum(p[0] for p in P) / n
    cy = sum(p[1] for p in P) / n

    def ring(s, z):
        return [(cx + (x - cx) * s, cy + (y - cy) * s, z) for x, y in P]
    tiers = [(1.0, 0.0), (1.0, 0.10), (0.74, 0.36), (0.42, 0.50)]
    bm = bmesh.new()
    rings = [[bm.verts.new(v) for v in ring(s, z)] for s, z in tiers]
    for t in range(len(rings) - 1):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new([rings[t][i], rings[t][j], rings[t + 1][j], rings[t + 1][i]])
    top = bm.faces.new(rings[-1][::-1][::-1])
    bot = bm.faces.new(rings[0][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new('gem')
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new('gem', me)
    bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(m)
    return o, rings


for shape, hx in KINDS:
    reset(192, 192, samples=96)
    studio(0.55)
    bpy.context.scene.view_settings.exposure = -0.75
    sun('under', (3.5, 3.5, 3.5), 2.2, 20, (1.0, 0.9, 0.8))
    sun('under2', (-3, 3.5, 3.5), 1.4, 20, (0.8, 0.9, 1.0))
    c = lin(hx)
    m = mat('g', (*c, 1), rough=0.12, coat=1.0, coat_rough=0.02, trans=0.0, ior=1.55, spec=0.8)
    o, _ = gem(shape, m)
    # slight inner "core" glow so the gem stays saturated
    # facet edges: thin lighter lines via wireframe
    ortho(2.5, (0, 0, 10), (0, 0, 0))
    render(os.path.join(raw, f'gem_{shape}.png'))
