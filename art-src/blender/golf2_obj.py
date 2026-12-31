"""Mini Golf 2 gameplay objects: ball strip, windmill body, blades, bumpers, cup, tee mats, flag. Run: blender -b --python golf2_obj.py -- [part ...]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from golf2_blib import *

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
TMP = "/private/tmp/claude-501/s/955192614905/scratchpad/g2/blades"
os.makedirs(TMP, exist_ok=True)
COURSES = {"garden": dict(acc="#FF8FB1"), "pine": dict(acc="#C8E26A"), "tropical": dict(acc="#FF6B8A"), "desert": dict(acc="#6DBB6A"),
           "snow": dict(acc="#5BA4E6"), "temple": dict(acc="#E7B84A"), "neon": dict(acc="#33F0FF"), "sky": dict(acc="#FFD166")}

def want(n):
    return not ARGS or n in ARGS

# ---------------------------------------------------------------------------------- ball
def ball():
    skin = os.path.join(OUT, "ball/ball_skin.png"); hgt = os.path.join(OUT, "ball/ball_dimple_height.png")
    for k in range(24):
        new_scene(64, 64, 4.8, 0, shadow=False, samples=64, ss=4, ambient=0.8, sun_strength=3.0)
        m = bpy.data.materials.new("ball"); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
        t1 = nt.nodes.new('ShaderNodeTexImage'); t1.image = bpy.data.images.load(skin); t1.image.colorspace_settings.name = 'sRGB'
        t2 = nt.nodes.new('ShaderNodeTexImage'); t2.image = bpy.data.images.load(hgt); t2.image.colorspace_settings.name = 'Non-Color'
        bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = 0.9; bm.inputs['Distance'].default_value = 0.08
        nt.links.new(t1.outputs['Color'], b.inputs['Base Color']); nt.links.new(t2.outputs['Color'], bm.inputs['Height'])
        nt.links.new(bm.outputs['Normal'], b.inputs['Normal'])
        b.inputs['Roughness'].default_value = 0.32; b.inputs['Coat Weight'].default_value = 0.5; b.inputs['Coat Roughness'].default_value = 0.1
        o = sph(0, 0, 5, 5.0, m, seg=96)
        o.rotation_euler = (0, math.pi / 2 + math.radians(15 * k), 0)
        # light from upper-left but camera is straight down: bring sun more overhead-left
        go("ball/_f%02d.png" % k, 64, 64, 4)
    import subprocess
    fr = [os.path.join(OUT, "ball/_f%02d.png" % k) for k in range(24)]
    subprocess.check_call(['magick'] + fr + ['+append', os.path.join(OUT, "ball/ball_roll_24.png")])
    for f in fr: os.remove(f)

# ---------------------------------------------------------------------------------- windmill
WM = {"snow": ("#F5FAFF", "#5BA4E6", "#9DB7CC"), "temple": ("#8C8370", "#E7B84A", "#463F34"),
      "neon": ("#2C3B8F", "#33F0FF", "#121A44"), "sky": ("#CFE3F2", "#FFD166", "#8FB0CB")}

def windmill_bodies():
    for c, (tower, acc, dark) in WM.items():
        new_scene(176, 176, 4, 0, anchor=(0.40, 0.40), sun_strength=3.4)
        mt = mat(tower, 0.8); ma = mat(acc, 0.35, coat=0.3, emit=acc if c == "neon" else None, emit_strength=1.5 if c == "neon" else 0)
        md = mat(dark, 0.6, 0.2)
        cyl(0, 0, 0, 12, 9.8, 8.8, mt, verts=8, flat=True)
        cyl(0, 0, 12, 4.5, 10.8, 1.6, ma, verts=8, flat=True)
        torus(0, 0, 12.1, 8.2, 0.6, md, seg=8, minor=8)
        sph(0, 0, 16.2, 3.4, mat("#C9CED6", 0.25, 1.0))
        cyl(0, 0, 14.5, 2.2, 1.2, 1.2, md)
        go("obj/windmill_body_%s.png" % c, 176, 176)

def blade_render(course, length, tag):
    tower, acc, dark = WM[course]
    P = 3.0
    w = int((length + 8) * P); h = 30
    new_scene(w, h, P, 0, anchor=(6.0 / (length + 8), 0.5), samples=48, ss=3, shadow=False)
    wood = mat("#D9B98A" if course != "neon" else "#18215E", 0.6, emit="#33F0FF" if course == "neon" else None, emit_strength=2.4 if course == "neon" else 0)
    sail = mat(acc if course != "snow" else "#F5FAFF", 0.7, emit=acc if course == "neon" else None, emit_strength=0.8 if course == "neon" else 0)
    rails = []
    bx((5 + length) / 2, -2.5, 0, length - 5, 1.1, 1.4, wood, 0.15); bx((5 + length) / 2, 2.5, 0, length - 5, 1.1, 1.4, wood, 0.15)
    x = 8.0
    while x < length:
        bx(x, 0, 0, 1.0, 6.0, 1.2, wood, 0.12); x += 6.5
    bx(length, 0, 0, 1.2, 6.2, 1.4, wood, 0.15)
    x = 9.0
    while x + 5.5 < length:
        bx(x + 2.75, 0, 0.2, 5.4, 3.9, 0.7, sail, 0.1); x += 6.5
    render(os.path.join(TMP, "blade_%s_%s.png" % (course, tag)), 3, (w, h))

def blades():
    for c, L, n in (("snow", 62, 3), ("temple", 66, 3), ("temple", 80, 4), ("neon", 50, 2), ("sky", 58, 2)):
        blade_render(c, L, "%d_%d" % (n, L))

# ---------------------------------------------------------------------------------- bumpers
def bumper(c):
    d = COURSES[c]; acc = d['acc']
    new_scene(144, 144, 4, 0, anchor=(0.44, 0.44))
    base = {"garden": "#FFF1D6", "pine": "#8B5E34", "tropical": "#F2D9A0", "desert": "#B5653A", "snow": "#DDEBF7",
            "temple": "#6E6556", "neon": "#121A44", "sky": "#FFFFFF"}[c]
    mb = mat(base, 0.55, 0.0, coat=0.2); ma = mat(acc, 0.22, 0.0, coat=0.6)
    cyl(0, 0, 0, 3.0, 14.0, 13.2, mb, 48)
    if c == "garden":
        sph(0, 0, 3.0, 12.2, mat("#FF6F9A", 0.25, coat=0.7), sz=0.55)
        rnd = random.Random(3)
        for i in range(8):
            a = i * 0.785 + 0.3; rr = rnd.uniform(3, 8.5)
            sph(math.cos(a) * rr, math.sin(a) * rr, 3.0 + 6.6 * math.sqrt(max(0.05, 1 - (rr / 12.2) ** 2)) - 0.3, 1.7, mat("#FFFFFF", 0.4), sz=0.55)
    elif c == "pine":
        cyl(0, 0, 3.0, 2.2, 12.6, 12.4, mat("#C79A5E", 0.5), 48)
        for R in (3.5, 6.5, 9.5):
            torus(0, 0, 5.2, R, 0.3, mat("#7A4E26", 0.6), seg=48, minor=8)
        sph(0, 0, 5.2, 3.0, mat("#8FC13A", 0.9), sz=0.35)
    elif c == "tropical":
        sph(0, 0, 3.0, 12.4, mat("#FF8FA8", 0.3, coat=0.6), sz=0.6)
        for i in range(10):
            a = i * 0.628
            cyl(math.cos(a) * 6.2, math.sin(a) * 6.2, 3.8, 6.8, 1.0, 0.45, mat("#E8446C", 0.4), 12, rot=(0, 0, 0)).rotation_euler = (math.cos(a) * 0.9, math.sin(a) * -0.9, 0)
        sph(0, 0, 9.6, 2.4, mat("#FFE8B0", 0.3))
    elif c == "desert":
        blob(0, 0, 4.5, 11.4, mat("#C98A55", 0.9), seed=2, amp=0.16, sz=0.55)
        sph(0, 0, 10.6, 3.4, mat("#6DBB6A", 0.2, coat=0.8), sz=0.8)
        for i in range(4):
            a = i * 1.57 + 0.8; sph(math.cos(a) * 7.5, math.sin(a) * 7.5, 7.0, 1.4, mat("#7E3F22", 0.8))
    elif c == "snow":
        sph(0, 0, 3.0, 12.4, mat("#FFFFFF", 0.85), sz=0.62)
        torus(0, 0, 3.4, 11.4, 0.9, ma, seg=48, minor=10)
        sph(0, 0, 8.4, 3.2, mat("#5BA4E6", 0.12, coat=1.0), sz=1.0)
    elif c == "temple":
        cyl(0, 0, 3.0, 2.2, 12.4, 11.6, mat("#8C8370", 0.8), 48)
        torus(0, 0, 5.3, 9.0, 0.7, mat("#E7B84A", 0.25, 1.0), seg=48, minor=10)
        sph(0, 0, 6.4, 4.6, mat("#E7B84A", 0.2, 0.9), sz=0.75)
        sph(0, 0, 8.9, 1.9, mat("#FF5A3C", 0.1, coat=1.0, emit="#FF8040", emit_strength=3.5))
        for i in range(4):
            a = i * 1.5708 + 0.785; bx(math.cos(a) * 11.0, math.sin(a) * 11.0, 3.0, 1.8, 1.8, 2.0, mat("#E7B84A", 0.3, 0.9), 0.2, rot=(0, 0, a))
    elif c == "neon":
        sph(0, 0, 3.0, 11.0, mat("#0C1240", 0.3), sz=0.5)
        torus(0, 0, 3.3, 12.0, 0.9, mat("#33F0FF", 0.2, emit="#33F0FF", emit_strength=7.0), seg=64, minor=10)
        torus(0, 0, 5.2, 7.0, 0.5, mat("#FF3DCB", 0.2, emit="#FF3DCB", emit_strength=5.0), seg=64, minor=10)
        sph(0, 0, 6.2, 3.8, mat("#BFFFFF", 0.2, emit="#33F0FF", emit_strength=6.0), sz=0.8)
    else:  # sky: crystal orb on cloud
        for (x, y, r) in ((8, 3, 5.0), (-7, 4, 5.4), (2, -8, 5.2), (-4, -7, 4.6)):
            sph(x, y, 2.4, r, mat("#FFFFFF", 0.9), sz=0.5)
        sph(0, 0, 8.0, 7.2, mat("#FFD166", 0.04, 0.0, coat=1.0, emit="#FFB020", emit_strength=0.8), sz=1.0)
        sph(-2.5, 2.2, 13.0, 1.6, mat("#FFFFFF", 0.1, emit="#FFFFFF", emit_strength=3.0))
    go("obj/bumper_%s.png" % c, 144, 144)

def bumpers():
    for c in COURSES: bumper(c)

# ---------------------------------------------------------------------------------- cup / tee
def cup():
    for name, rim, glow in (("cup", "#C9CED6", None), ("cup_neon", "#33F0FF", "#33F0FF"), ("cup_gold", "#E7B84A", None), ("cup_snow", "#E9F3FA", None)):
        new_scene(96, 96, 4, 0, anchor=(0.46, 0.46), sun_strength=3.0)
        mr = mat(rim, 0.22, 0.0 if name in ("cup_snow",) else 1.0, emit=glow, emit_strength=4.0 if glow else 0)
        # ring: outer 10.6, inner 9 (collision radius 9)
        torus(0, 0, 0.9, 9.8, 0.95, mr, seg=64, minor=16)
        # inside: dark funnel (inner wall ring darker) and black floor
        cyl(0, 0, 0.02, 1.2, 9.0, 8.7, mat("#1A1612", 0.9), 64)
        bpy.ops.mesh.primitive_circle_add(vertices=64, radius=8.9, fill_type='NGON', location=(0, 0, 1.25))
        f = bpy.context.object
        f.data.materials.append(mat("#060606", 1.0)); smooth(f)
        torus(0, 0, 0.5, 11.2, 0.55, mat("#3C2C1A" if name != "cup_snow" else "#B8CDE0", 0.9), seg=64, minor=10)
        go("obj/%s.png" % name, 96, 96)

def tee():
    for name, col, ring, glow in (("tee_mat", "#2F7A3C", "#FFFFFF", None), ("tee_mat_neon", "#10183F", "#33F0FF", "#33F0FF"),
                                  ("tee_mat_wood", "#6E4423", "#F0D090", None), ("tee_mat_stone", "#5E574B", "#E7B84A", None), ("tee_mat_snow", "#6FA8D8", "#FFFFFF", None)):
        new_scene(96, 96, 4, 0, anchor=(0.47, 0.47), sun_strength=3.0)
        cyl(0, 0, 0, 0.9, 8.2, 8.0, mat(col, 0.85), 48)
        torus(0, 0, 0.95, 6.6, 0.28, mat(ring, 0.4, emit=glow, emit_strength=5.0 if glow else 0), seg=48, minor=8)
        torus(0, 0, 0.95, 3.6, 0.2, mat(ring, 0.4, emit=glow, emit_strength=3.0 if glow else 0), seg=48, minor=8)
        go("obj/%s.png" % name, 96, 96)

# ---------------------------------------------------------------------------------- flag
def flag():
    # side view (camera looks along +Y), pole base at anchor; 4-frame wave strip. 96x160 per frame at 4 px/unit.
    W, H = 96, 160
    def scene_side():
        reset(); setup_render(W, H, 48, 3)
        world((0.9, 0.95, 1.0), 0.7)
        sun((0.35, 0.55, -0.75), 3.2, 0.2)
        cam = ortho_cam(max(W, H) / 4.0, loc=(0, -60, 0), rot=(math.pi / 2, 0, 0))
        m = max(W, H); ax, ay = 0.16, 0.94
        cam.data.shift_x = (0.5 - ax) * W / m; cam.data.shift_y = (ay - 0.5) * H / m
    for variant in ("white", "red", "pole"):
        frames = []
        for f in range(4 if variant != "pole" else 1):
            scene_side()
            pole = mat("#F2F2F2", 0.25, 0.3)
            if variant != "white":
                cyl(0, 0, 0, 34.0, 0.7, 0.55, pole, 24)
                sph(0, 0, 34.6, 1.1, mat("#E7B84A", 0.2, 1.0))
                cyl(0, 0, 0, 0.5, 2.4, 2.2, mat("#6B6B6B", 0.5, 0.6), 24)
            if variant != "pole":
                cm = mat("#FFFFFF" if variant == "white" else "#E5384B", 0.55, coat=0.0)
                bm = bpy.data.meshes.new("cloth"); bo = bpy.data.objects.new("cloth", bm); bpy.context.collection.objects.link(bo)
                bmx = bmesh.new(); NU, NV = 18, 8
                ph = f * math.tau / 4.0
                verts = []
                for i in range(NU + 1):
                    u = i / NU
                    top = 33.2 - 5.0 * u; bot = 23.2 + 5.0 * u
                    col = []
                    for j in range(NV + 1):
                        v = j / NV; z = top + (bot - top) * v
                        amp = 1.25 * u
                        z += amp * math.sin(u * 7.0 - ph) * 0.8
                        y = 1.6 * u * math.sin(u * 7.0 - ph + 1.2)
                        col.append(bmx.verts.new((0.6 + 16.0 * u, y, z)))
                    verts.append(col)
                for i in range(NU):
                    for j in range(NV):
                        bmx.faces.new((verts[i][j], verts[i + 1][j], verts[i + 1][j + 1], verts[i][j + 1]))
                bmx.to_mesh(bm); bmx.free(); bo.data.materials.append(cm)
                bpy.context.view_layer.objects.active = bo; bo.select_set(True); bpy.ops.object.shade_smooth()
                so = bo.modifiers.new("sol", 'SOLIDIFY'); so.thickness = 0.12
            render(os.path.join(OUT, "obj/_flag_%s_%d.png" % (variant, f)), 3, (W, H))
            frames.append(os.path.join(OUT, "obj/_flag_%s_%d.png" % (variant, f)))
        import subprocess
        outn = {"white": "flag_cloth_white_strip.png", "red": "flag_red_strip.png", "pole": "flag_pole.png"}[variant]
        if len(frames) == 1:
            os.replace(frames[0], os.path.join(OUT, "obj", outn))
        else:
            subprocess.check_call(['magick'] + frames + ['+append', os.path.join(OUT, "obj", outn)])
            for fr in frames: os.remove(fr)

if want("ball"): ball()
if want("windmill"): windmill_bodies()
if want("blades"): blades()
if want("bumpers"): bumpers()
if want("cup"): cup()
if want("tee"): tee()
if want("flag"): flag()
print("OBJ DONE")
