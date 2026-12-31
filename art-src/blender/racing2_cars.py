"""Racing Cars: top-down car bodies (nose +X). Heightfield sports-car meshes rendered with Cycles.
Run: Blender -b --python racing2_cars.py -- OUT_DIR [car_id ...]
Canvas 512x288 (2x supersample of 256x144), 6 px per game unit at final size."""
import bpy, sys, os, math
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from common import reset, setup_render, ortho_cam, sun, hexc

CARS = [
 ("rookie", "4DA3FF", "FFFFFF", "FF5A5A", 30, 16, .8, False, False, ""),
 ("roadster", "FF7A3D", "FFE9C7", "4DA3FF", 31, 16, .7, False, True, ""),
 ("rally", "2DBE4E", "F5F5F5", "FFC93C", 30, 17, .85, True, False, "rally"),
 ("turbo", "E63946", "FFD6D9", "F5F5F5", 32, 16, .62, True, True, "intake"),
 ("muscle", "7B2FF7", "F5D142", "E63946", 34, 18, .9, False, True, "scoop"),
 ("drift", "FF3DA1", "1B1B2F", "3DD6FF", 31, 16, .66, True, False, "carbon"),
 ("falcon", "F5F5F5", "2D7FD3", "E63946", 33, 15, .4, True, False, "roundel"),
 ("vortex", "00D4B4", "0B3D3A", "FF3DA1", 34, 15, .36, True, True, "intake"),
 ("thunder", "FFC93C", "1B1B2F", "4DA3FF", 33, 17, .74, True, True, "twin"),
 ("apex", "1A1A2E", "E63946", "F5F5F5", 35, 16, .32, True, False, "intake"),
]
PXU = 6.0
CW, CH = 256, 144
SS = 2

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

def lin(h):
    return np.array(hexc(h))

def build(car):
    cid, c1, c2, alt, L, W, nose, spoiler, stripe, extra = car
    hw0 = W / 2
    tip = max(hw0 * nose * .85, 1.5)
    step = 0.09
    xs = np.arange(-L / 2 - 1.6, L / 2 + 1.6, step)
    ys = np.arange(-W / 2 - 1.6, W / 2 + 1.6, step)
    X, Y = np.meshgrid(xs, ys, indexing='ij')
    px = [-L / 2, -L / 2 + 1.5, -.18 * L, .14 * L, .34 * L, L / 2 - 1, L / 2 + .2]
    ph = [.86 * hw0, hw0, hw0, hw0, hw0 * (.55 + .45 * nose), tip, tip * .45]
    # smooth the planform with a rounded profile
    hwx = np.interp(X, px, ph)
    ecap = np.clip((L / 2 - np.abs(X)) / 3.2, 0, 1)
    hwx = hwx * np.sqrt(1 - (1 - ecap) ** 2) if True else hwx
    hwx = np.maximum(hwx, .01)
    u = np.abs(Y) / np.maximum(hwx, .01)
    inside = (u < 1) & (np.abs(X) < L / 2 + .0)
    # rounded end caps
    e = 2.2
    cap = np.clip((L / 2 - np.abs(X)) / e, 0, 1)
    cap = np.sqrt(1 - (1 - cap) ** 2)
    # spoiler footprint
    spx0, spx1 = -L / 2 - 1.0, -L / 2 + 2.2
    wing = spoiler & False if False else None
    wing = (X > spx0) & (X < spx1) & (np.abs(Y) < W / 2 + .6) if spoiler else np.zeros_like(X, bool)
    # wheel arches
    wx = L * .68 * .5 * .95
    notch = np.zeros_like(X, bool)
    lip = np.zeros_like(X, bool)
    wl = L * .2
    for sx in (-wx, wx):
        for sy in (-1, 1):
            q = ((X - sx) / (wl / 2 + .7)) ** 2 + ((Y - sy * (W / 2 + .2)) / 1.9) ** 2
            notch |= q < 1
            lip |= (q >= 1) & (q < 1.5)
    mask = (inside | wing) & ~notch
    mask &= ~(np.abs(X) > L / 2) | wing
    # --- height
    xn = X / L
    deck = 1.55 - 1.0 * smooth(.08, .5, xn) - .55 * smooth(-.2, -.5, xn) + .35 * np.exp(-((xn + .27) / .12) ** 2)
    dome = np.power(np.clip(1 - u ** 2.6, 0, 1), .55)
    shoulder = .16 * np.exp(-((u - .82) / .09) ** 2)
    z = (deck * dome + shoulder) * cap + .05
    cab = 0.0
    cx = -L * .04
    f0, f1, r1, r0 = cx + .2 * L, cx + .06 * L, cx - .14 * L, cx - .22 * L
    prof = np.where(X > f1, (f0 - X) / (f0 - f1), np.where(X < r1, (X - r0) / (r1 - r0), 1.0))
    prof = np.clip(prof, 0, 1)
    v = np.abs(Y) / (W * .34 * (1 - .18 * smooth(cx, f0, X)))
    cabin = 1.35 * smooth(0, 1, prof) * np.power(np.clip(1 - v ** 3.2, 0, 1), .5) * (X < f0) * (X > r0)
    z = z + cabin
    # spoiler wing: raised plate with end plates
    if spoiler:
        z = np.where(wing, 2.6 + .2 * np.exp(-((X - (-L / 2 + .6)) / .7) ** 2) + np.where(np.abs(Y) > W / 2 - .3, .8, 0), z)
    # scoop / bumps
    ex = np.zeros_like(X)
    if extra == "scoop":
        sc = (X > .16 * L) & (X < .34 * L) & (np.abs(Y) < .17 * W)
        z = z + sc * .5 * np.clip(1 - (np.abs(Y) / (.17 * W)) ** 2, 0, 1) * np.clip((X - .16 * L) / 2, 0, 1)
    # mirrors
    for sy in (-1, 1):
        mr = ((X - (cx + .13 * L)) / 1.4) ** 2 + ((Y - sy * W * .47) / .9) ** 2 < 1
        z = np.where(mr & inside, z + .7, z)
    # --- colour layers
    paint = np.ones(X.shape + (1,)) * 0
    col = np.zeros(X.shape + (3,))
    gl = np.zeros_like(X)
    em = np.zeros_like(X)
    return dict(X=X, Y=Y, z=z, mask=mask, u=u, hwx=hwx, cabin=cabin, cx=cx, f1=f1, r1=r1, f0=f0, r0=r0, lip=lip,
                wing=wing, inside=inside, L=L, W=W, nose=nose, stripe=stripe, extra=extra, spoiler=spoiler, c2=c2, xs=xs, ys=ys)

def colours(d, body_hex):
    X, Y, L, W = d['X'], d['Y'], d['L'], d['W']
    body = lin(body_hex) * .9
    sec = lin(d['c2']) * .88
    col = np.zeros(X.shape + (3,)) + body
    gl = np.zeros_like(X)
    em = np.zeros_like(X)
    cab = d['cabin']
    # stripe
    sw = .09 * W
    twin = d['extra'] == 'twin'
    if d['stripe']:
        if twin:
            s = (np.abs(np.abs(Y) - .07 * W) < .03 * W)
        else:
            s = np.abs(Y) < sw
        s &= (np.abs(X) < L * .47) & d['inside']
        col[s] = sec
    if d['extra'] == 'roundel':
        r = ((X - .27 * L) ** 2 + Y ** 2) < (.1 * W) ** 2
        col[r] = lin("1B1B2F"); r2 = ((X - .27 * L) ** 2 + Y ** 2) < (.065 * W) ** 2; col[r2] = sec
        r3 = (np.abs(Y) < .12 * W) & (X > L * .1) & (X < L * .4) & False
    if d['extra'] == 'rally':
        r = ((X - .26 * L) ** 2 + Y ** 2) < (.13 * W) ** 2
        col[r] = lin("F5F5F5"); col[r & (((X - .26 * L) ** 2 + Y ** 2) < (.09 * W) ** 2)] = lin("15161B")
    if d['extra'] == 'carbon':
        cb = (X > .12 * L) & (X < .46 * L) & (np.abs(Y) < .26 * W) & d['inside']
        wv = ((np.floor(X * 1.6) + np.floor(Y * 1.6)) % 2)
        col[cb] = np.where(wv[cb][:, None] > 0, lin("17181D"), lin("23252C"))
    if d['extra'] == 'scoop':
        sc = (X > .16 * L) & (X < .34 * L) & (np.abs(Y) < .17 * W)
        col[sc] = lin("15161B")
    if d['extra'] == 'intake':
        for sy in (-1, 1):
            vt = (X > .0 * L) & (X < .1 * L) & (np.abs(Y - sy * .43 * W) < .05 * W) & d['inside'] & (cab < .05)
            col[vt] = lin("15161B")
    # glass
    roof = (X < d['f1']) & (X > d['r1']) & (np.abs(Y) < .235 * W)
    g = (cab > .1) & ~roof
    # A/C pillars: keep body paint thin along the outer rim
    pill = (cab > .1) & (np.abs(Y) > .33 * W) & (X > d['r1'] - .3) & (X < d['f1'] + .3) & ((np.abs(X - d['r1']) < .35) | (np.abs(X - d['f1']) < .35))
    g &= ~pill
    band = np.clip(1 - np.abs((X * .5 + Y * .35) % 6 - 3) / 1.2, 0, 1) * .5
    col[g] = lin("0B1119") + lin("5A7FA0")[None, :] * band[g][:, None] * .35; gl[g] = 1
    col[roof & (cab > .1)] = body * .88 + .0
    if d['stripe'] and not twin:
        rs = roof & (np.abs(Y) < sw) & (cab > .1)
        col[rs] = sec
    # mirrors paint
    for sy in (-1, 1):
        mr = ((X - (d['cx'] + .13 * L)) / 1.4) ** 2 + ((Y - sy * W * .47) / .9) ** 2 < 1
        col[mr & d['inside']] = body * .9
    # lamps (lens follow the planform)
    ur = np.abs(Y) / np.maximum(d['hwx'], .01)
    hh = (X > L / 2 - 4.6) & (X < L / 2 - 1.0) & (ur > .42) & (ur < .95) & (np.abs(Y) > .6)
    col[hh] = lin("1B1C21")
    hl = (X > L / 2 - 4.1) & (X < L / 2 - 1.7) & (ur > .5) & (ur < .88) & (np.abs(Y) > .8)
    col[hl] = lin("FFE9A8"); em[hl] = .9; gl[hl] = .5
    tl = (X < -L / 2 + 2.2) & (X > -L / 2 + .2) & (ur > .4) & (ur < .93)
    col[tl] = lin("B01012"); em[tl] = .35; gl[tl] = .5
    # dark nose grille, rear diffuser
    gr = (X > L / 2 - 1.2) & (ur < .5)
    col[gr] = lin("15161B")
    df = (X < -L / 2 + .5) & (ur < .35)
    col[df] = lin("15161B")
    # spoiler
    if d['spoiler']:
        w = d['wing']
        col[w] = sec if d['c2'].upper() not in ('F5F5F5', 'FFFFFF') else body * .6
        col[w & (np.abs(Y) > W / 2 - .3)] = lin("15161B")
        col[w & (X < -L / 2 + .45) & (X > -L / 2 + .2)] *= .6
    # arch lips (rubber trim)
    col[d['lip']] = lin("1B1C21")
    return col.astype(np.float32), gl.astype(np.float32), em.astype(np.float32)

def make_mesh(d):
    X, Y, z, mask = d['X'], d['Y'], d['z'], d['mask']
    nx, ny = X.shape
    idx = -np.ones(X.shape, int)
    vm = mask.copy()
    # keep vertices of any cell with all four corners masked
    cell = mask[:-1, :-1] & mask[1:, :-1] & mask[:-1, 1:] & mask[1:, 1:]
    used = np.zeros(X.shape, bool)
    used[:-1, :-1] |= cell; used[1:, :-1] |= cell; used[:-1, 1:] |= cell; used[1:, 1:] |= cell
    n = used.sum()
    idx[used] = np.arange(n)
    verts = np.stack([X[used], Y[used], z[used]], 1)
    ci, cj = np.nonzero(cell)
    faces = np.stack([idx[ci, cj], idx[ci + 1, cj], idx[ci + 1, cj + 1], idx[ci, cj + 1]], 1)
    me = bpy.data.meshes.new("car")
    me.from_pydata(verts.tolist(), [], faces.tolist())
    ob = bpy.data.objects.new("car", me)
    bpy.context.scene.collection.objects.link(ob)
    for p in me.polygons:
        p.use_smooth = True
    me.attributes.new("Col", 'FLOAT_COLOR', 'POINT')
    me.attributes.new("gl", 'FLOAT', 'POINT')
    me.attributes.new("em", 'FLOAT', 'POINT')
    return ob, used

def make_material(ob):
    m = bpy.data.materials.new("paint")
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    ac = nt.nodes.new('ShaderNodeAttribute'); ac.attribute_name = "Col"
    ag = nt.nodes.new('ShaderNodeAttribute'); ag.attribute_name = "gl"
    ae = nt.nodes.new('ShaderNodeAttribute'); ae.attribute_name = "em"
    nt.links.new(ac.outputs['Color'], b.inputs['Base Color'])
    mixr = nt.nodes.new('ShaderNodeMath'); mixr.operation = 'MULTIPLY_ADD'
    mixr.inputs[1].default_value = -.28; mixr.inputs[2].default_value = .3
    nt.links.new(ag.outputs['Fac'], mixr.inputs[0])
    nt.links.new(mixr.outputs[0], b.inputs['Roughness'])
    b.inputs['Metallic'].default_value = .25
    if 'Coat Weight' in b.inputs:
        b.inputs['Coat Weight'].default_value = .8
        b.inputs['Coat Roughness'].default_value = .05
    nt.links.new(ac.outputs['Color'], b.inputs['Emission Color'])
    nt.links.new(ae.outputs['Fac'], b.inputs['Emission Strength'])
    ob.data.materials.append(m)

def world_env():
    w = bpy.data.worlds.new("W")
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes['Background']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    nt.links.new(sep.outputs['Z'], ramp.inputs[0])
    ramp.color_ramp.elements[0].position = .35
    ramp.color_ramp.elements[0].color = (.18, .2, .24, 1)
    ramp.color_ramp.elements[1].position = .9
    ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1)
    nt.links.new(ramp.outputs['Color'], bg.inputs[0])
    bg.inputs[1].default_value = .75

def render_car(car, out_dir):
    reset()
    d = build(car)
    ob, used = make_mesh(d)
    make_material(ob)
    world_env()
    sun((0.3, -0.45, -1.0), 1.5, angle=0.4)
    sc = setup_render(CW, CH, samples=48, ss=SS)
    ortho_cam(CW / PXU, loc=(0, 0, 30))
    bpy.context.scene.cycles.use_denoising = True
    for tag, hexc_ in (("p1", car[1]), ("p2", car[3])):
        col, gl, em = colours(d, hexc_)
        me = ob.data
        c4 = np.concatenate([col[used], np.ones((used.sum(), 1), np.float32)], 1)
        me.attributes["Col"].data.foreach_set("color", c4.ravel())
        me.attributes["gl"].data.foreach_set("value", gl[used])
        me.attributes["em"].data.foreach_set("value", em[used])
        sc.render.filepath = os.path.join(out_dir, f"car_{car[0]}_{tag}.png")
        bpy.ops.render.render(write_still=True)

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:]
    out = argv[0]
    ids = argv[1:]
    os.makedirs(out, exist_ok=True)
    for c in CARS:
        if not ids or c[0] in ids:
            render_car(c, out)
