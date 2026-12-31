"""Pack sword2 sprites (run with ~/.venvs/multiarena/bin/python). Reads art-src/render/sword2/{p1,p2}/*.png (432px) -> 144px strips + frames.json."""
import os, json
import numpy as np
from PIL import Image, ImageDraw
ROOT = '/Users/harshkhokhariya/Desktop/MultiArena'
SRC = ROOT + '/art-src/render/sword2'; OUT = ROOT + '/multiarena-godot/assets/sprites/sword2'
os.makedirs(OUT, exist_ok=True)
ANIMS = {  # frames, fps, loop
 'idle': (4, 5, True), 'walk': (6, 12, True), 'attack': (6, 15, False), 'heavy': (6, 12, False), 'block': (3, 8, False),
 'dodge': (4, 14, False), 'hit': (3, 12, False), 'guardbreak': (3, 6, True), 'victory': (4, 7, True), 'defeat': (4, 5, False)}
DIRS = ['front', 'frontright', 'right', 'backright', 'back']
F = 144; PIV = (72, 99); PAD = 2
total_px = 0; boxes = {}; cells = {}
def load(v, an, d, i): return Image.open('%s/%s/%s_%s_%s_%02d.png' % (SRC, v, v, an, d, i)).convert('RGBA').resize((F, F), Image.LANCZOS)
for an, (n, fps, loop) in ANIMS.items():
    for d in DIRS:
        fr = {v: [load(v, an, d, i) for i in range(n)] for v in ('p1', 'p2')}
        bb = None
        for v in fr:
            for im in fr[v]:
                a = np.array(im)[:, :, 3]; ys, xs = np.where(a > 6)
                b = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
                bb = b if bb is None else (min(bb[0], b[0]), min(bb[1], b[1]), max(bb[2], b[2]), max(bb[3], b[3]))
        bb = (max(0, bb[0] - PAD), max(0, bb[1] - PAD), min(F, bb[2] + PAD), min(F, bb[3] + PAD)); boxes[(an, d)] = bb
        w, h = bb[2] - bb[0], bb[3] - bb[1]
        if bb[0] == 0 or bb[1] == 0 or bb[2] == F or bb[3] == F: print('WARNING touches frame edge', an, d, bb)
        for v in fr:
            strip = Image.new('RGBA', (w * n, h))
            for i, im in enumerate(fr[v]): strip.paste(im.crop(bb), (i * w, 0))
            strip.save('%s/%s_%s_%s.png' % (OUT, v, an, d), optimize=True)
            total_px += w * h * n; cells[(v, an, d)] = fr[v]
j = {'frame_size': [F, F], 'pivot': list(PIV),
     'camera': 'orthographic, 52 deg pitch (38 deg tilt from vertical), 22.5 px per world unit at frame scale; same camera angle as sumo2',
     'directions': DIRS,
     'mirror_rule': 'Render headings front, frontright, right, backright, back (screen-relative, facing: front=down-screen, back=up-screen). For left-side headings flip the sprite horizontally about the pivot x (x=72 of the 144 frame): draw with scale.x = -1 and region offset mirrored: off_x_mirrored = 144 - (off_x + w). The sword is in the right hand, so mirrored (left) headings show it in the left hand.',
     'strip_layout': 'Each PNG is a horizontal strip of N cropped frames of size crop.w x crop.h. crop.x/crop.y is the top-left of the crop inside the 144x144 frame; the pivot stays (72,99) in frame coordinates, so draw the strip frame at (-72 + crop.x, -99 + crop.y) relative to the ground contact point.',
     'variants': {'p1': 'coral outfit #F16A55', 'p2': 'blue outfit #548EFF'}, 'files': '{p1|p2}_{anim}_{dir}.png',
     'animations': {}, 'crops': {}, 'baked_shadow': False,
     'phases': {'attack': {'windup': [0, 1], 'active': [2, 3], 'recovery': [4, 5]}, 'heavy': {'windup': [0, 2], 'active': [3, 4], 'recovery': [5, 5]},
                'block': {'raise': [0, 0], 'hold': [1, 2]}, 'dodge': {'dash': [0, 2], 'recover': [3, 3]}},
     'notes': 'dodge = backward hop with tucked legs (character faces the opponent); defeat = kneel and slump with sword planted; guardbreak = staggered, sword flung up; block is non-looping: play frames then hold the last frame (or ping-pong frames 1-2).'}
for an, (n, fps, loop) in ANIMS.items(): j['animations'][an] = {'frames': n, 'fps': fps, 'loop': loop}
for (an, d), bb in boxes.items(): j['crops'].setdefault(an, {})[d] = {'x': bb[0], 'y': bb[1], 'w': bb[2] - bb[0], 'h': bb[3] - bb[1]}
j['memory_bytes_uncompressed_rgba'] = total_px * 4; j['memory_mb'] = round(total_px * 4 / 1048576, 2)
j['total_frames'] = 2 * 5 * sum(n for n, _, _ in ANIMS.values())
j['memory_mb_uncropped_equivalent'] = round(j['total_frames'] * F * F * 4 / 1048576, 2)
json.dump(j, open(OUT + '/frames.json', 'w'), indent=1)
print('memory MB', j['memory_mb'], 'frames', j['total_frames'])
def sheet(v, path, cell=112):
    rows = list(ANIMS); S = Image.new('RGBA', (5 * 3 * cell, len(rows) * cell), (92, 74, 58, 255)); dr = ImageDraw.Draw(S)
    for r, an in enumerate(rows):
        n = ANIMS[an][0]; idx = sorted(set([0, n // 2, n - 1])); idx = (idx + [idx[-1]] * 3)[:3]
        for c, d in enumerate(DIRS):
            for k, i in enumerate(idx):
                im = cells[(v, an, d)][i].resize((cell, cell), Image.LANCZOS); x, y = (c * 3 + k) * cell, r * cell
                S.alpha_composite(im, (x, y)); px = x + int(PIV[0] * cell / F); py = y + int(PIV[1] * cell / F)
                dr.line([px - 4, py, px + 4, py], fill=(0, 255, 255, 255)); dr.line([px, py - 4, px, py + 4], fill=(0, 255, 255, 255))
        dr.text((3, r * cell + 3), an, fill=(255, 255, 255, 255))
    S.convert('RGB').save(path)
os.makedirs(ROOT + '/art-src/previews', exist_ok=True)
sheet('p1', ROOT + '/art-src/previews/sword2_sheet.png'); sheet('p2', ROOT + '/art-src/previews/sword2_sheet_p2.png')
