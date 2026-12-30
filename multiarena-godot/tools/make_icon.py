#!/usr/bin/env python3
"""Renders the MultiArena launcher icons (no dependencies): full icon, adaptive foreground and adaptive background."""
import math, struct, zlib, sys

INK = (20, 25, 35)
GOLD = (245, 195, 77)
RED = (240, 82, 77)
BLUE = (57, 127, 232)

def dark(c, k):
    return tuple(int(v * (1.0 - k)) for v in c)

def png(path, w, h, rows, alpha):
    raw = b"".join(b"\x00" + bytes(r) for r in rows)
    def chunk(t, d):
        c = struct.pack(">I", len(d)) + t + d
        return c + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    with open(path, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6 if alpha else 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))

def star_pts(c, s):
    pts = []
    for i in range(8):
        rad = s if i % 2 == 0 else s * 0.34
        a = -math.pi / 2 + math.tau * i / 8
        pts.append((c[0] + math.cos(a) * rad, c[1] + math.sin(a) * rad))
    return pts

def inside(pts, x, y):
    n = len(pts); ins = False; j = n - 1
    for i in range(n):
        xi, yi = pts[i]; xj, yj = pts[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            ins = not ins
        j = i
    return ins

def logo_px(x, y, c, r, star, star_out):
    """colour (r,g,b,a) of the logo at x,y, or None"""
    dx, dy = x - c[0], y - c[1]
    d = math.hypot(dx, dy)
    w = 0.30 * r
    if abs(d - r) <= w * 0.5 + 0.05 * r:
        a = math.atan2(dy, dx)
        left = abs(math.remainder(a - math.pi, math.tau)) <= 0.34 * math.pi
        right = abs(a) <= 0.34 * math.pi
        if left or right:
            col = RED if left else BLUE
            return col if abs(d - r) <= w * 0.5 else INK
    sb = 0.62 * r
    if abs(dx) < sb * 1.2 and abs(dy) < sb * 1.2:
        if inside(star, x, y):
            return GOLD
        if inside(star_out, x, y):
            return INK
    return None

def render(path, size, mode, ss=2):
    c = (size / 2, size / 2)
    r = size * (0.265 if mode == "fg" else 0.30)
    star = star_pts(c, 0.62 * r)
    star_out = star_pts(c, 0.62 * r * 1.16 + 0.03 * r)
    rows = []
    n = ss * ss
    bgl, bgr = dark(RED, 0.55), dark(BLUE, 0.55)
    for py in range(size):
        row = bytearray()
        for px in range(size):
            acc = [0, 0, 0, 0]
            for sy in range(ss):
                for sx in range(ss):
                    x = px + (sx + 0.5) / ss; y = py + (sy + 0.5) / ss
                    col = None if mode == "bg" else logo_px(x, y, c, r, star, star_out)
                    if col is not None:
                        acc[0] += col[0]; acc[1] += col[1]; acc[2] += col[2]; acc[3] += 255
                    elif mode != "fg":
                        u = (x - c[0]) + (y - c[1]) * 0.28
                        band = 0.052 * size
                        if abs(abs(u) - band) < 0.008 * size:
                            b = GOLD
                        elif abs(u) < band:
                            b = INK
                        else:
                            b = bgl if u < 0 else bgr
                        acc[0] += b[0]; acc[1] += b[1]; acc[2] += b[2]; acc[3] += 255
            if mode == "fg":
                a = acc[3] // n
                if a:
                    k = acc[3] / 255.0
                    row += bytes((int(acc[0] / k), int(acc[1] / k), int(acc[2] / k), a))
                else:
                    row += bytes((0, 0, 0, 0))
            else:
                row += bytes((acc[0] // n, acc[1] // n, acc[2] // n)) if mode == "bg" else bytes((acc[0] // n, acc[1] // n, acc[2] // n, 255))
        rows.append(row)
    png(path, size, size, rows, mode == "fg" or mode == "full")

if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "assets/icons"
    render(out + "/adaptive_bg.png", 432, "bg")
    render(out + "/adaptive_fg.png", 432, "fg", 3)
    render(out + "/launcher_192.png", 192, "full", 3)
    render(out + "/app_icon.png", 1024, "full", 2)
