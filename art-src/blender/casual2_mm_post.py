"""Memory Match 2 post: packs Blender card renders (scratch/mm/r_*.png), builds shadow/glow/sparkle (Pillow), writes to assets/sprites/casual2/memory_match.
Run: ~/.venvs/multiarena/bin/python casual2_mm_post.py <scratch_dir>"""
import os, sys, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(os.path.join(HERE, '..', '..', 'multiarena-godot', 'assets', 'sprites', 'casual2', 'memory_match'))
SCR = sys.argv[1]
COLLS = ['animals', 'fresh', 'space', 'vehicles']
ANG = [0, 20, 40, 60, 80]
CW, CH = 300, 390


def R(kind, a):
    return Image.open(f'{SCR}/mm/r_{kind}_{a}.png').convert('RGBA')


def save(im, n):
    im.save(os.path.join(OUT, n), optimize=True)


def rr_mask(size, rad, box=None):
    m = Image.new('L', size, 0)
    ImageDraw.Draw(m).rounded_rectangle(box or (0, 0, size[0] - 1, size[1] - 1), rad, fill=255)
    return m


def main():
    for c in COLLS:
        save(R('back_' + c, 0), f'card_back_{c}.png')
        strip = Image.new('RGBA', (CW * len(ANG), CH))
        for i, a in enumerate(ANG):
            strip.paste(R('back_' + c, a), (i * CW, 0))
        save(strip, f'flip_back_{c}.png')
    save(R('blank', 0), 'card_blank.png')
    strip = Image.new('RGBA', (CW * len(ANG), CH))
    for i, a in enumerate(ANG):
        strip.paste(R('blank', a), (i * CW, 0))
    save(strip, 'flip_blank.png')
    e = R('blank', 90)
    bb = e.getbbox()
    cx = (bb[0] + bb[2]) // 2
    edge = e.crop((cx - 12, 0, cx + 12, CH))
    save(edge, 'card_edge.png')
    # soft drop shadow, 360x450, card occupies the centre 300x390 (margin 30/30); offset is drawn by the game
    sh = Image.new('RGBA', (360, 450), (0, 0, 0, 0))
    m = Image.new('L', (360, 450), 0)
    ImageDraw.Draw(m).rounded_rectangle((34, 34, 326, 416), 36, fill=255)
    m = m.filter(ImageFilter.GaussianBlur(13))
    sh.putalpha(m.point(lambda v: int(v * 0.55)))
    save(sh, 'card_shadow.png')
    # matched-pair glow: 420x510, card at the centre 300x390 (margin 60). White, tint with modulate (gold / player colours)
    S = 2
    g = Image.new('L', (420 * S, 510 * S), 0)
    d = ImageDraw.Draw(g)
    d.rounded_rectangle((60 * S, 60 * S, 360 * S, 450 * S), 40 * S, outline=255, width=14 * S)
    outer = g.filter(ImageFilter.GaussianBlur(22 * S))
    inner = g.filter(ImageFilter.GaussianBlur(7 * S))
    a = np.clip(np.asarray(outer, float) * 1.6 + np.asarray(inner, float) * 0.9, 0, 255)
    gl = Image.new('RGBA', g.size, (255, 255, 255, 0))
    gl.putalpha(Image.fromarray(a.astype(np.uint8)))
    save(gl.resize((420, 510), Image.LANCZOS), 'glow_match.png')
    # crisp rim for the card itself (tint): 300x390 thin bevelled ring
    rim = Image.new('L', (300, 390), 0)
    ImageDraw.Draw(rim).rounded_rectangle((2, 2, 297, 387), 36, outline=255, width=7)
    ri = Image.new('RGBA', (300, 390), (255, 255, 255, 0))
    ri.putalpha(rim.filter(ImageFilter.GaussianBlur(0.8)))
    save(ri, 'rim_match.png')
    # sparkle 4-point star 96x96 + soft dot
    sp = Image.new('L', (96 * 4, 96 * 4), 0)
    d = ImageDraw.Draw(sp)
    c = 192
    d.polygon([(c, 8), (c + 26, c - 26), (384 - 8, c), (c + 26, c + 26), (c, 384 - 8), (c - 26, c + 26), (8, c), (c - 26, c - 26)], fill=255)
    sp = ImageChops.add(sp.filter(ImageFilter.GaussianBlur(10)), sp.filter(ImageFilter.GaussianBlur(1.2)))
    sps = Image.new('RGBA', sp.size, (255, 244, 200, 0))
    sps.putalpha(sp)
    save(sps.resize((96, 96), Image.LANCZOS), 'fx_sparkle.png')
    # preview sheet (not shipped): faces on blank card
    blank = R('blank', 0)
    sheet = Image.new('RGB', (CW * 4, CH * 2), (70, 110, 80))
    for i, c_ in enumerate(COLLS):
        sheet.paste(Image.open(os.path.join(OUT, f'card_back_{c_}.png')), (i * CW, 0), Image.open(os.path.join(OUT, f'card_back_{c_}.png')))
        at = Image.open(os.path.join(OUT, f'faces_{c_}.png'))
        card = blank.copy()
        face = at.crop((0, 0, 192, 192)).resize((248, 248), Image.LANCZOS)
        card.alpha_composite(face, (26, 71))
        sheet.paste(card, (i * CW, CH), card)
    sheet.save(f'{SCR}/mm_sheet.png')


main()
