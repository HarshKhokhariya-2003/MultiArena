"""Post-process Blender renders: downsample, outline, sheets, shadow, dust, arena, JSON, previews, manifest.
Run with ~/.venvs/multiarena/bin/python sumo_post.py"""
import os, json, math, random
from PIL import Image, ImageFilter, ImageDraw, ImageChops, ImageFont
ROOT = '/Users/harshkhokhariya/Desktop/MultiArena'
RAW = f'{ROOT}/art-src/render/raw'
OUT = f'{ROOT}/multiarena-godot/assets/sprites/sumo'
PREV = f'{ROOT}/art-src/previews'
os.makedirs(OUT, exist_ok=True); os.makedirs(PREV, exist_ok=True)
FS = 256
ANIMS = {'idle': (4, 6), 'walk': (6, 12), 'charge': (4, 10), 'push': (4, 10), 'defend': (3, 8), 'knockback': (3, 8), 'fall': (4, 8)}
LOOP = {'idle': True, 'walk': True, 'charge': False, 'push': True, 'defend': True, 'knockback': False, 'fall': False}
FACE = {'idle': 'neutral', 'walk': 'neutral', 'charge': 'strain', 'push': 'strain', 'defend': 'strain', 'knockback': 'shocked', 'fall': 'shocked'}

def finish(im):
    im = im.convert('RGBA').resize((FS, FS), Image.LANCZOS)
    a = im.getchannel('A')
    d = a.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(0.7))
    d = d.point(lambda v: min(255, int(v * 1.6)))
    outline = Image.new('RGBA', im.size, (52, 30, 24, 255)); outline.putalpha(d)
    res = Image.alpha_composite(outline, im)
    return res

edge_hits = []
for v in ('p1', 'p2'):
    for an, (n, fps) in ANIMS.items():
        frames = []
        for i in range(n):
            f = finish(Image.open(f'{RAW}/{v}_{an}_{i:02d}.png'))
            bb = f.getchannel('A').point(lambda x: 255 if x > 8 else 0).getbbox()
            if bb[0] <= 1 or bb[1] <= 1 or bb[2] >= FS - 1 or bb[3] >= FS - 1: edge_hits.append((v, an, i, bb))
            f.save(f'{OUT}/{v}_{an}_{i:02d}.png', optimize=True); frames.append(f)
        sheet = Image.new('RGBA', (FS * n, FS), (0, 0, 0, 0))
        for i, f in enumerate(frames): sheet.paste(f, (i * FS, 0))
        sheet.save(f'{OUT}/{v}_{an}_sheet.png', optimize=True)
    for fc in ('neutral', 'strain', 'shocked'):
        finish(Image.open(f'{RAW}/{v}_face_{fc}.png')).save(f'{OUT}/{v}_face_{fc}.png', optimize=True)
print('edge hits', edge_hits)

# contact shadow sprite (separate, not rotated by game)
sh = Image.new('L', (FS, FS), 0); dr = ImageDraw.Draw(sh)
dr.ellipse((FS / 2 - 78 + 6, FS / 2 - 56 + 12, FS / 2 + 78 + 6, FS / 2 + 56 + 12), fill=150)
sh = sh.filter(ImageFilter.GaussianBlur(16))
shadow = Image.new('RGBA', (FS, FS), (30, 18, 10, 255)); shadow.putalpha(sh)
shadow.save(f'{OUT}/shadow.png', optimize=True)

# dust puffs 128x128
random.seed(3)
blobs = [(random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(0.55, 1.0)) for _ in range(9)]
for k in range(3):
    t = (k + 1) / 3
    im = Image.new('RGBA', (128, 128), (0, 0, 0, 0))
    for (bx, by, br) in blobs:
        r = (12 + 22 * t) * br
        cx, cy = 64 + bx * (10 + 30 * t), 64 + by * (8 + 26 * t) - 6 * t
        layer = Image.new('L', (128, 128), 0); ImageDraw.Draw(layer).ellipse((cx - r, cy - r, cx + r, cy + r), fill=255)
        layer = layer.filter(ImageFilter.GaussianBlur(3 + 3 * t))
        alpha = int(210 * (1 - 0.72 * t ** 1.5) )
        col = Image.new('RGBA', (128, 128), (232, 214, 182, 255)); col.putalpha(layer.point(lambda v: v * alpha // 255))
        hl = Image.new('RGBA', (128, 128), (255, 248, 232, 255)); m = Image.new('L', (128, 128), 0)
        ImageDraw.Draw(m).ellipse((cx - r * .8 - r * .25, cy - r * .8 - r * .25, cx + r * .4, cy + r * .4), fill=140)
        m = ImageChops.multiply(m.filter(ImageFilter.GaussianBlur(4)), layer); hl.putalpha(m.point(lambda v: v * alpha // 255))
        im = Image.alpha_composite(im, col); im = Image.alpha_composite(im, hl)
    im.save(f'{OUT}/dust_{k:02d}.png', optimize=True)

# arena
ar = Image.open(f'{ROOT}/art-src/render/arena_raw.png').convert('RGBA')
ar.save(f'{OUT}/dohyo_arena.png', optimize=True)

# json
frames_json = {'frame_size': [FS, FS], 'facing': 'up (north) in image space; rotate sprite in game', 'variants': ['p1', 'p2'],
    'file_pattern': '{variant}_{anim}_{NN}.png', 'sheet_pattern': '{variant}_{anim}_sheet.png (horizontal strip)',
    'expressions': 'baked per animation (neutral/strain/shocked); also separate full-pose face frames {variant}_face_{neutral|strain|shocked}.png',
    'animations': {an: {'frames': n, 'fps': fps, 'loop': LOOP[an], 'expression': FACE[an], 'sheet_size': [FS * n, FS]} for an, (n, fps) in ANIMS.items()},
    'shadow': {'file': 'shadow.png', 'size': [FS, FS], 'note': 'separate soft contact shadow, offset toward bottom-right; do not rotate with body'},
    'dust': {'files': ['dust_00.png', 'dust_01.png', 'dust_02.png'], 'frame_size': [128, 128], 'fps': 12},
    'character_body_center_px': [128, 128], 'suggested_display_px': 128,
    'arena': {'file': 'dohyo_arena.png', 'size': [1024, 1024], 'center_px': [512, 512], 'playable_inner_radius_px': 386,
              'rope_outer_radius_px': 440, 'rope_centerline_radius_px': 412, 'clay_mound_radius_px': 472, 'outer_base_radius_px': 505,
              'note': 'playable_inner_radius_px = inside edge of straw rope; four bales protrude ~12px at N/E/S/W'}}
js = json.dumps(frames_json, indent=2)
open(f'{ROOT}/art-src/sumo_frames.json', 'w').write(js); open(f'{OUT}/sumo_frames.json', 'w').write(js)

# manifest
mp = f'{ROOT}/art-src/manifest.json'
man = json.load(open(mp)) if os.path.exists(mp) else {}
entries = man if isinstance(man, list) else man.setdefault('assets', []) if isinstance(man, dict) else []
if isinstance(man, dict) and 'assets' not in man and not man: man = {'assets': entries}
lic = 'original, generated in Blender, project-owned'
def add(src, rt, size, desc):
    entries[:] = [e for e in entries if e.get('runtime') != rt]
    entries.append({'source_script': src, 'runtime': rt, 'size_px': size, 'license': lic, 'description': desc})
add('art-src/blender/sumo_render.py + sumo_char.py + sumo_post.py', 'multiarena-godot/assets/sprites/sumo/{p1,p2}_{idle,walk,charge,push,defend,knockback,fall}_NN.png', [FS, FS], 'sumo wrestler animation frames (P1 coral / P2 blue mawashi)')
add('art-src/blender/sumo_post.py', 'multiarena-godot/assets/sprites/sumo/{p1,p2}_{anim}_sheet.png', [FS, FS], 'horizontal sprite sheets per animation')
add('art-src/blender/sumo_render.py', 'multiarena-godot/assets/sprites/sumo/{p1,p2}_face_{neutral,strain,shocked}.png', [FS, FS], 'idle pose with alternate facial expressions')
add('art-src/blender/sumo_post.py', 'multiarena-godot/assets/sprites/sumo/shadow.png', [FS, FS], 'soft contact shadow')
add('art-src/blender/sumo_post.py', 'multiarena-godot/assets/sprites/sumo/dust_{00,01,02}.png', [128, 128], 'dust puff frames (procedural, Pillow)')
add('art-src/blender/sumo_arena.py', 'multiarena-godot/assets/sprites/sumo/dohyo_arena.png', [1024, 1024], 'top-down dohyo; centre (512,512), playable inner radius 386px')
add('art-src/blender/sumo_post.py', 'multiarena-godot/assets/sprites/sumo/sumo_frames.json', None, 'frame counts, fps, arena radii')
json.dump(man if isinstance(man, (dict, list)) else entries, open(mp, 'w'), indent=2)

# previews
bg = (118, 132, 104, 255)
names = list(ANIMS)
rows = []
sheet = Image.new('RGBA', (FS * 6 + 20, (FS + 6) * len(names) * 2 + 10), bg)
y = 5
for v in ('p1', 'p2'):
    for an in names:
        s = Image.open(f'{OUT}/{v}_{an}_sheet.png'); sheet.alpha_composite(s, (10, y)); y += FS + 6
sheet.convert('RGB').save(f'{PREV}/sumo_sheet.png')
# 128px readability strip
strip = Image.new('RGBA', (128 * 8, 128 * 2), bg)
for r, v in enumerate(('p1', 'p2')):
    for c, (an, i) in enumerate([('idle', 0), ('walk', 1), ('walk', 4), ('charge', 0), ('charge', 3), ('push', 1), ('defend', 1), ('knockback', 1)]):
        f = Image.open(f'{OUT}/{v}_{an}_{i:02d}.png').resize((128, 128), Image.LANCZOS); strip.alpha_composite(f, (c * 128, r * 128))
strip.convert('RGB').save(f'{PREV}/sumo_readability_128.png')
abg = Image.new('RGBA', (1100, 1100), (36, 42, 38, 255)); abg.alpha_composite(ar, (38, 38))
a2 = abg.copy()
# demo: characters on the arena + shadow, radius ring overlay in separate image
sh_ = Image.open(f'{OUT}/shadow.png')
for (x, y, v, an, i, rot) in [(380, 512, 'p1', 'push', 1, -90), (644, 512, 'p2', 'push', 2, 90)]:
    c = Image.open(f'{OUT}/{v}_{an}_{i:02d}.png').rotate(rot, Image.BICUBIC)
    a2.alpha_composite(sh_, (x - 128 + 38, y - 128 + 38)); a2.alpha_composite(c, (x - 128 + 38, y - 128 + 38))
d = ImageDraw.Draw(a2); R = 386; cx = 512 + 38
d.ellipse((cx - R, cx - R, cx + R, cx + R), outline=(255, 60, 60, 255), width=2)
a2.convert('RGB').save(f'{PREV}/sumo_arena.png')
print('done')
