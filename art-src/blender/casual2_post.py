"""Casual 2 post-processing for Rock Paper Scissors and Quick Tap (Pillow/NumPy): packs Blender renders, builds fx/glows procedurally.
Run: ~/.venvs/multiarena/bin/python casual2_post.py <scratch_dir> [rps] [qt]"""
import os, sys, math, shutil
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.abspath(os.path.join(HERE, '..', '..', 'multiarena-godot', 'assets', 'sprites', 'casual2'))
SCR = sys.argv[1]
STYLES = ['classic', 'gloves', 'robot', 'cartoon', 'gauntlet', 'cyber']
POSES = ['rock', 'paper', 'scissors', 'lizard', 'spock', 'fistup', 'fistdown']


def save(im, game, name):
    p = os.path.join(BASE, game, name)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    im.save(p, optimize=True)


def radial(size, fn):
    yy, xx = np.mgrid[0:size, 0:size]
    r = np.sqrt((xx - size / 2 + .5) ** 2 + (yy - size / 2 + .5) ** 2) / (size / 2)
    th = np.arctan2(yy - size / 2 + .5, xx - size / 2 + .5)
    return fn(r, th)


def white_alpha(a):
    im = Image.new('RGBA', a.shape[::-1], (255, 255, 255, 0))
    im.putalpha(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)))
    return im


def rps():
    for st in STYLES:
        for pz in POSES:
            for pl in (1, 2):
                src = f'{SCR}/rps/{st}_{pz}_p{pl}.png'
                if os.path.exists(src):
                    save(Image.open(src).convert('RGBA'), 'rps', f'hands_{st}/{pz}_p{pl}.png')
    # reveal burst: 512x512 white-gold starburst (tint with modulate), ring + 16 rays
    def burst(r, th):
        rays = (0.5 + 0.5 * np.cos(th * 16)) ** 6
        core = np.clip(1 - r * 1.6, 0, 1) ** 1.5
        ring = np.exp(-((r - 0.62) / 0.045) ** 2) * 0.9
        halo = np.clip(1 - r, 0, 1) ** 2.2 * 0.5
        a = core + rays * np.clip(1 - r, 0, 1) ** 1.2 * 0.8 + ring + halo
        return np.where(r < 1, a, 0)
    im = radial(512, burst)
    save(white_alpha(im), 'rps', 'fx_burst.png')
    # outcome glows 384x384: soft radial plates (white; tint gold/red/silver) with a rim ring
    for name, ring_w in (('win', 0.05), ('lose', 0.03), ('draw', 0.04)):
        def f(r, th, rw=ring_w):
            a = np.clip(1 - r, 0, 1) ** 1.6 * 0.75 + np.exp(-((r - 0.8) / rw) ** 2) * 0.8
            return np.where(r < 1, a, 0)
        save(white_alpha(radial(384, f)), 'rps', f'glow_{name}.png')
    # hand contact shadow 256x96 (black alpha, centre = hand centre + (0, 60)), blurred ellipse
    S = 2
    m = Image.new('L', (256 * S, 96 * S), 0)
    ImageDraw.Draw(m).ellipse((26 * S, 22 * S, 230 * S, 78 * S), fill=255)
    m = m.filter(ImageFilter.GaussianBlur(11 * S)).resize((256, 96), Image.LANCZOS)
    sh = Image.new('RGBA', (256, 96), (0, 0, 0, 0))
    sh.putalpha(m.point(lambda v: int(v * 0.5)))
    save(sh, 'rps', 'hand_shadow.png')


def qt():
    for sz in ('small', 'big'):
        for stt in ('idle', 'wait', 'go', 'go_audio', 'pressed', 'false', 'locked'):
            for pl in (1, 2):
                src = f'{SCR}/qt/pad_{sz}_{stt}_p{pl}.png'
                if not os.path.exists(src):
                    continue
                im = Image.open(src).convert('RGBA')
                gw, gh, rs = (960, 300, 1.0) if sz == 'small' else (960, 1054, 0.5)
                # soft gloss band on the pad surface (inset 54 px from the canvas edge at full-res, rounded 36)
                if stt not in ('locked',):
                    S = 2
                    W, H = im.size
                    ins = 54 * rs * S
                    top = ins + 6 * S
                    gl = Image.new('L', (W * S, H * S), 0)
                    d = ImageDraw.Draw(gl)
                    band_h = (min(gh, 300) * 0.38) * rs * S
                    if pl == 1:
                        box = (ins + 10 * S, top, W * S - ins - 10 * S, top + band_h)
                    else:
                        box = (ins + 10 * S, H * S - top - band_h, W * S - ins - 10 * S, H * S - top)
                    d.rounded_rectangle(box, 30 * rs * S, fill=255)
                    gl = gl.filter(ImageFilter.GaussianBlur(5 * S * rs))
                    # vertical fade
                    g = np.asarray(gl, float) / 255
                    ramp = np.linspace(1, 0, H * S) if pl == 1 else np.linspace(0, 1, H * S)
                    g = g * ramp[:, None] * (0.10 if stt == 'pressed' else 0.20)
                    ga = Image.fromarray((g * 255).astype(np.uint8)).resize((W, H), Image.LANCZOS)
                    pad_alpha = im.getchannel('A')
                    ga = ImageChops.multiply(ga, pad_alpha)
                    ov = Image.new('RGBA', (W, H), (255, 255, 255, 0))
                    ov.putalpha(ga)
                    im.alpha_composite(ov)
                save(im, 'quick_tap', f'pad_{sz}_{stt}_p{pl}.png')
    # halo glow around the pad (white, tint): small 1056x396 (margin 48 around the 960x300 pad rect), big at half scale 528x603
    for sz, (gw, gh, rs) in (('small', (960, 300, 1.0)), ('big', (960, 1054, 0.5))):
        mg = 48
        W, H = int((gw + 2 * mg) * rs), int((gh + 2 * mg) * rs)
        S = 2
        g = Image.new('L', (W * S, H * S), 0)
        ImageDraw.Draw(g).rounded_rectangle((mg * rs * S, mg * rs * S, (mg + gw) * rs * S, (mg + gh) * rs * S), 60 * rs * S, fill=255)
        a = g.filter(ImageFilter.GaussianBlur(26 * rs * S))
        b = g.filter(ImageFilter.GaussianBlur(9 * rs * S))
        arr = np.clip(np.asarray(a, float) * 1.5 + np.asarray(b, float) * 0.35, 0, 255) / 255
        # only outside the pad
        inv = 1 - np.asarray(g, float) / 255
        arr = arr * np.clip(inv * 1.0 + 0.0, 0, 1)
        im = white_alpha(arr).resize((W, H), Image.LANCZOS)
        save(im, 'quick_tap', f'glow_pad_{sz}.png')
    # press ripple ring 256x256 white
    def rip(r, th):
        return np.where(r < 1, np.exp(-((r - 0.78) / 0.07) ** 2) * 0.9 + np.clip(1 - r, 0, 1) ** 2 * 0.2, 0)
    save(white_alpha(radial(256, rip)), 'quick_tap', 'fx_ripple.png')


if __name__ == '__main__':
    what = sys.argv[2:] or ['rps', 'qt']
    if 'rps' in what:
        rps()
    if 'qt' in what:
        qt()
