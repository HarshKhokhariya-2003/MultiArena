"""Boost speed-line streak 64x192 (run with ~/.venvs/multiarena/bin/python; invoked by snake2_fx.py). Procedural Pillow/NumPy."""
import os
OUT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "multiarena-godot", "assets", "sprites", "snake2"))
# speed line (Pillow/NumPy, procedural): head end at the top (bright), fades toward the tail; 3 tapered streaks
import numpy as np
from PIL import Image, ImageFilter
W, H = 64, 192
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
a = np.zeros((H, W), np.float32)
for cx, y0, y1, w in ((32, 0, 170, 5.5), (15, 24, 130, 2.6), (49, 36, 118, 2.6)):
    t = np.clip((yy - y0) / (y1 - y0), 0, 1)
    half = w * (1 - 0.85 * t) / 2 + 0.3
    core = np.clip(1 - np.abs(xx - cx) / half, 0, 1) ** 0.8
    fade = (1 - t) ** 1.4 * ((yy >= y0) & (yy <= y1))
    a = np.maximum(a, core * fade)
img = np.zeros((H, W, 4), np.float32); img[..., :3] = [1.0, 0.97, 0.86]; img[..., 3] = a
im = Image.fromarray((img * 255).astype(np.uint8), 'RGBA').filter(ImageFilter.GaussianBlur(0.7))
im.save(os.path.join(OUT, 'snake2_fx_boost_streak.png'), optimize=True)
