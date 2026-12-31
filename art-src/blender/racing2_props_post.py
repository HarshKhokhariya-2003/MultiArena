"""Clean alpha (shadow-catcher haze), downsample 2x and write props. ~/.venvs/multiarena/bin/python racing2_props_post.py RAW_DIR"""
import sys, os, numpy as np
from PIL import Image
RAW = sys.argv[1]
OUT = '/Users/harshkhokhariya/Desktop/MultiArena/multiarena-godot/assets/sprites/racing2/props'
os.makedirs(OUT, exist_ok=True)
for f in sorted(os.listdir(RAW)):
    if not f.endswith('.png') or f == 'sheet.png':
        continue
    im = Image.open(os.path.join(RAW, f)).convert('RGBA')
    a = np.array(im).astype(np.float32)
    al = a[..., 3] / 255.
    al = np.clip((al - .05) / .95, 0, 1)
    a[..., 3] = al * 255
    pm = a.copy(); pm[..., :3] *= al[..., None]
    sm = Image.fromarray(pm.clip(0, 255).astype(np.uint8), 'RGBA').resize((im.width // 2, im.height // 2), Image.LANCZOS)
    b = np.array(sm).astype(np.float32); al2 = b[..., 3:] / 255.
    b[..., :3] = np.where(al2 > 0.004, b[..., :3] / np.maximum(al2, .004), 0)
    out = Image.fromarray(b.clip(0, 255).astype(np.uint8), 'RGBA')
    out.save(os.path.join(OUT, f), optimize=True)
    print(f, out.size)
