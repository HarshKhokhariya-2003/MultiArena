"""Football strips: 8 designs x 20 rotation frames. blender -b --python penalty2_ball.py [-- id ...]
Rotation about the screen X axis; frame k = k*18 deg, front surface moving DOWN (forward roll / topspin as the ball flies away)."""
import sys, os, math, random
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from penalty2_lib import *

BALLS = {
 'classic': ('#F7F7F2', '#2B2D42', '#C9CCD6'), 'crimson': ('#F5F5F5', '#D62839', '#7A1020'),
 'ocean': ('#E8F4FF', '#1E6FD9', '#0B3A7A'), 'golden': ('#F5C542', '#7A4B00', '#FFF2B0'),
 'neon': ('#1B1B2F', '#39FF88', '#FF3DA1'), 'street': ('#FF8A3D', '#2B2D42', '#FFD9B8'),
 'galaxy': ('#3A1C71', '#D76D77', '#FFAF7B'), 'frost': ('#EAF7FF', '#6EC6F5', '#2A7FB5'),
}
NF = 20; FR = 48; SS = 4
def rgb(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])

def geom():
    phi = (1 + 5 ** 0.5) / 2
    ico = np.array([(0, 1, phi), (0, -1, phi), (0, 1, -phi), (0, -1, -phi), (1, phi, 0), (-1, phi, 0), (1, -phi, 0), (-1, -phi, 0), (phi, 0, 1), (-phi, 0, 1), (phi, 0, -1), (-phi, 0, -1)], float)
    ico /= np.linalg.norm(ico, axis=1)[:, None]
    faces = []
    for i in range(12):
        for j in range(i + 1, 12):
            for k in range(j + 1, 12):
                if ico[i] @ ico[j] > 0.4 and ico[j] @ ico[k] > 0.4 and ico[i] @ ico[k] > 0.4: faces.append(ico[i] + ico[j] + ico[k])
    fc = np.array(faces); fc /= np.linalg.norm(fc, axis=1)[:, None]
    return ico, fc

def make_tex(bid, path, n=512):
    prim, sec, acc = [rgb(c) for c in BALLS[bid]]
    ico, fc = geom()
    u = (np.arange(2 * n) + 0.5) / (2 * n) * 2 * np.pi; v = (np.arange(n) + 0.5) / n * np.pi
    U, Vv = np.meshgrid(u, v)
    d = np.stack([np.sin(Vv) * np.cos(U), np.sin(Vv) * np.sin(U), np.cos(Vv)], -1)
    cp = d @ ico.T; dp = np.arccos(np.clip(cp.max(-1), -1, 1)); ip = cp.argmax(-1)
    ch = d @ fc.T; ia = ch.argsort(-1)
    dh = np.arccos(np.clip(np.take_along_axis(ch, ia[..., -2:], -1), -1, 1))   # nearest two hex centres (angles)
    idf = ia[..., -1]; dh1 = dh[..., 1]; dh0 = dh[..., 0]
    pent = dp < 0.335
    seam = (np.abs(dh0 - dh1) < 0.026) & (dp > 0.30)
    seam_soft = np.clip(1 - np.abs(dh0 - dh1) / 0.05, 0, 1) * (dp > 0.30)
    pseam = np.clip(1 - np.abs(dp - 0.335) / 0.02, 0, 1)
    img = np.ones((n, 2 * n, 3)) * prim
    emis = np.zeros((n, 2 * n))
    z = d[..., 2]; lon = np.arctan2(d[..., 1], d[..., 0])
    seamc = np.array([0.55, 0.55, 0.58]); pentc = sec; seamw = 1.0
    rng = np.random.default_rng(hash(bid) % 1000)
    # local star/angle around nearest hex centre
    c_ = fc[idf]; ang = np.arccos(np.clip((d * c_).sum(-1), -1, 1))
    t1 = np.cross(c_, np.array([0.3, 0.5, 0.8])); t1 /= np.linalg.norm(t1, axis=-1, keepdims=True); t2 = np.cross(c_, t1)
    az = np.arctan2((d * t2).sum(-1), (d * t1).sum(-1))
    if bid == 'classic':
        pentc = np.array([0.07, 0.07, 0.09]); seamc = np.array([0.62, 0.62, 0.64])
    elif bid == 'crimson':
        pentc = acc
        for off in (-0.55, 0.0, 0.55):
            img[np.abs(z - off) < 0.13] = sec
        img[np.abs(z - 0.88) < 0.04] = acc; img[np.abs(z + 0.88) < 0.04] = acc
        seamc = np.array([0.5, 0.5, 0.55])
    elif bid == 'ocean':
        pentc = acc
        wv = np.sin(lon * 3 + z * 7) * 0.18 + z
        for k, off in enumerate((-0.6, -0.2, 0.2, 0.6)):
            img[np.abs(wv - off) < 0.09] = sec if k % 2 == 0 else acc
        seamc = np.array([0.45, 0.55, 0.7])
    elif bid == 'golden':
        pentc = sec; seamc = sec * 0.9 + 0.1
        r = 0.20 + 0.07 * np.cos(5 * az); img[(ang < r) & ~pent] = acc * 0.8 + 0.2 * prim
        r2 = 0.10 + 0.035 * np.cos(5 * az + 0.6); img[(ang < r2) & ~pent] = sec * 0.55 + prim * 0.45
    elif bid == 'neon':
        pentc = acc; seamc = sec; seamw = 2.2
        emis = np.maximum(seam_soft * 1.0, pent * 0.7)
        img[(ang < 0.17) & ~pent] = np.array([0.1, 0.11, 0.2])
        img[(ang > 0.17) & (ang < 0.2) & ~pent] = sec * 0.9; emis = np.maximum(emis, ((ang > 0.17) & (ang < 0.2) & ~pent) * 0.55)
    elif bid == 'street':
        pentc = np.array([0.12, 0.12, 0.17]); seamc = np.array([0.15, 0.12, 0.12])
        hv = (idf * 37 % 7)
        dark = np.isin(idf, [i for i in range(len(fc)) if i % 3 == 0]) & ~pent
        img[dark] = sec * 0.9; 
        paint = (np.sin(lon * 9 + z * 5) + np.sin(z * 13 - lon * 4) > 1.5) & ~pent
        img[paint] = acc * 0.9
        sp = (rng.random((n, 2 * n)) > 0.996); img[sp & ~pent] = np.array([0.1, 0.1, 0.14])
    elif bid == 'galaxy':
        t = (z * 0.5 + 0.5)[..., None]; img = prim * (1 - t) + sec * t * 0.8 + 0.05
        glow = np.exp(-((z * 1.2 + np.sin(lon * 2) * 0.3) ** 2) * 4)[..., None]
        img = img + acc * glow * 0.35
        st = rng.random((n, 2 * n)) > 0.9965; img[st] = 1.0
        pentc = acc; seamc = np.array([0.82, 0.5, 0.75])
    elif bid == 'frost':
        pentc = acc
        alt = np.isin(idf, [i for i in range(len(fc)) if i % 2 == 0]) & ~pent
        img[alt] = prim * 0.55 + sec * 0.45
        cr = (np.abs(np.sin(az * 6)) < 0.05) & (ang < 0.25) & ~pent; img[cr] = acc * 0.6 + 0.4
        seamc = np.array([0.5, 0.7, 0.85])
    sm = np.clip(seam_soft * seamw, 0, 1)[..., None]
    img = img * (1 - sm) + seamc * sm
    pm = pent[..., None] * 1.0
    img = img * (1 - pm) + pentc * pm
    pe = (pseam * (~pent))[..., None] * 0.6
    img = img * (1 - pe) + seamc * pe
    img = np.clip(img, 0, 1)
    tp = os.path.join(TMP, f'balltex_{bid}.png'); ep = os.path.join(TMP, f'ballem_{bid}.png')
    for p, a in ((tp, img), (ep, img * emis[..., None])):
        rgba = np.concatenate([a, np.ones((n, 2 * n, 1))], -1)[::-1]
        im = bpy.data.images.new(os.path.basename(p), 2 * n, n, alpha=False)
        im.pixels.foreach_set(rgba.astype(np.float32).ravel()); im.filepath_raw = p; im.file_format = 'PNG'; im.save()
        bpy.data.images.remove(im)
    return tp, ep

def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    ids = argv or list(BALLS)
    setup(FR * SS, FR * SS, 32)
    world('#9AA6BD', 0.7)
    area((-1.2, -2.2, 1.8), (0, 0, 0), 120, 1.6, '#FFF4E6')
    area((1.6, -1.5, -0.4), (0, 0, 0), 25, 1.5, '#CFE0FF')
    area((0, 1.5, 1.2), (0, 0, 0), 40, 1.5, '#FFFFFF')
    for bid in ids:
        tp, ep = make_tex(bid, None)
        for o in [o for o in bpy.data.objects if o.type == 'MESH']: bpy.data.objects.remove(o, do_unlink=True)
        m = bpy.data.materials.new('ball'); m.use_nodes = True
        nt = m.node_tree; b = nt.nodes['Principled BSDF']
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(tp); t.image.colorspace_settings.name = 'sRGB'
        e = nt.nodes.new('ShaderNodeTexImage'); e.image = bpy.data.images.load(ep); e.image.colorspace_settings.name = 'Non-Color'
        nt.links.new(t.outputs['Color'], b.inputs['Base Color']); nt.links.new(e.outputs['Color'], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = 2.5 if bid == 'neon' else 0.0
        b.inputs['Roughness'].default_value = 0.32; b.inputs['Coat Weight'].default_value = 0.5; b.inputs['Coat Roughness'].default_value = 0.12
        r = 0.5
        bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=64, ring_count=32); o = bpy.context.object
        shade(o, m); o.rotation_mode = 'XYZ'
        for k in range(NF):
            o.rotation_euler = (math.radians(k * 360 / NF), 0, 0)
            finish(os.path.join(TMP, f'ball_{bid}_{k:02d}.png'), (0, -4, 0), ortho=1.0 * 1.04)
        print('ball done', bid)
main()
