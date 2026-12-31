"""Memory Match faces: renders the game's own icon shape lists (games/memory_match/mm_faces.gd, -50..50 units) with Pillow at 4x
supersampling into 192x192 cells, adds a soft baked drop shadow and gloss. One atlas per collection (6 cols x 3 rows).
Run: ~/.venvs/multiarena/bin/python casual2_mm_faces.py   -> multiarena-godot/assets/sprites/casual2/memory_match/faces_<coll>.png"""
import os, re, json, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
SRC = os.path.join(ROOT, 'multiarena-godot', 'games', 'memory_match', 'mm_faces.gd')
OUT = os.path.join(ROOT, 'multiarena-godot', 'assets', 'sprites', 'casual2', 'memory_match')
CELL, S = 192, 4
UNIT = CELL / 100.0 * 0.93   # 93% of the cell is the -50..50 square
K = '2B1B3A'
OUTLINE_W = 3.2


def load():
    t = open(SRC).read()
    i = t.index('const COLLECTIONS := ') + len('const COLLECTIONS := ')
    depth, j = 0, i
    while True:
        ch = t[j]
        depth += ch == '{'
        depth -= ch == '}'
        j += 1
        if depth == 0:
            break
    body = t[i:j]
    body = re.sub(r'(?<![A-Za-z"])K(?![A-Za-z"])', '"2B1B3A"', body)
    body = re.sub(r'(?<![A-Za-z"])W(?![A-Za-z"])', '"FFFFFF"', body)
    body = re.sub(r',(\s*[}\]])', r'\1', body)
    return json.loads(body)


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def ellipse(x, y, rx, ry, n=48):
    return [(x + math.cos(2 * math.pi * i / n) * rx, y + math.sin(2 * math.pi * i / n) * ry) for i in range(n)]


def rrect(x, y, w, h):
    r = min(w, h) * .24
    out = []
    cs = [(w / 2 - r, h / 2 - r), (-w / 2 + r, h / 2 - r), (-w / 2 + r, -h / 2 + r), (w / 2 - r, -h / 2 + r)]
    for ci in range(4):
        for k in range(8):
            a = math.radians(ci * 90 + k * 90 / 7)
            out.append((x + cs[ci][0] + math.cos(a) * r, y + cs[ci][1] + math.sin(a) * r))
    return out


def smooth(pts, it=3):
    for _ in range(it):
        n = []
        for i in range(len(pts)):
            a, b = pts[i], pts[(i + 1) % len(pts)]
            n.append((a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25))
            n.append((a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75))
        pts = n
    return pts


def star(x, y, r):
    return [(x + math.cos(-math.pi / 2 + 2 * math.pi * i / 10) * (r if i % 2 == 0 else r * .45), y + math.sin(-math.pi / 2 + 2 * math.pi * i / 10) * (r if i % 2 == 0 else r * .45)) for i in range(10)]


def arcpts(x, y, rx, ry, a0, a1):
    n = max(8, int(abs(a1 - a0) / 8))
    return [(x + math.cos(math.radians(a0 + (a1 - a0) * i / n)) * rx, y + math.sin(math.radians(a0 + (a1 - a0) * i / n)) * ry) for i in range(n + 1)]


def pv(flat):
    return [(flat[i], flat[i + 1]) for i in range(0, len(flat) - 1, 2)]


class Cv:
    def __init__(self):
        self.im = Image.new('RGBA', (CELL * S, CELL * S), (0, 0, 0, 0))
        self.d = None

    def T(self, p):
        return ((p[0] + 50) * UNIT * S + CELL * S * (1 - 100 * UNIT / CELL) / 2 * 1.0, (p[1] + 50) * UNIT * S + CELL * S * (1 - 100 * UNIT / CELL) / 2 * 1.0)

    def layer(self):
        return Image.new('RGBA', self.im.size, (0, 0, 0, 0))

    def poly(self, pts, col, outline):
        L = self.layer()
        d = ImageDraw.Draw(L)
        P = [self.T(p) for p in pts]
        if col:
            d.polygon(P, fill=col + (255,))
        if outline:
            self.stroke(d, P + [P[0]], OUT_COL, OUTLINE_W * UNIT * S)
        self.im.alpha_composite(L)

    def stroke(self, d, P, col, w):
        d.line(P, fill=col + (255,), width=max(1, int(round(w))), joint='curve')
        r = w / 2
        for p in (P[0], P[-1]) if len(P) < 60 else P[::1]:
            d.ellipse((p[0] - r, p[1] - r, p[0] + r, p[1] + r), fill=col + (255,))

    def line(self, pts, col, w):
        L = self.layer()
        P = [self.T(p) for p in pts]
        self.stroke(ImageDraw.Draw(L), P, col, w * UNIT * S)
        self.im.alpha_composite(L)

    def mask_shape(self, pts):
        m = Image.new('L', self.im.size, 0)
        ImageDraw.Draw(m).polygon([self.T(p) for p in pts], fill=255)
        return m

    def fill_mask(self, m, col, outline=False):
        L = Image.new('RGBA', self.im.size, col + (0,))
        L.putalpha(m)
        self.im.alpha_composite(L)
        if outline:
            rr = int(OUTLINE_W * UNIT * S / 2) | 1
            d = m.filter(ImageFilter.MaxFilter(rr * 2 + 1))
            e = m.filter(ImageFilter.MinFilter(rr * 2 + 1))
            ring = ImageChops.subtract(d, e)
            R = Image.new('RGBA', self.im.size, OUT_COL + (0,))
            R.putalpha(ring)
            self.im.alpha_composite(R)


OUT_COL = rgb(K)


def draw_face(parts):
    c = Cv()
    for p in parts:
        k = p[0]
        if k in 'co':
            c.poly(ellipse(p[1], p[2], p[3], p[3]), rgb(p[4]), k == 'c')
        elif k in 'en':
            c.poly(ellipse(p[1], p[2], p[3], p[4]), rgb(p[5]), k == 'e')
        elif k in 'pq':
            c.poly(pv(p[1]), rgb(p[2]), k == 'p')
        elif k == 'm':
            c.poly(smooth(pv(p[1])), rgb(p[2]), True)
        elif k == 'r':
            c.poly(rrect(p[1], p[2], p[3], p[4]), rgb(p[5]), True)
        elif k == 's':
            c.poly(star(p[1], p[2], p[3]), rgb(p[4]), True)
        elif k == 'l':
            c.line([(p[1], p[2]), (p[3], p[4])], rgb(p[6]), p[5])
        elif k == 'a':
            c.line(arcpts(p[1], p[2], p[3], p[3], p[4], p[5]), rgb(p[7]), p[6])
        elif k == 'k':
            c.line(arcpts(p[1], p[2], p[3], p[4], p[5], p[6]), rgb(p[8]), p[7])
        elif k == 'z':
            o = c.mask_shape(ellipse(p[1], p[2], p[3], p[3], 96))
            i_ = c.mask_shape(ellipse(p[1] + p[3] * .5, p[2] - p[3] * .12, p[3] * .82, p[3] * .82, 96))
            c.fill_mask(ImageChops.subtract(o, i_), rgb(p[4]), True)
        elif k == 't':
            circ = c.mask_shape(ellipse(p[1], p[2], p[3], p[3], 96))
            band = c.mask_shape(pv([-60, p[4], 60, p[4], 60, p[5], -60, p[5]]))
            c.fill_mask(ImageChops.multiply(circ, band), rgb(p[6]), False)
        elif k == 'w':
            off = p[7] if len(p) > 7 else 0.0
            pts = []
            for i in range(41):
                t = i / 40
                a = off + t * p[3] * 2 * math.pi
                pts.append((p[1] + math.cos(a) * p[4] * t, p[2] + math.sin(a) * p[4] * t))
            c.line(pts, rgb(p[6]), p[5])
    return c.im.resize((CELL, CELL), Image.LANCZOS)


def finish(im):
    """soft contact shadow + a faint top gloss, baked."""
    a = im.getchannel('A')
    sh = Image.new('RGBA', im.size, (40, 20, 50, 0))
    sh.putalpha(a.filter(ImageFilter.GaussianBlur(3)).point(lambda v: int(v * 0.30)))
    out = Image.new('RGBA', im.size, (0, 0, 0, 0))
    out.alpha_composite(sh, (0, 3))
    out.alpha_composite(im)
    return out


def main():
    data = load()
    for coll, cd in data.items():
        faces = cd['faces']
        cols, rows = 6, (len(faces) + 5) // 6
        atlas = Image.new('RGBA', (cols * CELL, rows * CELL), (0, 0, 0, 0))
        for i, f in enumerate(faces):
            atlas.alpha_composite(finish(draw_face(f['parts'])), ((i % cols) * CELL, (i // cols) * CELL))
        p = os.path.join(OUT, f'faces_{coll}.png')
        atlas.save(p, optimize=True)
        print(coll, len(faces), atlas.size, os.path.getsize(p) // 1024, 'KB')
    json.dump({c: [f['name'] for f in d['faces']] for c, d in data.items()}, open('/private/tmp/claude-501/s/955192614905/scratchpad/c2/face_names.json', 'w'))


if __name__ == '__main__':
    main()
