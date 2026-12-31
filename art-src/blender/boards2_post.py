"""boards2 post-processing: pieces (from Blender renders), board textures, frames, fx sprites (NumPy + Pillow).
  ~/.venvs/multiarena/bin/python boards2_post.py <what> [game]      what = pieces | boards | fx | all ; game = ttt c4 g5 ck
Output: multiarena-godot/assets/sprites/boards2/<game>/"""
import os, sys, math, json
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import boards2_tex as T
from boards2_tex import hexa, blur, lerp

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(os.path.join(HERE, '..', '..', 'multiarena-godot', 'assets', 'sprites', 'boards2'))
SCR = '/private/tmp/claude-501/s/955192614905/scratchpad/b2'
WHAT = sys.argv[1] if len(sys.argv) > 1 else 'all'
GAMES = sys.argv[2:] or ['ttt', 'c4', 'g5', 'ck']


def save(im, game, name):
    p = os.path.join(OUT, game, name)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    im.save(p, optimize=True)
    return p


# ====================================================================== pieces
def down(im, size):
    return im.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')


def neon_glow(im, sigma=7.0, gain=1.5):
    a = np.asarray(im, np.float32) / 255.0
    pm = a[..., :3] * a[..., 3:4]
    g = np.dstack([blur(pm[..., i], sigma) for i in range(3)]) * gain
    g2 = np.dstack([blur(pm[..., i], sigma * 2.6) for i in range(3)]) * gain * 0.55
    glow = g + g2
    rgb = np.clip(pm + glow * (1 - a[..., 3:4] * 0.0), 0, 1)
    al = np.clip(np.maximum(a[..., 3], glow.max(axis=2) * 1.2), 0, 1)
    straight = np.where(al[..., None] > 1e-4, rgb / np.maximum(al[..., None], 1e-4), 0)
    out = np.dstack([np.clip(straight, 0, 1), al])
    return Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGBA')


def pieces(game):
    d = os.path.join(SCR, game)
    if not os.path.isdir(d):
        return
    for f in sorted(os.listdir(d)):
        if not f.endswith('.png'):
            continue
        name = f[:-4]
        im = down(Image.open(os.path.join(d, f)), (256, 256))
        if name.startswith('neon'):
            im = neon_glow(im)
        save(im, game, f'pieces/{name}.png')
    if game in ('g5', 'ck', 'c4'):
        pass


# ====================================================================== common compositing
def shadow_layer(mask, dy=8, dx=0, sigma=7.0, a=0.40):
    sh = np.roll(np.roll(mask, dy, axis=0), dx, axis=1)
    return blur(sh, sigma) * a


def finish(rgb, alpha, shadow=None):
    """Composite shaded rgb (opaque where alpha>0) over a black shadow; returns straight-alpha RGBA."""
    if shadow is None:
        shadow = np.zeros_like(alpha)
    a_out = alpha + shadow * (1 - alpha)
    pm = rgb * alpha[..., None]
    straight = np.where(a_out[..., None] > 1e-4, pm / np.maximum(a_out[..., None], 1e-4), 0)
    return T.to_img(straight, a_out)


def diff_overlay(l0, l1, thr=3.5):
    """RGBA overlay O such that blend(l0, O.rgb, O.a) == l1 with the smallest possible alpha (so it compresses to almost nothing)."""
    d = l1 - l0
    need_up = np.where(d > 0, d / np.maximum(1 - l0, 1e-4), 0)
    need_dn = np.where(d < 0, -d / np.maximum(l0, 1e-4), 0)
    a = np.clip(np.maximum(need_up, need_dn).max(axis=2), 0, 1)
    a = np.where(a < thr / 255, 0, a)
    c = np.clip(l0 + d / np.maximum(a[..., None], 1e-4), 0, 1)
    return T.to_img(np.where(a[..., None] > 0, c, 0), a)


def engrave(alb, hgt, spec, m, depth=5.0, col=None, col_amt=0.6, spec_set=None, hardness=0.8):
    g = blur(m, 1.5)
    gh = blur(m, hardness)
    hgt = hgt - depth * g
    if col is not None:
        alb = lerp(alb, hexa(col)[None, None], (col_amt * np.clip(gh * 1.4, 0, 1))[..., None])
    if spec_set is not None:
        spec = lerp(spec, spec_set, np.clip(gh, 0, 1))
    return alb, hgt, spec, gh


def rr_masks(N_w, N_h, box, grow_out, r_out, grow_in, r_in):
    x0, y0, x1, y1 = box
    mo = T.rrect_mask(N_w, N_h, x0 - grow_out, y0 - grow_out, x1 + grow_out, y1 + grow_out, r_out)
    mi = T.rrect_mask(N_w, N_h, x0 - grow_in, y0 - grow_in, x1 + grow_in, y1 + grow_in, r_in)
    return mo, mi


def frame_height(mo, mi, lift=6.0, sink=4.5):
    return lift * blur(mo, 3.0) - sink * blur(mi, 2.5)


def neon_edge(rgb, mi, col, gain=1.0):
    g = blur(mi, 2.0)
    band = 4 * g * (1 - g)
    c = hexa(col)[None, None]
    return np.clip(rgb + c * (band * 1.1 * gain)[..., None] + c * (blur(band, 7.0) * 1.6 * gain)[..., None], 0, 1)


# ====================================================================== TIC TAC TOE
TTT_P, TTT_S = 40, 960
TTT_THEMES = ['arcadeFlat', 'modernMinimal', 'neonArcade', 'marbleElite', 'chalkboard']


def ttt_material(theme, N, S):
    seed = 11
    if theme == 'modernMinimal':
        surf = T.plastic(N, N, seed, '#EEF1F6', var=0.012, gloss=0.5)
        frame = T.brushed(N, N, seed, '#C9D1DE', amp=0.06)
    elif theme == 'neonArcade':
        surf = T.neon_base(N, N, seed, '#160D36')
        frame = T.plastic(N, N, seed, '#2C1C78', var=0.03, gloss=0.8)
    elif theme == 'marbleElite':
        surf = T.marble(N, N, seed, '#E8E6E1', '#7F7F8E', vein_amp=0.75, scale=1.2)
        frame = T.brushed(N, N, seed, '#B8963E', amp=0.10)
    else:  # chalkboard
        surf = T.chalkboard(N, N, seed, '#2B3F37')
        frame = T.wood(N, N, seed, '#9A7040', '#4C331D', period=40, gloss=0.4)
    return surf, frame


def ttt_boards():
    P, S = TTT_P, TTT_S
    N = S + 2 * P
    box = (P, P, P + S, P + S)
    for theme in TTT_THEMES:
        base_l0 = None
        if theme == 'arcadeFlat':
            m = T.rrect_mask(N, N, P, P, P + S, P + S, 6)
            rgb = np.broadcast_to(hexa('#DC8A6A'), (N, N, 3)).copy()
            save(T.to_img(rgb, m), 'ttt', 'base_arcadeFlat.png')
            for bw in (3, 4, 5):
                cs = S / bw
                segs = [(P + cs * i, P + 16, P + cs * i, P + S - 16) for i in range(1, bw)] + [(P + 16, P + cs * i, P + S - 16, P + cs * i) for i in range(1, bw)]
                lm = T.lines_mask(N, N, segs, 13)
                sh = np.roll(np.roll(lm, 5, 0), 4, 1) * 0.28
                a = np.clip(lm + sh * (1 - lm), 0, 1)
                col = np.where(lm[..., None] > 0.01, hexa('#0B0B0F')[None, None], 0)
                save(T.to_img(col, a), 'ttt', f'grid_arcadeFlat_{bw}.png')
            continue
        surf, frame = ttt_material(theme, N, S)
        mo, mi = rr_masks(N, N, box, 24, 38, 0, 16)
        fa, fh, fs = frame
        sa, sh_, ss = surf
        # relief-only base (no lines)
        def build(with_grid, bw=3):
            alb = sa * mi[..., None] + fa * (1 - mi)[..., None]
            hgt = sh_ * mi + fh * (1 - mi) + frame_height(mo, mi)
            spec = ss * mi + fs * (1 - mi)
            gl = None
            if with_grid:
                cs = S / bw
                segs = [(P + cs * i, P + 16, P + cs * i, P + S - 16) for i in range(1, bw)] + [(P + 16, P + cs * i, P + S - 16, P + cs * i) for i in range(1, bw)]
                lm = T.lines_mask(N, N, segs, 8)
                if theme == 'modernMinimal':
                    alb, hgt, spec, gh = engrave(alb, hgt, spec, lm, 4.5, '#8C97AD', 0.75)
                elif theme == 'marbleElite':
                    alb, hgt, spec, gh = engrave(alb, hgt, spec, lm, 2.2, '#C9A24A', 0.95, spec_set=0.95)
                elif theme == 'neonArcade':
                    alb, hgt, spec, gh = engrave(alb, hgt, spec, lm, 3.0, '#3A2A9E', 0.9)
                    gl = (lm, '#7C5CFF')
                else:
                    ch = np.clip(T.smooth(T.noise(N, N, 3, 2.2, 2.2), -0.9, 0.4) * 0.5 + 0.55, 0, 1)
                    alb, hgt, spec, gh = engrave(alb, hgt, spec, lm * ch, 0.6, '#EDF2EA', 0.88)
            rgb = T.light(alb, hgt, spec, relief=1.0, shin=30, spec_col=(1, 1, 1), ao=0.5, ao_r=6, ao_depth=4)
            if theme in ('modernMinimal',):
                rgb = np.clip(rgb + (T.sheen(N, N, 0.035, 0.3, 0.15))[..., None] * mi[..., None], 0, 1)
            if theme == 'neonArcade':
                rgb = neon_edge(rgb, mi, '#6A4BFF')
                if gl is not None:
                    c = hexa(gl[1])[None, None]
                    rgb = np.clip(rgb + c * (blur(gl[0], 1.4) * 0.9)[..., None] + c * (blur(gl[0], 9.0) * 1.7)[..., None], 0, 1)
            return rgb
        rgb0 = build(False)
        shadow = shadow_layer(mo, dy=7, sigma=6.0, a=0.42)
        save(finish(rgb0, mo, shadow), 'ttt', f'base_{theme}.png')
        base_rgba = np.asarray(Image.open(os.path.join(OUT, 'ttt', f'base_{theme}.png')), np.float32) / 255.0
        for bw in (3, 4, 5):
            rgb1 = build(True, bw)
            full = np.asarray(finish(rgb1, mo, shadow), np.float32) / 255.0
            ov = diff_overlay(base_rgba[..., :3], full[..., :3])
            # only the RGB matters (alpha is identical); the overlay keeps its own alpha
            save(ov, 'ttt', f'grid_{theme}_{bw}.png')
        print('ttt', theme)


# ====================================================================== CONNECT FOUR
C4_PPC = {'classic': 137, 'compact': 160, 'advanced': 107}
C4_DIM = {'classic': (7, 6), 'compact': (6, 5), 'advanced': (9, 7)}
C4_THEMES = ['classicBlue', 'woodenDeluxe', 'neonGrid', 'metallicChampionship', 'candyArcade']


def c4_material(theme, Nw, Nh):
    seed = 5
    if theme == 'classicBlue':
        return T.plastic(Nh, Nw, seed, '#2456D6', var=0.03, gloss=1.0), T.plastic(Nh, Nw, seed, '#1544B0', var=0.03, gloss=1.0), '#0C2B7A'
    if theme == 'woodenDeluxe':
        return T.wood(Nh, Nw, seed, '#A87040', '#5B3820', period=48, gloss=0.3), T.wood(Nh, Nw, seed + 1, '#6E4524', '#331D0D', period=40, gloss=0.3), '#3A2312'
    if theme == 'neonGrid':
        return T.neon_base(Nh, Nw, seed, '#14103A'), T.plastic(Nh, Nw, seed, '#241A78', var=0.02, gloss=0.8), '#05030F'
    if theme == 'metallicChampionship':
        return T.brushed(Nh, Nw, seed, '#6A7282', amp=0.045, vertical=True), T.brushed(Nh, Nw, seed + 1, '#9AA3B2', amp=0.03), '#2B3038'
    return T.plastic(Nh, Nw, seed, '#FFD6EC', var=0.015, gloss=1.0), T.plastic(Nh, Nw, seed, '#FF5FAE', var=0.02, gloss=1.0), '#E985C0'


def c4_boards():
    P = 32
    for bid, (bw, bh) in C4_DIM.items():
        ppc = C4_PPC[bid]
        W, H = bw * ppc, bh * ppc
        Nw, Nh = W + 2 * P, H + 2 * P
        box = (P, P, P + W, P + H)
        hole_r = 0.40 * ppc
        pts = [(P + (i + 0.5) * ppc, P + (j + 0.5) * ppc) for j in range(bh) for i in range(bw)]
        hole = T.dots_mask(Nw, Nh, pts, hole_r)
        ann = T.dots_mask(Nw, Nh, pts, hole_r + 0.075 * ppc) - hole
        ann = np.clip(ann, 0, 1)
        ring_dec = T.dots_mask(Nw, Nh, pts, hole_r + 0.135 * ppc) - T.dots_mask(Nw, Nh, pts, hole_r + 0.115 * ppc)
        ring_dec = np.clip(ring_dec, 0, 1)
        for theme in C4_THEMES:
            (sa, sh_, ss), (fa, fh, fs), rimcol = c4_material(theme, Nw, Nh)
            mo, mi = rr_masks(Nw, Nh, box, 14, 28, 0, 14)
            alb = sa * mi[..., None] + fa * (1 - mi)[..., None]
            hgt = sh_ * mi + fh * (1 - mi) + frame_height(mo, mi)
            spec = ss * mi + fs * (1 - mi)
            hgt = hgt + 3.2 * blur(ann, 2.2) - 6.0 * blur(hole, 1.4)
            alb, hgt, spec, _ = engrave(alb, hgt, spec, ring_dec, 1.8, rimcol, 0.45)
            rgb = T.light(alb, hgt, spec, relief=1.0, shin=28, ao=0.55, ao_r=9, ao_depth=5)
            if theme in ('classicBlue', 'candyArcade', 'metallicChampionship'):
                rgb = np.clip(rgb + (T.sheen(Nh, Nw, 0.05, 0.3, 0.13))[..., None] * mi[..., None], 0, 1)
            if theme == 'neonGrid':
                rgb = neon_edge(rgb, mi, '#5B3BFF')
                c = hexa('#4A38FF')[None, None]
                rg = np.clip(blur(ann, 1.2) * 0.7, 0, 1)
                rgb = np.clip(rgb + c * (rg * 0.6)[..., None] + c * (blur(ann, 6) * 1.2)[..., None], 0, 1)
            alpha = np.clip(mo * (1 - hole), 0, 1)
            shadow = shadow_layer(mo, dy=7, sigma=6.0, a=0.40) * (1 - hole * 0)  # holes get shadow-free via alpha below
            sh2 = shadow * (1 - hole)
            save(finish(rgb, alpha, sh2), 'c4', f'plate_{theme}_{bid}.png')
            print('c4', theme, bid)
        # back plate: neutral cavity, tinted by modulate with the theme grid colour
        X, Y = np.meshgrid(np.linspace(-1, 1, W), np.linspace(-1, 1, H))
        v = 0.85 - 0.30 * np.clip(np.maximum(abs(X) ** 3, abs(Y) ** 3), 0, 1) - 0.10 * (Y + 1) / 2
        n = T.fbm(H, W, 4, 90, 3)
        v = np.clip(v + 0.02 * n, 0, 1)
        save(T.to_img(np.dstack([v, v, v])), 'c4', f'back_{bid}.png')


# ====================================================================== FIVE IN A ROW
G5_S = 960
G5_THEMES = ['traditionalBamboo', 'premiumWalnut', 'marbleMaster', 'zenGarden', 'neonStrategy']
G5_GRID = {'traditionalBamboo': '#4A3416', 'premiumWalnut': '#2D1A0D', 'marbleMaster': '#555A63', 'zenGarden': '#7C6F55', 'neonStrategy': '#4A3DB8'}
G5_EDGE = {'traditionalBamboo': '#A57C34', 'premiumWalnut': '#5E3A1D', 'marbleMaster': '#9A9588', 'zenGarden': '#BFAE86', 'neonStrategy': '#4B33C9'}


def g5_surface(theme, S):
    seed = 21
    if theme == 'traditionalBamboo':
        return T.bamboo(S, S, seed, '#EBCB86', '#B58E48')
    if theme == 'premiumWalnut':
        return T.wood(S, S, seed, '#A9784A', '#5A361C', period=56, gloss=0.4)
    if theme == 'marbleMaster':
        return T.marble(S, S, seed, '#EBE9E4', '#8C8C98', vein_amp=0.7, scale=1.5)
    if theme == 'zenGarden':
        return T.sand(S, S, seed, '#E6DABF')
    return T.neon_base(S, S, seed, '#120E31')


def neutral_grid(m, gcol, theme):
    """Self-contained engraved-line overlay (dark groove + white lip on the lower-right edge); compresses to a few tens of KB."""
    g = blur(m, 0.9)
    gc = hexa(gcol)
    if theme == 'neonStrategy':
        core = np.clip(g * 1.3, 0, 1)
        halo = np.clip(blur(m, 6.0) * 1.7, 0, 1)
        a = np.clip(core + halo * 0.55 * (1 - core), 0, 1)
        rgb = lerp(hexa('#5B4DE0')[None, None], hexa('#C9C2FF')[None, None], core[..., None])
        return T.to_img(rgb, a)
    dark_a = np.clip(g * 1.35, 0, 1) * (0.62 if theme in ('marbleMaster', 'zenGarden') else 0.78)
    lip = np.clip(blur(np.roll(np.roll(m, 1, 0), 1, 1), 0.9) - g, 0, 1) * 0.55
    a = np.clip(dark_a + lip * (1 - dark_a), 0, 1)
    rgb = np.where(dark_a[..., None] >= lip[..., None] * 0.5 + 1e-4, gc[None, None], 1.0)
    return T.to_img(np.broadcast_to(rgb, m.shape + (3,)).astype(np.float32), a)


def g5_stars(bw):
    marks = [3, 9, 15]
    if bw <= 9:
        marks = [2, 4, 6]
    elif bw <= 15:
        marks = [3, 7, 11]
    return [(a, b) for a in marks for b in marks]


def g5_boards():
    S = G5_S
    for theme in G5_THEMES:
        sa, sh_, ss = g5_surface(theme, S)
        def shade(hg, al, sp, extra=None):
            rgb = T.light(al, hg, sp, relief=1.0, shin=30, ao=0.5, ao_r=4, ao_depth=2.0)
            if theme == 'marbleMaster':
                rgb = np.clip(rgb + T.sheen(S, S, 0.04, 0.3, 0.16)[..., None], 0, 1)
            return rgb
        rgb0 = shade(sh_, sa, ss)
        save(T.to_img(rgb0), 'g5', f'surface_{theme}.png')
        q = lambda a: np.round(np.clip(T.dither(a), 0, 1) * 255) / 255.0
        base = q(rgb0)
        for bid, bw in (('compact', 9), ('standard', 15), ('extended', 19)):
            cs = S / bw
            lw = {9: 3.0, 15: 2.5, 19: 2.1}[bw]
            segs = [((i + 0.5) * cs, cs * 0.5, (i + 0.5) * cs, S - cs * 0.5) for i in range(bw)] + [(cs * 0.5, (i + 0.5) * cs, S - cs * 0.5, (i + 0.5) * cs) for i in range(bw)]
            lm = T.lines_mask(S, S, segs, lw, cap=False)
            stars = [((q + 0.5) * cs, (r + 0.5) * cs) for r, q in g5_stars(bw)]
            dm = T.dots_mask(S, S, stars, max(3.0, cs * 0.11) * 0.95)
            m = np.clip(lm + dm, 0, 1)
            ov = neutral_grid(m, G5_GRID[theme], theme)
            save(ov, 'g5', f'grid_{theme}_{bid}.png')
        # nine-patch frame, 256x256, ring 24 px, margin 40
        fN = 256
        fb = (40, 40, 216, 216)
        edge = G5_EDGE[theme]
        if theme == 'premiumWalnut':
            fm = T.wood(fN, fN, 3, '#7A4A28', '#35200F', period=26, gloss=0.5)
        elif theme == 'traditionalBamboo':
            fm = T.wood(fN, fN, 3, '#C9A050', '#7E5A22', period=22, gloss=0.4)
        elif theme == 'marbleMaster':
            fm = T.marble(fN, fN, 4, '#B9B5AA', '#6F6C66', vein_amp=0.5, scale=0.5)
        elif theme == 'zenGarden':
            fm = T.wood(fN, fN, 3, '#D9C8A0', '#A88F5E', period=26, gloss=0.35)
        else:
            fm = T.plastic(fN, fN, 3, '#241A78', var=0.03, gloss=0.8)
        mo, mi = rr_masks(fN, fN, fb, 24, 34, 0, 8)
        hgt = fm[1] + frame_height(mo, mi, 7.0, 5.0)
        rgb = T.light(fm[0], hgt, fm[2], ao_r=4, ao_depth=3.0)
        if theme == 'neonStrategy':
            rgb = neon_edge(rgb, mi, '#6A4BFF', 0.8)
        alpha = mo * (1 - mi)
        save(T.to_img(rgb, alpha), 'g5', f'frame_{theme}.png')
        print('g5', theme)


# ====================================================================== CHECKERS
CK_THEMES = ['classicWood', 'walnut', 'marble', 'championship', 'metal', 'neon']
CK_COL = {  # light, dark, frame, frame2, ink
    'classicWood': ('#E9C894', '#7B4A28', '#6F4524', '#9A6B3C'), 'walnut': ('#D9B98A', '#5A3322', '#4A2A1A', '#7A4A2E'),
    'marble': ('#D8D6D0', '#34363E', '#2B2E36', '#4A4E5A'), 'championship': ('#F1EAD2', '#2F6B4A', '#14281D', '#2E5A41'),
    'metal': ('#C4CBD6', '#586272', '#4A5360', '#8C98A8'), 'neon': ('#1B1650', '#0B0830', '#1B1450', '#4B33C9')}
CK_P, CK_S = 34, 960


def ck_square_mats(theme, S):
    seed = 31
    lc, dc = CK_COL[theme][0], CK_COL[theme][1]
    if theme == 'classicWood':
        return T.wood(S, S, seed, '#F2D9A8', '#C9A06A', period=46, gloss=0.45), T.wood(S, S, seed + 2, '#9A6035', '#4A2812', period=44, vertical=True, gloss=0.45)
    if theme == 'walnut':
        return T.wood(S, S, seed, '#E6C79A', '#BC9468', period=52, gloss=0.45), T.wood(S, S, seed + 2, '#74432A', '#341B10', period=40, vertical=True, gloss=0.5)
    if theme == 'marble':
        return T.marble(S, S, seed, '#DEDCD6', '#9A98A4', vein_amp=0.7, scale=1.4), T.marble(S, S, seed + 3, '#34363E', '#B8A878', vein_amp=0.45, scale=2.2)
    if theme == 'championship':
        return T.plastic(S, S, seed, '#F1EAD2', var=0.02, gloss=0.9), T.plastic(S, S, seed + 1, '#2F6B4A', var=0.045, gloss=0.9)
    if theme == 'metal':
        return T.brushed(S, S, seed, '#C9D0DB', amp=0.04), T.brushed(S, S, seed + 1, '#586272', amp=0.05, vertical=True)
    return T.neon_base(S, S, seed, '#1B1650'), T.neon_base(S, S, seed + 1, '#0B0830')


def ck_boards():
    P, S = CK_P, CK_S
    N = S + 2 * P
    box = (P, P, P + S, P + S)
    for var, n in (('american', 8), ('international', 10)):
        sq = S / n
        dark = np.zeros((N, N), np.float32)
        def f(d, s):
            for r in range(n):
                for c in range(n):
                    if (r + c) % 2 == 1:
                        d.rectangle([(P + c * sq) * s, (P + r * sq) * s, (P + (c + 1) * sq) * s - 1, (P + (r + 1) * sq) * s - 1], fill=255)
        dm = T.draw_mask(N, N, f, ss=1)
        seam = T.lines_mask(N, N, [(P + i * sq, P, P + i * sq, P + S) for i in range(1, n)] + [(P, P + i * sq, P + S, P + i * sq) for i in range(1, n)], 1.6, cap=False)
        rng = np.random.RandomState(7)
        tone = np.ones((N, N), np.float32)
        for r in range(n):
            for c in range(n):
                tone[int(P + r * sq):int(P + (r + 1) * sq), int(P + c * sq):int(P + (c + 1) * sq)] = 1 + rng.uniform(-0.035, 0.035)
        for theme in CK_THEMES:
            lm_, dm_ = ck_square_mats(theme, N)
            la, lh, ls = lm_
            da, dh, ds = dm_
            fc, f2 = CK_COL[theme][2], CK_COL[theme][3]
            # frame: outer ring 12 px 'frame' colour + 10 px 'frame2'
            seedf = 3
            if theme in ('classicWood', 'walnut'):
                fma = T.wood(N, N, seedf, '#8C5C32' if theme == 'classicWood' else '#6B3F25', '#3F2410', period=36, gloss=0.5)
            elif theme == 'marble':
                fma = T.marble(N, N, seedf, '#3A3D46', '#8A8F9C', vein_amp=0.4, scale=1.1)
            elif theme == 'championship':
                fma = T.plastic(N, N, seedf, '#1E3B2B', var=0.03, gloss=0.9)
            elif theme == 'metal':
                fma = T.brushed(N, N, seedf, '#7C8798', amp=0.08)
            else:
                fma = T.plastic(N, N, seedf, '#1B1450', var=0.03, gloss=0.8)
            mo = T.rrect_mask(N, N, P - 22, P - 22, P + S + 22, P + S + 22, 30)
            m2 = T.rrect_mask(N, N, P - 10, P - 10, P + S + 10, P + S + 10, 24)
            mi = T.rrect_mask(N, N, P, P, P + S, P + S, 4)
            alb = (la * (1 - dm)[..., None] + da * dm[..., None]) * tone[..., None]
            hgt = lh * (1 - dm) + dh * dm
            spec = ls * (1 - dm) + ds * dm
            alb = alb * (1 - 0.22 * blur(seam, 0.9))[..., None]
            hgt = hgt - 1.2 * blur(seam, 1.0)
            alb = alb * mi[..., None] + fma[0] * (1 - mi)[..., None]
            # frame2 ring a touch lighter
            alb = np.where((m2 - mi)[..., None] > 0.5, np.clip(fma[0] * 1.25 + hexa(f2)[None, None] * 0.12, 0, 1), alb) if False else alb
            ring2 = np.clip(m2 - mi, 0, 1)
            alb = lerp(alb, np.clip(fma[0] * 1.15 + hexa(f2)[None, None] * 0.18, 0, 1), (ring2 * (1 - mi))[..., None])
            hgt = hgt * mi + fma[1] * (1 - mi) + 5.0 * blur(mo, 3.0) - 3.2 * blur(m2, 2.0) + 3.2 * blur(m2, 2.0) * 0 - 3.0 * blur(mi, 2.0)
            spec = spec * mi + fma[2] * (1 - mi)
            rgb = T.light(alb, hgt, spec, shin=28, ao=0.5, ao_r=6, ao_depth=4)
            if theme in ('championship', 'marble', 'metal'):
                rgb = np.clip(rgb + T.sheen(N, N, 0.035, 0.3, 0.15)[..., None] * mi[..., None], 0, 1)
            if theme == 'neon':
                inset = T.draw_mask(N, N, lambda d, s: [d.rectangle([(P + c * sq + 3) * s, (P + r * sq + 3) * s, (P + (c + 1) * sq - 4) * s, (P + (r + 1) * sq - 4) * s], outline=255, width=3 * s) for r in range(n) for c in range(n) if (r + c) % 2 == 1], ss=2)
                col = hexa('#4B33C9')[None, None]
                rgb = np.clip(rgb + col * (blur(inset, 1.0) * 0.55)[..., None] + col * (blur(inset, 5) * 0.8)[..., None], 0, 1)
                rgb = neon_edge(rgb, mi, '#4B33C9', 1.0)
            shadow = shadow_layer(mo, dy=9, sigma=6.5, a=0.42)
            save(finish(rgb, mo, shadow), 'ck', f'board_{theme}_{var}.png')
            print('ck', theme, var)


# ====================================================================== fx sprites (white / alpha, tint with modulate)
def radial(n, fn):
    yy, xx = np.mgrid[0:n, 0:n]
    r = np.sqrt((xx - (n - 1) / 2) ** 2 + (yy - (n - 1) / 2) ** 2) / (n / 2)
    return fn(r)


def white_rgba(a):
    rgb = np.ones(a.shape + (3,), np.uint8) * 255
    return Image.fromarray(np.dstack([rgb, (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)]), 'RGBA')


def ring_alpha(n, r0, width, glow, glow_w):
    def fn(r):
        d = np.abs(r - r0)
        core = np.clip(1 - (d - width / 2) / 0.012, 0, 1)
        gl = glow * np.exp(-(np.maximum(d - width / 2, 0) / glow_w) ** 2)
        return np.clip(core + gl * (1 - core), 0, 1)
    return radial(n, fn)


def fx_common(game):
    # win line: 256x64 nine-patch (margin 32 left / right): bright core + soft glow, white alpha
    W, H = 256, 64
    yy, xx = np.mgrid[0:H, 0:W]
    cx = np.clip(xx, 32, W - 33)
    d = np.sqrt((xx - cx) ** 2 + (yy - (H - 1) / 2) ** 2)
    core = np.clip(1 - (d - 7) / 2.0, 0, 1)
    glow = 0.65 * np.exp(-(np.maximum(d - 7, 0) / 10.0) ** 2)
    save(white_rgba(np.clip(core + glow * (1 - core), 0, 1)), game, 'fx/winline.png')


def fx_ttt():
    fx_common('ttt')
    n = 256
    # hint cell: rounded square glow (cell fill + edge)
    def f(d, s):
        d.rounded_rectangle([40 * s, 40 * s, 216 * s, 216 * s], radius=34 * s, fill=int(255 * 0.45), outline=255, width=7 * s)
    m = T.draw_mask(n, n, f, ss=3)
    m = np.clip(m + 0.7 * blur(m, 9), 0, 1)
    save(white_rgba(m), 'ttt', 'fx/hint_cell.png')
    # soft contact shadow for raised marks (black, alpha), canvas = mark canvas
    yy, xx = np.mgrid[0:n, 0:n]
    r = np.sqrt((xx - 128 - 7) ** 2 + (yy - 128 - 11) ** 2) / 100.0
    a = np.clip(1 - r, 0, 1) ** 2.0 * 0.5
    sh = np.zeros((n, n, 4), np.uint8)
    sh[..., 3] = (a * 255).astype(np.uint8)
    save(Image.fromarray(sh, 'RGBA'), 'ttt', 'fx/mark_shadow.png')


def fx_c4():
    fx_common('c4')
    n = 256
    # win glow ring: same canvas as the disc (body radius = 106.67)
    a = ring_alpha(n, 0.89 * 106.67 / 128 * 1.0 + 0.04, 0.05, 0.95, 0.07)
    save(white_rgba(a), 'c4', 'fx/disc_win_glow.png')
    # hole AO overlay: canvas = 2 x hole radius (256 px == hole diameter); dark at the rim, clear in the middle
    def fn(r):
        return np.clip(((r - 0.55) / 0.45), 0, 1) ** 2.0 * 0.62 * np.clip((1.0 - r) * 40, 0, 1)
    ao = radial(n, fn)
    rgba = np.zeros((n, n, 4), np.uint8)
    rgba[..., 3] = (ao * 255).astype(np.uint8)
    # inner-rim light from the lower right (bounce)
    save(Image.fromarray(rgba, 'RGBA'), 'c4', 'fx/hole_ao.png')
    # column preview highlight (white alpha, 128x512 stretch): soft vertical band
    cw, chh = 128, 512
    yy, xx = np.mgrid[0:chh, 0:cw]
    a = np.clip(1 - np.abs(xx - cw / 2 + 0.5) / (cw / 2 * 0.98), 0, 1) ** 0.5
    a = a * np.clip(yy / 60, 0, 1) * 0.5
    save(white_rgba(a), 'c4', 'fx/column_hover.png')
    # soft falling-disc shadow on the back plate
    sh = radial(n, lambda r: np.clip(1 - r / 0.9, 0, 1) ** 1.6 * 0.5)
    rgba = np.zeros((n, n, 4), np.uint8)
    rgba[..., 3] = (sh * 255).astype(np.uint8)
    save(Image.fromarray(rgba, 'RGBA'), 'c4', 'fx/disc_shadow.png')


def fx_g5():
    fx_common('g5')
    n = 256
    # stone shadow (matches the game's offset 0.08r, 0.14r), canvas = stone canvas
    yy, xx = np.mgrid[0:n, 0:n]
    r = np.sqrt((xx - 127.5 - 8.5) ** 2 + (yy - 127.5 - 15) ** 2) / 112.0
    a = np.clip(1 - r, 0, 1) ** 1.25 * 0.62
    a = blur(a.astype(np.float32), 3.0)
    sh = np.zeros((n, n, 4), np.uint8)
    sh[..., 3] = (np.clip(a, 0, 1) * 255).astype(np.uint8)
    save(Image.fromarray(sh, 'RGBA'), 'g5', 'fx/stone_shadow.png')
    # last move marker (ring, white alpha) body-relative: ring radius 0.5 of stone radius
    save(white_rgba(ring_alpha(n, 0.40, 0.08, 0.8, 0.07)), 'g5', 'fx/lastmove.png')
    # pending / hint ring (outer)
    save(white_rgba(ring_alpha(n, 0.78, 0.05, 0.9, 0.06)), 'g5', 'fx/hint_ring.png')
    # win glow
    save(white_rgba(ring_alpha(n, 0.85, 0.06, 0.95, 0.07)), 'g5', 'fx/stone_win_glow.png')


def fx_ck():
    fx_common('ck')
    n = 128
    # square select glow (edge glow + faint fill)
    def f(d, s):
        d.rectangle([4 * s, 4 * s, 124 * s, 124 * s], fill=int(255 * 0.30), outline=255, width=6 * s)
    m = T.draw_mask(n, n, f, ss=2)
    m = np.clip(m + 0.5 * blur(m, 5), 0, 1)
    save(white_rgba(m), 'ck', 'fx/sq_select.png')
    # last-move tint
    yy, xx = np.mgrid[0:n, 0:n]
    e = np.minimum(np.minimum(xx, n - 1 - xx), np.minimum(yy, n - 1 - yy)) / 24.0
    save(white_rgba(0.55 - 0.25 * np.clip(e, 0, 1)), 'ck', 'fx/sq_last.png')
    # legal-move dot with dark halo: 128 canvas, dot r = 0.12 cs, halo r = 0.17 cs (cs = 128 px here)
    d = np.zeros((n, n, 4), np.float32)
    rr = np.sqrt((xx - 63.5) ** 2 + (yy - 63.5) ** 2)
    halo = np.clip(1 - (rr - 21.7) / 1.5, 0, 1) * 0.35
    dot = np.clip(1 - (rr - 15.4) / 1.5, 0, 1)
    d[..., 3] = np.clip(dot + halo * (1 - dot), 0, 1)
    d[..., :3] = np.where(dot[..., None] > 0.01, 1.0, 0.0)
    save(Image.fromarray((d * 255 + 0.5).astype(np.uint8), 'RGBA'), 'ck', 'fx/sq_target_dot.png')
    # movable-piece pulse ring (r = 0.46 cs)
    save(white_rgba(radial(n, lambda r: np.clip(1 - np.abs(r - 0.92) / 0.05 + 0.0, 0, 1) * 0.95 + 0.6 * np.exp(-(np.abs(r - 0.92) / 0.08) ** 2) * 0.5).clip(0, 1) if False else ring_alpha(n, 0.92, 0.07, 0.8, 0.05)), 'ck', 'fx/ring_movable.png')
    # piece contact shadow: canvas = piece canvas 256, base centre at anchor
    n2 = 256
    yy, xx = np.mgrid[0:n2, 0:n2]
    anc = json.load(open(os.path.join(SCR, 'ck', 'anchor.json')))['anchor_px_256'] if os.path.exists(os.path.join(SCR, 'ck', 'anchor.json')) else [128, 158.7]
    ax, ay = anc[0] + 6, anc[1] + 14
    r = np.sqrt(((xx - ax) / 118.0) ** 2 + ((yy - ay) / 108.0) ** 2)
    a = blur((np.clip(1 - r, 0, 1) ** 1.4 * 0.62).astype(np.float32), 3.0)
    sh = np.zeros((n2, n2, 4), np.uint8)
    sh[..., 3] = (np.clip(a, 0, 1) * 255).astype(np.uint8)
    save(Image.fromarray(sh, 'RGBA'), 'ck', 'fx/piece_shadow.png')


if __name__ == '__main__':
    for g in GAMES:
        if WHAT in ('pieces', 'all'):
            pieces(g)
        if WHAT in ('boards', 'all'):
            {'ttt': ttt_boards, 'c4': c4_boards, 'g5': g5_boards, 'ck': ck_boards}[g]()
        if WHAT in ('fx', 'all'):
            {'ttt': fx_ttt, 'c4': fx_c4, 'g5': fx_g5, 'ck': fx_ck}[g]()
