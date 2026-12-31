"""Goalkeeper sprites: 6 kits x 8 poses. blender -b --python penalty2_keeper.py [-- kit_id ...]
Renders 3x supersampled cells to scratch; penalty2_post.py downsizes. Hip pivot at origin, ortho front view."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from penalty2_lib import *

PPM = 56.0; CW, CH = 128, 148; SS = 3
HIPX, HIPY = 64, 84           # pivot pixel inside the cell
KITS = {
 'classic': dict(jersey='#2DBE4E', shorts='#1B1B2F', gloves='#FFD84A', skin='#F2C29B', hair='#3B2A20', trim='#FFFFFF'),
 'street':  dict(jersey='#FF8A3D', shorts='#2B2D42', gloves='#F5F5F5', skin='#C68A5E', hair='#111111', trim='#2B2D42'),
 'pro':     dict(jersey='#1E4FD9', shorts='#F5F5F5', gloves='#FF3D5A', skin='#E8B48A', hair='#6B4A2B', trim='#F5F5F5'),
 'neon':    dict(jersey='#FF3DA1', shorts='#14141F', gloves='#39FF88', skin='#F2C29B', hair='#39FF88', trim='#39FF88'),
 'arctic':  dict(jersey='#BFE6FF', shorts='#2A7FB5', gloves='#FFFFFF', skin='#F7D6BD', hair='#D9E8F5', trim='#2A7FB5'),
 'golden':  dict(jersey='#F5C542', shorts='#7A4B00', gloves='#2B2D42', skin='#A86B45', hair='#1A1209', trim='#7A4B00'),
}
S = 0.2   # shoulder half width
# joints in (x, z): sh=shoulder, el=elbow, ha=hand per side sign; knee/foot; head centre; face mood
def side(sx, p): return (sx * p[0], p[1])
POSES = {
 'ready':   dict(el=(0.54, 0.64), ha=(0.88, 0.93), kn=(0.15, -0.47), ft=(0.17, -0.88), head=(0, 0.80), mood='calm'),
 'step':    dict(el=(0.54, 0.64), ha=(0.88, 0.93), kn=(0.15, -0.47), ft=(0.17, -0.88), head=(0, 0.80), mood='calm',
                 stepL=dict(kn=(0.30, -0.47), ft=(0.42, -0.86)), stepR=dict(kn=(0.10, -0.45), ft=(0.08, -0.80))),
 'crouch':  dict(el=(0.44, 0.34), ha=(0.68, 0.62), kn=(0.32, -0.40), ft=(0.30, -0.86), head=(0, 0.78), mood='focus'),
 'stretch': dict(el=(0.19, 0.99), ha=(0.12, 1.36), kn=(0.12, -0.47), ft=(0.13, -0.92), head=(0, 0.80), mood='focus'),
 'stretch_low': dict(el=(0.14, 0.96), ha=(0.06, 1.33), kn=(0.28, -0.40), ft=(0.30, -0.80), head=(0, 0.80), mood='focus',
                 stepR=dict(kn=(0.05, -0.50), ft=(-0.02, -0.94))),
 'celebrate': dict(el=(0.34, 0.95), ha=(0.42, 1.30), kn=(0.22, -0.46), ft=(0.30, -0.90), head=(0, 0.82), mood='shout', fist=True),
 'conceded': dict(el=(0.46, 0.72), ha=(0.14, 0.92), kn=(0.18, -0.46), ft=(0.24, -0.90), head=(0, 0.73), mood='sad', sh_drop=0.05),
 'hold':    dict(el=(0.34, 0.30), ha=(0.09, 0.40), kn=(0.15, -0.47), ft=(0.19, -0.88), head=(0, 0.80), mood='happy', front=True),
}

def build(kit, pose):
    P = POSES[pose]
    jer = mat('jer', kit['jersey'], 0.62, sheen=0.5)
    sho = mat('sho', kit['shorts'], 0.6, sheen=0.4)
    trm = mat('trm', kit['trim'], 0.55, sheen=0.3)
    glv = mat('glv', kit['gloves'], 0.5, coat=0.2)
    skn = mat('skn', kit['skin'], 0.55)
    hair = mat('hair', kit['hair'], 0.5)
    boot = mat('boot', '#15171F', 0.35, coat=0.4)
    dark = mat('dark', '#14161C', 0.5)
    white = mat('white', '#F5F5F5', 0.4)
    dy = -0.07 if P.get('front') else 0.0
    drop = P.get('sh_drop', 0.0)
    shz = 0.55 - drop
    # torso + shirt hem
    tube((0, 0.0, 0.13), (0, 0, 0.5 - drop), 0.19, 0.235, jer)
    sphere((0, 0, 0.55 - drop), 0.235, jer, scale=(1.0, 0.72, 0.55))
    tube((0, -0.15, 0.16), (0, -0.16, 0.48 - drop), 0.04, 0.04, trm)  # centre placket stripe
    # side panels
    for sx in (-1, 1):
        tube((sx * 0.19, -0.02, 0.16), (sx * 0.225, -0.02, 0.46 - drop), 0.035, 0.035, trm)
    # collar
    bpy.ops.mesh.primitive_torus_add(location=(0, -0.01, 0.62 - drop), major_radius=0.085, minor_radius=0.028, major_segments=24, minor_segments=10)
    c = bpy.context.object; c.scale = (1, 0.9, 0.8); shade(c, trm)
    # neck, head
    hx, hz = P['head']; hz -= drop * 0.6
    tube((0, 0, 0.60 - drop), (hx * 0.5, 0, hz - 0.08), 0.058, 0.058, skn)
    sphere((hx, 0, hz), 0.128, skn, scale=(0.95, 0.95, 1.05))
    sphere((hx, 0.03, hz + 0.035), 0.138, hair, scale=(1.0, 0.95, 0.82))          # hair cap (back and top)
    sphere((hx, -0.10, hz + 0.075), 0.085, hair, scale=(1.35, 0.5, 0.45))          # fringe
    for sx in (-1, 1):
        sphere((hx + sx * 0.12, 0.0, hz - 0.005), 0.032, skn, scale=(0.5, 0.8, 1.0))   # ears
    # face
    mood = P['mood']
    look = -0.02 if mood == 'sad' else 0.0
    for sx in (-1, 1):
        sphere((hx + sx * 0.05, -0.118, hz + 0.0 + look), 0.022, white, scale=(1.0, 0.5, 1.15), seg=16)
        sphere((hx + sx * 0.05, -0.131, hz - 0.004 + look), 0.012, dark, scale=(1, 0.5, 1), seg=12)
        bz = 0.045 + (0.012 if mood == 'sad' else 0.0)
        ang = (-0.4 if mood in ('focus', 'shout') else (0.3 if mood == 'sad' else 0.0)) * sx
        tube((hx + sx * 0.075, -0.12, hz + bz + ang * 0.03), (hx + sx * 0.025, -0.125, hz + bz - ang * 0.03), 0.009, 0.009, hair, seg=8, caps=False)
    sphere((hx, -0.128, hz - 0.03), 0.018, skn, scale=(1, 0.8, 1), seg=12)   # nose
    if mood in ('shout', 'happy'):
        sphere((hx, -0.118, hz - 0.075), 0.032 if mood == 'shout' else 0.026, dark, scale=(1.2, 0.35, 0.8 if mood == 'shout' else 0.4), seg=16)
    elif mood == 'sad':
        tube((hx - 0.03, -0.12, hz - 0.085), (hx + 0.03, -0.12, hz - 0.085), 0.007, 0.007, dark, seg=8, caps=False)
    else:
        tube((hx - 0.025, -0.12, hz - 0.075), (hx + 0.025, -0.12, hz - 0.075), 0.007, 0.007, dark, seg=8, caps=False)
    # legs
    for sx in (-1, 1):
        kn = P['kn']; ft = P['ft']
        ov = P.get('stepL' if sx < 0 else 'stepR')
        if ov: kn = ov.get('kn', kn); ft = ov.get('ft', ft)
        hip = (sx * 0.10, 0.0, 0.0)
        k3 = (sx * kn[0], -0.01, kn[1]); f3 = (sx * ft[0], -0.01, ft[1])
        tube(hip, k3, 0.125, 0.10, sho)
        tube(k3, f3, 0.085, 0.07, trm)
        # boot
        d = V(f3) - V(k3); dx = 0.03 * sx if abs(d.x) > 0.01 else 0
        sphere((f3[0] + dx, -0.06, f3[2] - 0.035), 0.075, boot, scale=(0.95, 1.7, 0.62))
        sphere((f3[0] + dx, -0.145, f3[2] - 0.045), 0.045, boot, scale=(1.0, 1.0, 0.6), seg=16)
        tube((f3[0] - 0.05, -0.08, f3[2] - 0.075), (f3[0] + 0.05, -0.08, f3[2] - 0.075), 0.012, 0.012, white, seg=8, caps=False)
    sphere((0, 0, 0.04), 0.235, sho, scale=(1.0, 0.8, 0.8))      # shorts hips
    # arms
    for sx in (-1, 1):
        sh = (sx * S, dy * 0.4, shz)
        el = (sx * P['el'][0], dy, P['el'][1] - drop); ha = (sx * P['ha'][0], dy - (0.04 if pose != 'conceded' else 0.1), P['ha'][1] - drop)
        if P.get('front'): el = (sx * P['el'][0], -0.12, P['el'][1]); ha = (sx * P['ha'][0], -0.15, P['ha'][1])
        sphere(sh, 0.105, jer)
        tube(sh, el, 0.09, 0.075, jer)
        tube((sh[0] + (el[0] - sh[0]) * 0.3, sh[1], sh[2] + (el[2] - sh[2]) * 0.3), (sh[0] + (el[0] - sh[0]) * 0.42, sh[1], sh[2] + (el[2] - sh[2]) * 0.42), 0.087, 0.086, trm, caps=False)  # sleeve band
        tube(el, ha, 0.072, 0.058, jer)
        v = (V(ha) - V(el)).normalized()
        tube(V(ha) - v * 0.1, V(ha) - v * 0.06, 0.066, 0.066, trm, caps=False)    # cuff
        # glove: palm + 4 fingers + thumb
        gc = V(ha) + v * 0.05
        if P.get('fist'):
            sphere(gc + v * 0.02, 0.085, glv, scale=(1, 0.9, 1))
        else:
            sphere(gc + v * 0.04, 0.082, glv, scale=(1.05, 0.65, 1.0))
            perp = V((v.z, 0, -v.x)).normalized() * -1
            for i in range(4):
                off = perp * ((i - 1.5) * 0.034)
                tube(gc + v * 0.06 + off, gc + v * (0.15 - abs(i - 1.5) * 0.015) + off * 1.15, 0.019, 0.017, glv, seg=10)
            tube(gc + perp * (-0.06 * sx) + v * 0.0, gc + perp * (-0.095 * sx) + v * 0.07, 0.022, 0.018, glv, seg=10)
            tube(gc - v * 0.01 + V((0, -0.04, 0)), gc + v * 0.06 + V((0, -0.04, 0)), 0.065, 0.065, trm, caps=False)

def lights():
    area((-2.5, -4, 3.5), (0, 0, 0.3), 700, 4, '#FFF4E6')
    area((3.5, -3, 1.2), (0, 0, 0.2), 220, 4, '#CFE0FF')
    area((0, 3.5, 2.5), (0, 0, 0.3), 380, 3, '#FFFFFF')   # rim from behind
    area((0, -3, -3), (0, 0, 0), 90, 4, '#BFD0A0')
    world('#8892A8', 0.55)

def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    kits = argv or list(KITS)
    only = os.environ.get('PEN_POSES'); poses = only.split(',') if only else list(POSES)
    setup(CW * SS, CH * SS, 40)
    for kid in kits:
        for pose in poses:
            clear()
            for l in [o for o in bpy.data.objects if o.type == 'LIGHT']: bpy.data.objects.remove(l, do_unlink=True)
            lights(); build(KITS[kid], pose)
            camz = -(HIPY / PPM) + CH / PPM / 2 + 0.0    # centre of cell relative to hip
            camz = (CH / 2 - HIPY) / PPM
            finish(os.path.join(TMP, f'keeper_{kid}_{pose}.png'), (0, -6, camz), ortho=CW / PPM)
            print('done', kid, pose)
main()
