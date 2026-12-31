"""Mini Golf 2 theme props (24). Camera tilted 30 deg from vertical, origin (ground contact) at anchor (0.5, 0.72); soft shadow to lower right baked."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from golf2_blib import *
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ANCH = (0.5, 0.72)
META = {}
TALL = {"garden_tree", "pine_pine", "tropical_palm", "snow_snowpine", "temple_pillar", "temple_statue", "neon_tower", "neon_sign", "desert_cactus", "temple_brazier"}
def start(name, ppu=4.0, w=256, h=256, **kw):
    a = ANCH
    BIG = {"neon_tower": (448, 480, (0.26, 0.76)), "tropical_palm": (384, 384, (0.32, 0.7)), "sky_bird": (256, 256, (0.42, 0.62)), "pine_fern": (256, 256, (0.42, 0.62)), "garden_tree": (352, 352, (0.32, 0.72))}
    if name in BIG:
        w, h, a = BIG[name]
    elif name in TALL:
        w, h, a = 320, 352, (0.34, 0.74)
    new_scene(w, h, ppu, 30, anchor=a, **kw); META[name] = {"size": [w, h], "ppu": ppu, "anchor_px": [int(w * a[0]), int(h * a[1])]}
def end(name):
    w, h = META[name]["size"]; go("props/%s.png" % name, w, h)
def G(h): return mat(h, 0.75)
def leafy(x, y, z, r, col, seed, n=5, spread=0.6, sz=0.85):
    rnd = random.Random(seed)
    for i in range(n):
        a = rnd.uniform(0, math.tau); d = rnd.uniform(0, spread) * r
        blob(x + math.cos(a) * d, y + math.sin(a) * d, z + rnd.uniform(-0.2, 0.3) * r, r * rnd.uniform(0.55, 0.8), col, seed + i, 0.18, 1.8, sz=sz)

def flower_head(x, y, z, r, petal, center, n=5, tilt=0.0):
    for i in range(n):
        a = i * math.tau / n
        sph(x + math.cos(a) * r * 0.9, y + math.sin(a) * r * 0.9, z, r * 0.8, mat(petal, 0.5), sz=0.35)
    sph(x, y, z + r * 0.15, r * 0.5, mat(center, 0.5), sz=0.8)

def garden_flower():
    start("garden_flower", 4.0, 192, 192); st = mat("#3E9A3A", 0.7)
    rnd = random.Random(2)
    cols = [("#FF8FB1", "#FFE066"), ("#FFFFFF", "#FFB400"), ("#FFD84A", "#B5651D"), ("#C98BFF", "#FFE066"), ("#FF6F6F", "#FFE066")]
    for i in range(7):
        x, y = rnd.uniform(-9, 9), rnd.uniform(-7, 7); h = rnd.uniform(5, 9); p, c = cols[i % 5]
        cyl(x, y, 0, h, 0.35, 0.3, st, 8)
        for k in range(2): sph(x + (0.8 if k else -0.8), y, h * 0.4, 1.4, st, sx=1.8, sy=0.4, sz=0.4)
        flower_head(x, y, h, 2.5, p, c)
    end("garden_flower")
def garden_bush():
    start("garden_bush", 4.0, 192, 192); leafy(0, 0, 5, 9, G("#3FA84A"), 1, 6)
    leafy(0, 0, 7, 7, G("#58C25A"), 9, 4, 0.5)
    for i in range(7): a = i * 0.9; sph(math.cos(a) * 7, math.sin(a) * 6, 8.5 + (i % 3), 0.9, mat("#E8344E", 0.25, coat=0.6))
    end("garden_bush")
def garden_tree():
    start("garden_tree", 3.0, 256, 256); cyl(0, 0, 0, 20, 3.0, 2.2, mat("#6B4423", 0.9))
    for a in (0.5, 2.6, 4.4): cyl(math.cos(a) * 2, math.sin(a) * 2, 0, 3, 1.2, 0.2, mat("#6B4423", 0.9))
    leafy(0, 0, 25, 13, G("#3FA84A"), 4, 6, 0.7, 0.9); leafy(0, 0, 31, 9, G("#6FD36A"), 14, 4, 0.5, 0.9)
    end("garden_tree")
def pine_pine():
    start("pine_pine", 3.0, 256, 288); cyl(0, 0, 0, 8, 1.8, 1.4, mat("#5A3B1E", 0.9))
    for i, (z, r) in enumerate(((5, 12), (12, 10), (19, 8), (26, 6), (32, 3.8))):
        cone(0, 0, z, 11, r, G("#2F7A3C" if i % 2 else "#3C8C46"), verts=14)
    end("pine_pine")
def rock(name, col, seed, snow=False, w=192):
    start(name, 4.0, w, w); m = mat(col, 0.85)
    blob(0, 0, 4, 8.5, m, seed, 0.3, 1.3, sx=1.1, sy=0.9, sz=0.7, sub=2, facet=True)
    blob(-8, -4, 2.2, 4.2, m, seed + 5, 0.3, 1.3, sz=0.7, sub=2, facet=True); blob(7, 5, 1.8, 3.2, m, seed + 7, 0.3, 1.3, sz=0.7, sub=2, facet=True)
    if snow: blob(0, 0, 7.8, 7.2, mat("#FFFFFF", 0.9), seed + 2, 0.22, 1.6, sz=0.38, sub=2)
    end(name)
def pine_fern():
    start("pine_fern", 4.0, 192, 192); m = G("#4FA64F")
    for i in range(9):
        a = i * math.tau / 9; r = 8
        o = sph(math.cos(a) * r * 0.5, math.sin(a) * r * 0.5, 3.5 - (i % 2) * 0.8, r, m, sx=1.0, sy=0.17, sz=0.08, rot=(0, 0, a))
        o.rotation_euler = (0, math.radians(18 + 6 * (i % 3)) * 0 + 0.0, a)
        for k in range(6): sph(math.cos(a) * (3 + k * 1.8), math.sin(a) * (3 + k * 1.8), 3.3, 0.9, mat("#6FC06A", 0.7), sx=0.4, sy=2.4, sz=0.2, rot=(0, 0, a + 0.7))
    end("pine_fern")
def trop_palm():
    start("tropical_palm", 3.0, 256, 288); trunk = mat("#9B6B3A", 0.9); pts = []
    for i in range(8):
        t = i / 7; x = 4 * math.sin(t * 1.3); z = 28 * t; r = 2.2 - 0.7 * t
        cyl(x, 0, z, 4.2, r, r - 0.1, trunk, 12); 
        torus(x, 0, z + 2, r * 0.95, 0.18, mat("#6B4423", 0.9), seg=12, minor=6)
    top = (4 * math.sin(1.3), 0, 29)
    for i in range(8):
        a = i * math.tau / 8
        for k in range(8):
            t = k / 7; d = 2 + t * 17; z = top[2] + 3 * math.sin(t * 1.6) - 7 * t * t
            sph(top[0] + math.cos(a) * d, math.sin(a) * d, z, 3.0 * (1 - 0.5 * t) + 0.8, G("#2FA050" if i % 2 else "#43BE63"), sx=1.2, sy=0.6, sz=0.28, rot=(0, 0, a))
    for i in range(3): sph(top[0] + math.cos(i * 2.1) * 1.8, math.sin(i * 2.1) * 1.8, 27.5, 1.6, mat("#6B4423", 0.6))
    end("tropical_palm")
def trop_flower():
    start("tropical_flower", 4.0, 192, 192); st = G("#2FA050")
    for k in range(4): sph(math.cos(k * 1.57) * 5, math.sin(k * 1.57) * 5, 1.5, 6, st, sx=1, sy=0.4, sz=0.2, rot=(0, 0, k * 1.57))
    for i in range(5):
        a = i * math.tau / 5
        sph(math.cos(a) * 3.6, math.sin(a) * 3.6, 4, 4.2, mat("#FF4F7B", 0.35, coat=0.4), sz=0.3, sx=1.0, sy=0.8, rot=(0, 0, a))
    cyl(0, 0, 4, 6, 0.4, 0.3, mat("#FFD84A", 0.4), 8); sph(0, 0, 10, 1.1, mat("#FFD84A", 0.4))
    end("tropical_flower")
def trop_shell():
    start("tropical_shell", 4.0, 160, 160); m = mat("#FFD6C0", 0.4, coat=0.5)
    bm = bpy.data.meshes.new("sh"); bo = bpy.data.objects.new("sh", bm); bpy.context.collection.objects.link(bo)
    b = bmesh.new(); NR, NA = 10, 40; rows = []
    for i in range(NR + 1):
        r = i / NR * 7.5; row = []
        for j in range(NA + 1):
            a = -1.15 + 2.3 * j / NA; rib = 0.55 * abs(math.sin(a * 6.5))
            z = (1.6 + 3.2 * math.sin(math.pi * i / NR * 0.8) * (1 - (a / 1.2) ** 2)) * (0.8 + 0.3 * rib) * (1 if i else 0.4)
            row.append(b.verts.new((r * math.sin(a), -r * math.cos(a) + 3.5, z)))
        rows.append(row)
    for i in range(NR):
        for j in range(NA): b.faces.new((rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]))
    b.to_mesh(bm); b.free(); bo.data.materials.append(m)
    bpy.context.view_layer.objects.active = bo; bo.select_set(True); bpy.ops.object.shade_smooth()
    so = bo.modifiers.new("s", 'SOLIDIFY'); so.thickness = 0.4
    bo.rotation_euler = (0, 0, 0.6)
    bx(0, -2.6, 0, 2.6, 1.6, 1.4, m, 0.3).rotation_euler = (0, 0, 0.6)
    end("tropical_shell")
def desert_cactus():
    start("desert_cactus", 3.0, 224, 256); m = G("#4FA34A"); dk = G("#3A8A3E")
    cyl(0, 0, 0, 24, 3.4, 3.4, m, 24); sph(0, 0, 24, 3.4, m)
    for (side, z) in ((1, 9), (-1, 13)):
        cyl(side * 5.8, 0, z, 8, 2.4, 2.4, m, 20); cyl(side * 3.4, 0, z - 0.2, 0.01 + 5, 2.3, 2.3, m, 20, rot=(0, math.pi / 2, 0)).location.x = side * 3.4
        sph(side * 5.8, 0, z + 8, 2.4, m)
    for k in range(10):
        a = k * math.tau / 10; cyl(math.cos(a) * 3.2, math.sin(a) * 3.2, 0, 23, 0.25, 0.2, dk, 4)
    sph(0, 0, 27.5, 1.8, mat("#FF4F8B", 0.4), sz=0.6)
    end("desert_cactus")
def desert_bones():
    start("desert_bones", 4.0, 192, 192); m = mat("#EFE6CF", 0.7)
    for ang, off in ((0.5, 0), (-0.6, 0)):
        cyl(0, 0, 1.6, 15, 1.0, 1.0, m, 12, rot=(0, math.pi / 2, ang)); 
        for s in (-1, 1):
            for t in (-1, 1): sph(s * 7.5 * math.cos(ang), s * 7.5 * math.sin(ang) + t * 0.9, 1.6, 1.3, m)
    sph(2, -6, 3, 4.2, m, sx=1.0, sy=1.2, sz=0.85); sph(2, -10, 2.4, 2.6, m, sz=0.8)
    sph(0.6, -6.5, 6.0, 1.1, mat("#2B1A10", 1.0)); sph(3.4, -6.5, 6.0, 1.1, mat("#2B1A10", 1.0))
    for s in (-1, 1): cyl(2 + s * 5, -5, 3, 4.5, 0.8, 0.2, m, 8, rot=(0, s * 0.9, 0))
    end("desert_bones")
def snow_pine():
    start("snow_snowpine", 3.0, 256, 288); cyl(0, 0, 0, 8, 1.8, 1.4, mat("#5A3B1E", 0.9))
    for i, (z, r) in enumerate(((5, 12), (12, 10), (19, 8), (26, 6), (32, 3.8))):
        cone(0, 0, z, 11, r, G("#2F7A3C"), verts=14)
        cone(0, 0, z + 2.0, 9.2, r * 0.9, mat("#FFFFFF", 0.9), verts=14)
    end("snow_snowpine")
def snow_pile():
    start("snow_snowpile", 4.0, 224, 192); m = mat("#FFFFFF", 0.9)
    for (x, y, r) in ((0, 0, 9), (-8, 3, 6), (7, -3, 6.5), (3, 7, 5)): blob(x, y, r * 0.2, r, m, int(x + 7), 0.1, 1.2, sz=0.5)
    end("snow_snowpile")
def temple_pillar():
    start("temple_pillar", 3.0, 224, 288); m = mat("#B7AE98", 0.8); d = mat("#8C8370", 0.85)
    bx(0, 0, 0, 12, 12, 2.5, d, 0.4); cyl(0, 0, 2.5, 22, 4.4, 4.0, m, 16, flat=False)
    for k in range(16): a = k * math.tau / 16; cyl(math.cos(a) * 4.3, math.sin(a) * 4.3, 2.5, 21, 0.35, 0.3, d, 4)
    bx(0, 0, 24.5, 11, 11, 2.2, d, 0.4); bx(0, 0, 26.7, 13, 13, 2.2, m, 0.4)
    cyl(14, 4, 0, 9, 3.8, 3.8, m, 16, rot=(0, math.pi / 2, 0.3)).location = (15, 5, 3.8)
    blob(8, 10, 1.2, 2.6, d, 3, 0.3, sz=0.6, sub=2, facet=True)
    end("temple_pillar")
def temple_brazier():
    start("temple_brazier", 3.0, 224, 256); m = mat("#8A6A2A", 0.35, 1.0); d = mat("#3A3226", 0.7)
    cyl(0, 0, 0, 9, 4.0, 2.2, d, 16); cyl(0, 0, 9, 6, 7.6, 4.4, m, 28); torus(0, 0, 15, 7.6, 0.7, mat("#E7B84A", 0.3, 1.0), seg=28, minor=8)
    sph(0, 0, 14.6, 5.8, mat("#331208", 1.0), sz=0.3)
    f1 = mat("#FF7A1A", 0.5, emit="#FF7A1A", emit_strength=9.0); f2 = mat("#FFD24A", 0.5, emit="#FFD24A", emit_strength=12.0)
    sph(0, 0, 18, 4.4, f1, sz=1.6); sph(-1.6, 0.8, 17.5, 2.8, f1, sz=1.8); sph(1.4, -0.6, 17, 3.0, f1, sz=1.5); sph(0, 0, 17.2, 2.3, f2, sz=1.5)
    end("temple_brazier")
def temple_statue():
    start("temple_statue", 3.0, 224, 288); m = mat("#9A917C", 0.8); g = mat("#E7B84A", 0.25, 0.9)
    bx(0, 0, 0, 14, 14, 4, mat("#6E6556", 0.85), 0.4); bx(0, 0, 4, 11, 11, 2, m, 0.3)
    cyl(0, 0, 6, 12, 4.4, 3.2, m, 16); sph(0, 0, 18.5, 3.6, m)
    sph(-1.4, -3.0, 19.0, 0.6, g); sph(1.4, -3.0, 19.0, 0.6, g)
    cone(-2.4, 0, 21.0, 3.5, 1.2, m, 8); cone(2.4, 0, 21.0, 3.5, 1.2, m, 8)
    for s in (-1, 1): sph(s * 5.2, 0, 12, 2.2, m, sz=2.0, sx=0.8)
    torus(0, 0, 14, 3.6, 0.5, g, seg=24, minor=8); sph(0, -3.8, 11.5, 1.1, g)
    end("temple_statue")
def neon_tower():
    start("neon_tower", 3.0, 224, 320); body = mat("#121A44", 0.35, 0.5)
    segs = ((14, 14, 22), (11, 11, 20), (8, 8, 16))
    z = 0
    for (a, b, h) in segs:
        bx(0, 0, z, a, b, h, body, 0.3)
        for k in range(int(h // 3)):
            for side, col in ((-1, "#33F0FF"), (1, "#FF3DCB")):
                bx(0, side * (b / 2 + 0.05), z + 1.5 + k * 3, a * 0.7, 0.2, 1.2, mat(col, 0.3, emit=col, emit_strength=4.0))
        bx(0, 0, z + h, a + 1.2, b + 1.2, 0.8, mat("#33F0FF", 0.3, emit="#33F0FF", emit_strength=6.0)); z += h + 0.8
    cyl(0, 0, z, 14, 0.5, 0.25, mat("#BFC8E8", 0.3, 1.0), 8); sph(0, 0, z + 14, 1.0, mat("#FF3D5A", 0.3, emit="#FF3D5A", emit_strength=10.0))
    end("neon_tower")
def neon_sign():
    start("neon_sign", 3.0, 224, 256); m = mat("#1A2050", 0.4, 0.5)
    cyl(-8, 0, 0, 16, 0.9, 0.9, m, 12); cyl(8, 0, 0, 16, 0.9, 0.9, m, 12)
    bx(0, 0, 16, 26, 1.4, 12, m, 0.4)
    for (x, z, w, h, col) in ((0, 17.0, 22, 0.8, "#33F0FF"), (0, 26.2, 22, 0.8, "#33F0FF"), (-10.8, 21.6, 0.8, 9.6, "#33F0FF"), (10.8, 21.6, 0.8, 9.6, "#33F0FF")):
        bx(x, -0.9, z, w, 0.6, h, mat(col, 0.3, emit=col, emit_strength=7.0), 0.1)
    for k in range(5): bx(-8 + k * 4, -0.9, 20 if k % 2 else 21.5, 2.4, 0.6, 3.6 if k % 2 == 0 else 2.0, mat("#FF3DCB", 0.3, emit="#FF3DCB", emit_strength=7.0), 0.1)
    end("neon_sign")
def neon_wire():
    start("neon_wire", 4.0, 224, 192); m = mat("#0C1030", 0.4, 0.2)
    pts = [(-16, 6, 0.8), (-8, -2, 0.8), (0, 5, 5), (6, -4, 0.8), (14, 3, 0.8), (20, -3, 0.8)]
    tube(pts, 0.9, m); tube([(p[0], p[1], p[2] + 0.5) for p in pts], 0.28, mat("#33F0FF", 0.3, emit="#33F0FF", emit_strength=8.0))
    for p in (pts[0], pts[-1], pts[3]): cyl(p[0], p[1], 0, 2.0, 2.2, 2.0, mat("#1A2050", 0.4, 0.6), 12); sph(p[0], p[1], 2.4, 1.1, mat("#FF3DCB", 0.3, emit="#FF3DCB", emit_strength=8.0))
    end("neon_wire")
def sky_cloud():
    start("sky_cloud", 3.0, 256, 224, ambient=0.9); m = mat("#FFFFFF", 0.95)
    for (x, y, z, r) in ((0, 0, 7, 9), (-9, 2, 5, 7), (9, 1, 5.5, 7.5), (3, -5, 5, 6), (-3, 5, 4.5, 6)): blob(x, y, z, r, m, int(x * 3 + 5), 0.1, 1.2, sz=0.8)
    end("sky_cloud")
def sky_crystal():
    start("sky_crystal", 4.0, 192, 224); rnd = random.Random(8)
    for (x, y, h, r, a, tilt, col) in ((0, 0, 18, 3.2, 0, 0.0, "#66D9FF"), (-5, 3, 12, 2.4, 1, 0.35, "#9B7BFF"), (5, 2, 14, 2.6, 2, -0.3, "#66D9FF"), (2, -5, 9, 2.0, 3, 0.2, "#FFD166"), (-3, -4, 8, 1.8, 4, -0.4, "#9B7BFF")):
        m = mat(col, 0.08, 0.0, coat=1.0, emit=col, emit_strength=0.9, spec=1.0)
        o = cyl(x, y, 0, h, r, r, m, 6, flat=True); 
        t = cone(x, y, h, r * 1.8, r, m, 6, flat=True); 
        o.rotation_euler = (tilt, tilt * 0.5, 0); t.rotation_euler = (tilt, tilt * 0.5, 0)
        t.location = (x + math.sin(tilt) * 0 - math.sin(tilt * 0.5) * 0, y, h + r * 0.9)
    end("sky_crystal")
def sky_bird():
    start("sky_bird", 4.0, 192, 192); m = mat("#4FA3E8", 0.45); wm = mat("#2F7DC8", 0.45); b = mat("#FFFFFF", 0.5)
    sph(0, 0, 8, 4.2, m, sx=1.3, sy=0.9, sz=0.9, rot=(0, 0, 0)); sph(-1.0, 0, 7.0, 3.0, b, sx=1.2, sy=0.8, sz=0.6)
    sph(5.2, 0, 9.6, 2.4, m); sph(7.6, 0, 9.2, 1.0, mat("#FFA21A", 0.4), sx=1.6, sy=0.6, sz=0.6)
    sph(6.2, 1.8, 10.2, 0.5, mat("#111111", 0.3)); sph(6.2, -1.8, 10.2, 0.5, mat("#111111", 0.3))
    for s in (-1, 1): sph(0, s * 7.2, 9.0, 6.0, wm, sx=0.8, sy=1.0, sz=0.18, rot=(s * 0.2, 0, 0.0))
    sph(-8, 0, 7.5, 3.6, wm, sx=1.4, sy=0.55, sz=0.2)
    end("sky_bird")

FUNCS = [garden_flower, garden_bush, garden_tree, pine_pine, lambda: rock("pine_rock", "#8C8C86", 1), pine_fern, trop_palm, trop_flower, trop_shell,
         desert_cactus, lambda: rock("desert_rock", "#B5653A", 4), desert_bones, snow_pine, snow_pile, lambda: rock("snow_rock", "#8E949B", 6, True),
         temple_pillar, temple_brazier, temple_statue, neon_tower, neon_sign, neon_wire, sky_cloud, sky_crystal, sky_bird]
for f in FUNCS:
    if not ARGS or any(a in f.__name__ for a in ARGS) or (f.__name__ == "<lambda>" and (not ARGS or "rock" in ARGS)):
        f()
json.dump(META, open("/private/tmp/claude-501/s/955192614905/scratchpad/g2/props_meta_%d.json" % os.getpid(), "w"))
print("PROPS DONE")
