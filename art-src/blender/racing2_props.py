"""Racing Cars trackside props, top-down, 4 px per game unit, soft shadow baked toward +X/-Y (screen right/down).
Run: Blender -b --python racing2_props.py -- OUT_DIR [name ...]"""
import bpy, sys, os, math, random
from mathutils import Vector
sys.path.insert(0, os.path.dirname(__file__))
from common import reset, setup_render, ortho_cam, hexc, box

PXU = 4.0
SS = 2

def mat(name, color, rough=.7, metal=0.0, noise_amt=.0, scale=6.0, vor=0.0, emit=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    base = hexc(color) if isinstance(color, str) else color
    if noise_amt > 0 or vor > 0:
        tc = nt.nodes.new('ShaderNodeTexCoord')
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 6
        nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
        dark = tuple(c * (1 - noise_amt * 1.4) for c in base); light = tuple(min(1, c * (1 + noise_amt * 1.0)) for c in base)
        mix.inputs[6].default_value = (*dark, 1); mix.inputs[7].default_value = (*light, 1)
        fac = n.outputs['Fac']
        if vor > 0:
            v = nt.nodes.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = scale * 1.6
            nt.links.new(tc.outputs['Object'], v.inputs['Vector'])
            mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'ADD'
            nt.links.new(n.outputs['Fac'], mx.inputs[0]); nt.links.new(v.outputs['Distance'], mx.inputs[1])
            mx2 = nt.nodes.new('ShaderNodeMath'); mx2.operation = 'MULTIPLY'; mx2.inputs[1].default_value = .6
            nt.links.new(mx.outputs[0], mx2.inputs[0]); fac = mx2.outputs[0]
        nt.links.new(fac, mix.inputs[0])
        nt.links.new(mix.outputs[2], b.inputs['Base Color'])
    else:
        b.inputs['Base Color'].default_value = (*base, 1)
    if emit:
        b.inputs['Emission Color'].default_value = (*hexc(emit), 1); b.inputs['Emission Strength'].default_value = 1.5
    return m

def blob(r, loc, m, sq=(1, 1, .75), disp=.18, seed=0, sub=4, dscale=1.2):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r, location=loc)
    o = bpy.context.object; o.scale = sq
    bpy.ops.object.transform_apply(scale=True)
    tex = bpy.data.textures.new("t%d" % seed, 'CLOUDS'); tex.noise_scale = r * dscale * .5 + .5; tex.noise_depth = 3
    d = o.modifiers.new("d", 'DISPLACE'); d.texture = tex; d.strength = r * disp; d.mid_level = .5
    bpy.ops.object.shade_smooth(); o.data.materials.append(m)
    return o

def cyl(r, h, loc, m, v=32, r2=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=r, depth=h, location=(loc[0], loc[1], loc[2] + h / 2))
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r, radius2=r2, depth=h, location=(loc[0], loc[1], loc[2] + h / 2))
    o = bpy.context.object; o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o

def bx(x0, x1, y0, y1, z0, z1, m, bev=.12):
    return box("b", x0, x1, y0, y1, z0, z1, bevel=bev, mat=m, seg=2)

# ---------------------------------------------------------------- props
def tree(var):
    rnd = random.Random(var)
    cols = [('2F7D32', '4FA94A'), ('3A8A3A', '7DBB4A'), ('2C6E3A', '9BC24D')][var]
    m = mat("leaf", cols[0], .8, noise_amt=.55, scale=.5, vor=1)
    m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .85
    blob(10.5, (0, 0, 7), m, (1, 1, .8), .22, var)
    for k in range(6):
        a = k / 6 * math.tau + rnd.random()
        blob(rnd.uniform(5.5, 7.5), (math.cos(a) * 8.5, math.sin(a) * 8.5, 5.5 + rnd.random() * 2), m, (1, 1, .8), .25, var * 10 + k)
    m2 = mat("leaf2", cols[1], .8, noise_amt=.45, scale=.5, vor=1)
    for k in range(4):
        a = rnd.random() * math.tau
        blob(rnd.uniform(3.5, 5), (math.cos(a) * 4, math.sin(a) * 4, 11 + rnd.random()), m2, (1, 1, .8), .25, 90 + k + var)
    return 44, 44

def pine(var, snow=False):
    rnd = random.Random(var + (30 if snow else 0))
    g = [('1F5A2C', '2C7A3E'), ('1A4F2B', '27703A'), ('24603A', '33874A')][var]
    snm = mat("snow", 'F2F7FC', .6, noise_amt=.1, scale=.6)
    tiers = [(12.5, 1.0, 2.0), (10.0, 1.0, 5.0), (7.6, 1.0, 8.0), (5.2, 1.0, 11.0), (2.8, 1.0, 14.0)]
    for ti, (r, _, z) in enumerate(tiers):
        m = mat("needle%d" % ti, g[0] if ti % 2 == 0 else g[1], .9, noise_amt=.4, scale=1.0, vor=1)
        n = 9 + ti % 2 + var
        off = rnd.random() * 3
        for k in range(n):
            a = off + k / n * math.tau
            L = r * rnd.uniform(.85, 1.05)
            o = blob(1.0, (math.cos(a) * L * .5, math.sin(a) * L * .5, z + 1.2), m, (L * .5, 1.55 + ti * -.1, .55), .22, 200 + ti * 20 + k, sub=3, dscale=1.0)
            o.rotation_euler = (0, 0, a)
            bpy.context.view_layer.update()
            # drop the tip: tilt about local Y
            o.rotation_euler = (0, 0.22, a)
            if snow and rnd.random() < .7:
                s2 = blob(1.0, (math.cos(a) * L * .5, math.sin(a) * L * .5, z + 2.3), snm, (L * .42, 1.1, .35), .2, 300 + ti * 20 + k, sub=3, dscale=1.0)
                s2.rotation_euler = (0, 0.22, a)
    blob(2.2, (0, 0, 15.5), mat("tip", g[1], .9), (1, 1, 1.5), .1, 400, sub=3)
    return 40, 40

def cactus(var):
    gm = mat("cac", '3D8B4A', .6, noise_amt=.3, scale=2)
    fl = mat("flw", 'FF6F9C', .5)
    if var == 2:   # barrel cactus
        blob(5.5, (0, 0, 4), gm, (1, 1, .8), .0, 5, sub=3)
        for k in range(12):
            a = k / 12 * math.tau
            bx(-.2, .2, -.2, .2, 0, 0, gm)  # keep object count stable
        # ribs
        dm = mat("rib", '2C6E3A', .7)
        for k in range(14):
            a = k / 14 * math.tau
            o = cyl(.45, 9, (math.cos(a) * 5.2, math.sin(a) * 5.2, 0.5), dm, v=8); o.scale = (1, 1, .55)
        blob(1.5, (0, 0, 8), fl, (1, 1, .6), 0, 6, sub=2)
        return 44, 40
    cyl(3.0, 20, (0, 0, 0), gm, v=24)
    blob(3.0, (0, 0, 20), gm, (1, 1, 1), 0, 7, sub=3)
    arms = [(1, 8.5, 12), (-1, 8.0, 9)] if var == 0 else [(1, 9.5, 13)]
    for sgn, ln, z in arms:
        cyl(2.0, ln - 2, (0, 0, z), gm, v=16).rotation_euler = (0, 0, 0)
        o = bpy.context.object
        # horizontal arm piece
        h = cyl(1.9, ln, (0, 0, 0), gm, v=16)
        h.rotation_euler = (0, math.pi / 2, 0); h.location = (sgn * ln / 2, 0, z + 1.5)
        o.location = (sgn * ln, 0, z + 1.5)
        o.scale = (1, 1, 1)
        top = cyl(1.9, 8, (sgn * ln, 0, z + 1.5), gm, v=16)
        blob(1.9, (sgn * ln, 0, z + 9.5), gm, (1, 1, 1), 0, 8, sub=3)
    for k in range(5):
        blob(.8, (math.cos(k * 1.3) * 1.6, math.sin(k * 1.3) * 1.6, 22.3), fl, (1, 1, .6), 0, 20 + k, sub=2)
    return 44, 40

def rock(var):
    rnd = random.Random(var)
    cols = ['8B857C', '7A7468', '9B968C'][var]
    m = mat("rock", cols, .95, noise_amt=.5, scale=.7, vor=1)
    blob(6.2 + var, (0, 0, 2.5), m, (1.25, 1, .55), .5, 40 + var, sub=4, dscale=1.0)
    blob(3.6, (5.5 + var, 2.5, 1.3), m, (1, 1, .6), .5, 50 + var, sub=3)
    blob(2.6, (-4.5, -3.8, 1.0), m, (1, 1, .6), .5, 60 + var, sub=3)
    return 28, 24

def bush(var):
    m = mat("bush", ['3E8E41', '5A9A3A'][var % 2], .85, noise_amt=.5, scale=.7, vor=1)
    blob(4.6, (0, 0, 2.5), m, (1, 1, .7), .3, 70 + var, sub=3)
    blob(3.2, (3.5, 1.5, 2), m, (1, 1, .7), .3, 71 + var, sub=3)
    blob(3.0, (-2.8, -2.4, 2), m, (1, 1, .7), .3, 72 + var, sub=3)
    return 22, 20

def tyres(var):
    col = ['E63946', 'F5F5F5', '2D7FD3'][var]
    rub = mat("rub", '17181C', .7)
    ban = mat("ban", col, .5)
    for k in range(3):
        bpy.ops.mesh.primitive_torus_add(major_radius=2.5, minor_radius=1.05, major_segments=36, minor_segments=14,
                                         location=(.15 * k - .2, .1 * k, 1.0 + 1.9 * k))
        o = bpy.context.object; bpy.ops.object.shade_smooth(); o.data.materials.append(rub if (k + var) % 2 == 0 or k == 1 else ban)
    bpy.ops.mesh.primitive_torus_add(major_radius=2.5, minor_radius=.5, major_segments=36, minor_segments=12, location=(0, 0, 6.0))
    bpy.context.object.data.materials.append(ban)
    return 14, 14

def building(var):
    cols = ['5B6070', '7A6F66', '4F5D6E'][var]
    roof = mat("roof", cols, .85, noise_amt=.25, scale=1.0)
    trim = mat("trim", {0: '9AA0B0', 1: 'AAA096', 2: '8794A6'}[var], .7)
    dk = mat("dk", '2A2D36', .8)
    glass = mat("glass", '9CCBE8', .15, metal=.2)
    paint = mat("pnt", ['E63946', 'FFD84A', '2D7FD3'][var], .5)
    bx(-17, 17, -13, 13, 0, 9, roof, .6)
    # parapet rim
    bx(-17, 17, -13, -11.6, 9, 10.4, trim, .2); bx(-17, 17, 11.6, 13, 9, 10.4, trim, .2)
    bx(-17, -15.6, -13, 13, 9, 10.4, trim, .2); bx(15.6, 17, -13, 13, 9, 10.4, trim, .2)
    rnd = random.Random(var + 3)
    if var == 0:
        bx(-12, -3, -7, 1, 9, 13, dk, .3); bx(-11, -4, -6, 0, 13, 13.4, trim, .1)
        cyl(3, 1.6, (8, 5, 9), trim, v=24); cyl(2.2, 1.2, (8, 5, 10.5), dk, v=24)
        bx(2, 10, -9, -4, 9, 10.6, glass, .2)
        bx(-14, -8, 5, 10, 9, 11, trim, .2)
    elif var == 1:
        cyl(4.6, 8, (-8, 4, 9), trim, v=32, r2=4.9)
        cyl(4.9, .6, (-8, 4, 17), dk, v=32)
        bx(3, 13, -8, 2, 9, 12, dk, .3); bx(4, 12, -7, 1, 12, 12.3, trim, .1)
        for i in range(3):
            bx(2 + i * 4, 4 + i * 4, 5, 10, 9, 10.2, glass, .1)
        bx(-14, -9, -10, -6, 9, 10.5, paint, .2)
    else:
        for i in range(3):
            bx(-13 + i * 6, -9 + i * 6, -9, -4, 9, 10.4, glass, .15)
        bx(2, 9, 2, 9, 9, 14, trim, .4); bx(3, 8, 3, 8, 14, 14.4, dk, .1)
        cyl(2.0, 1.4, (-10, 6, 9), dk, v=20); cyl(2.0, 1.4, (-5, 6, 9), dk, v=20)
        bx(12, 15, -11, -3, 9, 9.8, paint, .1)
    # roof marking
    bx(-17.2, -17.0, -13, 13, 0, 5, trim, .0)
    return 52, 42

def stand(var):
    roofc = ['C7CCD6', 'D8D2C4', 'BFC9D8'][var]
    seat = ['2D4A8C', 'B3262E', '1F6B4A'][var]
    roof = mat("sroof", roofc, .55, noise_amt=.15, scale=1)
    st = mat("seat", seat, .6)
    dk = mat("sdk", '2A2D36', .8)
    conc = mat("conc", 'A8ACB5', .85, noise_amt=.2)
    # back concrete and raked seating
    bx(-23, 23, -9, 9, 0, 3, conc, .3)
    for i in range(5):
        bx(-22, 22, -8 + i * 3.2, -5.6 + i * 3.2, 3 + i * .6, 3.6 + i * .6, st, .1)
    # crowd dots
    cc = ['E63946', 'FFD84A', 'F5F5F5', '2D7FD3', 'FF8A3D']
    rnd = random.Random(var)
    for i in range(54):
        x = -21 + rnd.random() * 42; y = -8 + rnd.random() * 15
        m = mat("c", rnd.choice(cc), .7)
        blob(.75, (x, y, 7 + y * 0 + .2 * (y + 8) / 3), m, (1, 1, 1), 0, 100 + i, sub=2)
    # roof canopy with ribs, covering the upper rows
    bx(-23.5, 23.5, -1.0, 9.5, 8.4, 9.2, roof, .2)
    for i in range(10):
        bx(-23 + i * 5.2, -22.4 + i * 5.2, -1.0, 9.5, 9.2, 9.6, dk, .05)
    bx(-23.5, 23.5, -.6, 0, 8.4, 9.4, dk, .05)
    for sx in (-22, 22):
        cyl(.5, 8.4, (sx, -.2, 0), dk, v=12)
    # banner on the front lip
    bx(-14, 14, -9.4, -8.6, 3, 4.6, mat("bn", ['FFFFFF', 'FFD84A', 'FFFFFF'][var], .5), .05)
    return 64, 36

PROPS = {}
for i in range(3):
    PROPS[f'tree_{"abc"[i]}'] = (lambda i=i: tree(i))
    PROPS[f'pine_{"abc"[i]}'] = (lambda i=i: pine(i))
    PROPS[f'snowpine_{"abc"[i]}'] = (lambda i=i: pine(i, True))
    PROPS[f'cactus_{"abc"[i]}'] = (lambda i=i: cactus(i))
    PROPS[f'rock_{"abc"[i]}'] = (lambda i=i: rock(i))
    PROPS[f'building_{"abc"[i]}'] = (lambda i=i: building(i))
    PROPS[f'stand_{"abc"[i]}'] = (lambda i=i: stand(i))
    PROPS[f'tyres_{["red", "white", "blue"][i]}'] = (lambda i=i: tyres(i))
for i in range(2):
    PROPS[f'bush_{"ab"[i]}'] = (lambda i=i: bush(i))

def render(name, out):
    reset()
    cw, ch = PROPS[name]()
    sc = setup_render(int(cw * PXU), int(ch * PXU), samples=40, ss=SS)
    # shadow catcher ground
    bpy.ops.mesh.primitive_plane_add(size=300, location=(0, 0, 0))
    g = bpy.context.object; g.is_shadow_catcher = True
    from mathutils import Vector
    w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.85, .9, 1, 1); bg.inputs[1].default_value = .9
    bpy.ops.object.light_add(type='SUN')
    s = bpy.context.object
    s.rotation_euler = Vector((.3, -.42, -1)).normalized().to_track_quat('-Z', 'Y').to_euler()
    s.data.energy = 3.4; s.data.angle = .22; s.data.color = (1, .97, .92)
    ortho_cam(cw, loc=(0, 0, 60))
    sc.render.filepath = os.path.join(out, name + ".png")
    bpy.ops.render.render(write_still=True)

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:]
    out = argv[0]; os.makedirs(out, exist_ok=True)
    names = argv[1:] or list(PROPS)
    for n in names:
        render(n, out)
