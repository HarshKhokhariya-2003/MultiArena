"""Effects: snake2_fx_sparkle.png (4x 128 frames = 512x128), snake2_fx_puff.png (4x128 = 512x128), snake2_fx_boost_streak.png (64x192).
blender -b --python snake2_fx.py [-- sparkle puff streak]"""
import bpy, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from snake2_lib import *
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
want = lambda k: (not argv) or (k in argv)
N = 128

def star4(x, y, size, mat, rot=0.0, thin=0.16):
    for k in range(2):
        o = ellipsoid('s', (x, y, 0.1), (size, size * thin, size * thin), mat, rot=(0, 0, rot + k * math.pi / 2), seg=16, rings=8)

def sparkle_frame(i):
    new_scene(N, N, samples=24, ss=SS)
    world((0, 0, 0), 0.0)
    ortho_cam(1.28, loc=(0, 0, 10))
    t = i / 3.0
    gold = emission('g', hexc('#FFC93A'), 1.6); white = emission('w', hexc('#FFF6D0'), 2.2)
    # central flare grows then shrinks
    c = [0.55, 0.50, 0.34, 0.14][i]
    star4(0, 0, c, gold, 0.0, 0.16)
    star4(0, 0, c * 0.62, white, 0.0, 0.11)
    ellipsoid('core', (0, 0, 0.1), (c * 0.22,) * 3, white, seg=16, rings=8)
    # radial burst particles
    rnd = random.Random(7)
    for k in range(8):
        a = k * math.pi / 4 + 0.2
        d = 0.18 + 0.38 * t + rnd.uniform(0, 0.05)
        s = [0.10, 0.12, 0.09, 0.05][i] * (1.0 if k % 2 == 0 else 0.7)
        star4(d * math.cos(a), d * math.sin(a), s, gold if k % 2 else white, 0.0, 0.3)
    path = os.path.join(OUT, '_sp%d.png' % i)
    render(path, ss=SS, size=(N, N)); return path

def puff_frame(i):
    new_scene(N, N, samples=40, ss=SS)
    world((0.9, 0.9, 1.0), 0.8); sun((0.4, -0.5, -0.8), 2.0, 0.3)
    ortho_cam(1.28, loc=(0, 0, 10))
    t = i / 3.0
    fade = [1.0, 0.85, 0.55, 0.22][i]
    m = bpy.data.materials.new('puff'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    dif = nt.nodes.new('ShaderNodeBsdfDiffuse'); dif.inputs[0].default_value = (*hexc('#EDEBF5'), 1)
    tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mx = nt.nodes.new('ShaderNodeMixShader'); out_ = nt.nodes.new('ShaderNodeOutputMaterial')
    lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = 0.35
    # opaque in the middle of each blob (facing), soft toward the silhouette
    a = RANGE(nt, lw.outputs['Facing'], 0.25, 0.9, 1.0, 0.0)
    a = M(nt, 'MULTIPLY', a, fade)
    nt.links.new(a, mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(dif.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out_.inputs[0])
    # NB: mix fac = alpha of the transparent shader -> invert so 1 means solid
    rnd = random.Random(3)
    nb = 9
    for k in range(nb):
        ang = k * 2 * math.pi / nb + rnd.uniform(-0.2, 0.2)
        d = (0.08 + 0.20 * t) * rnd.uniform(0.8, 1.1)
        r = (0.14 + 0.09 * t) * rnd.uniform(0.85, 1.15)
        ellipsoid('p', (d * math.cos(ang), d * math.sin(ang), 0.2), (r, r, r), m, seg=24, rings=14)
    ellipsoid('p', (0, 0, 0.2), ((0.17 + 0.11 * t),) * 3, m, seg=24, rings=14)
    # debris specks flying out
    dm = emission('deb', hexc('#FFF2B0'), 3.0)
    for k in range(7):
        ang = k * 2 * math.pi / 7 + 0.4; d = 0.22 + 0.26 * t
        if i < 3: ellipsoid('d', (d * math.cos(ang), d * math.sin(ang), 0.3), (0.035, 0.035, 0.035), dm, seg=8, rings=6)
    path = os.path.join(OUT, '_pf%d.png' % i)
    render(path, ss=SS, size=(N, N)); return path

if want('sparkle'): montage([sparkle_frame(i) for i in range(4)], os.path.join(OUT, 'snake2_fx_sparkle.png'))
if want('puff'): montage([puff_frame(i) for i in range(4)], os.path.join(OUT, 'snake2_fx_puff.png'))
if want('streak'):
    subprocess.check_call([os.path.expanduser('~/.venvs/multiarena/bin/python'), os.path.join(os.path.dirname(os.path.abspath(__file__)), 'snake2_streak.py')])
