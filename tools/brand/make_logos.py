#!/usr/bin/env python3
# Run with: ~/.venvs/multiarena/bin/python tools/brand/make_logos.py (needs fonttools, rsvg-convert)
"""Generates the three MultiArena logo concepts (SVG) and a comparison sheet.
Usage: python3 tools/brand/make_logos.py   (needs rsvg-convert; fonts in multiarena-godot/assets/fonts)
Outputs to docs/design-review/phase-11.2/logo-concepts/
"""
import os, subprocess, math, textwrap
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "docs/design-review/phase-11.2/logo-concepts")
FONTS = os.path.join(ROOT, "multiarena-godot/assets/fonts")
os.makedirs(OUT, exist_ok=True)
MID, SLATE, IVORY, GOLD, CORAL, BLUE = "#101827", "#263951", "#F8F3E7", "#F3C66C", "#F16A55", "#548EFF"

def octagon(cx, cy, r, rot=22.5):
    return " ".join(f"{cx+r*math.cos(math.radians(rot+45*i)):.1f},{cy+r*math.sin(math.radians(rot+45*i)):.1f}" for i in range(8))

def symbol_a(mono=None, ring=IVORY, core=MID):
    c, b, g = CORAL, BLUE, GOLD
    if mono: ring, c, b, g, core = mono[0], mono[0], mono[1], mono[0], mono[1]
    return f'''<defs><clipPath id="oa"><polygon points="{octagon(256,256,206)}"/></clipPath></defs>
<polygon points="{octagon(256,256,238)}" fill="{ring}"/>
<polygon points="{octagon(256,256,218)}" fill="{core}"/>
<g clip-path="url(#oa)">
<polygon points="0,0 262,0 300,120 228,214 300,304 236,392 262,512 0,512" fill="{c}"/>
<polygon points="512,0 262,0 300,120 228,214 300,304 236,392 262,512 512,512" fill="{b}"/>
<polyline points="262,0 300,120 228,214 300,304 236,392 262,512" fill="none" stroke="{g}" stroke-width="16" stroke-linejoin="round"/>
</g>'''

def symbol_b(mono=None, shield=MID, edge=GOLD):
    c, b, g, i, inner = CORAL, BLUE, GOLD, IVORY, SLATE
    if mono: c = b = g = i = edge = inner = mono[0]; shield = mono[1]
    return f'''<path d="M256 28 L452 92 V270 C452 392 360 458 256 492 C152 458 60 392 60 270 V92 Z" fill="{shield}" stroke="{edge}" stroke-width="14" stroke-linejoin="round"/>
<path d="M256 52 L430 108 V268 C430 378 348 436 256 466 C164 436 82 378 82 268 V108 Z" fill="none" stroke="{inner}" stroke-width="5"/>
<path d="M118 392 V214 L256 340" fill="none" stroke="{c}" stroke-width="54" stroke-linejoin="miter"/>
<path d="M394 392 V214 L256 340" fill="none" stroke="{b}" stroke-width="54" stroke-linejoin="miter"/>
<circle cx="256" cy="136" r="32" fill="{g}"/><circle cx="246" cy="126" r="9" fill="{i if not mono else shield}" opacity=".7"/>'''

def symbol_c(mono=None, tile=MID):
    c, b, g, i = CORAL, BLUE, GOLD, IVORY
    if mono: c = b = g = mono[0]; i = mono[1]; tile = mono[1]
    left = "M256 256 C206 178 76 178 76 256 C76 334 206 334 256 256"
    right = "M256 256 C306 178 436 178 436 256 C436 334 306 334 256 256"
    return f'''<path d="{left}" fill="none" stroke="{c}" stroke-width="48" stroke-linecap="round" stroke-linejoin="round"/>
<path d="{right}" fill="none" stroke="{b}" stroke-width="48" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M200 214 C226 226 244 240 256 256" fill="none" stroke="{c}" stroke-width="48" stroke-linecap="round"/>
<circle cx="256" cy="256" r="34" fill="{tile}"/><circle cx="256" cy="256" r="24" fill="{g}"/><circle cx="249" cy="248" r="7" fill="{i}" opacity=".75"/>'''

CONCEPTS = {
 "A-competitive-arena": (symbol_a, "octagon arena split by a gold lightning seam: two sides, one arena"),
 "B-arcade-championship": (symbol_b, "championship crest: two rival peaks form an M under a gold ball"),
 "C-endless-rivalries": (symbol_c, "interlocked coral/blue loops (infinity) with a gold ball at the crossing"),
}

_FC = {}
def text_path(txt, fontfile, size, x, y, fill, spacing=0.0, opacity=1.0):
    """Text as outlined SVG path (no font dependency at render time)."""
    f = _FC.setdefault(fontfile, TTFont(os.path.join(FONTS, fontfile)))
    gs, cmap, upm = f.getGlyphSet(), f.getBestCmap(), f["head"].unitsPerEm
    k = size / upm; cx = 0.0; d = []
    for ch in txt:
        gn = cmap.get(ord(ch))
        if gn is None: continue
        pen = SVGPathPen(gs)
        gs[gn].draw(TransformPen(pen, (k, 0, 0, -k, x + cx, y)))
        d.append(pen.getCommands())
        cx += gs[gn].width * k + spacing
    return f'<path d="{" ".join(d)}" fill="{fill}" opacity="{opacity}"/>', cx

def text_width(txt, fontfile, size, spacing=0.0):
    return text_path(txt, fontfile, size, 0, 0, "#000", spacing)[1]

def wordmark(x, y, size, dark=True, tagline=False):
    a = IVORY if dark else MID; g = GOLD if dark else "#C98F1E"
    sp = size * 0.03
    p1, w1 = text_path("MULTI", "BarlowCondensed-ExtraBold.ttf", size, x, y, a, sp)
    p2, w2 = text_path("ARENA", "BarlowCondensed-ExtraBold.ttf", size, x + w1, y, g, sp)
    out = p1 + p2
    if tagline:
        out += text_path("ONE SCREEN. ENDLESS RIVALRIES.", "Manrope-Variable.ttf", size * 0.16, x + 2, y + size * 0.3, a, size * 0.045, 0.7)[0]
    return out

def label(txt, x, y, size, fill, opacity=1.0):
    return text_path(txt, "Manrope-Variable.ttf", size, x, y, fill, 0, opacity)[0]

def svg(w, h, body, bg=None):
    bgr = f'<rect width="{w}" height="{h}" fill="{bg}"/>' if bg else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{bgr}{body}</svg>'

def place(sym_fn, x, y, s, **kw):
    return f'<g transform="translate({x},{y}) scale({s/512:.4f})">{sym_fn(**kw)}</g>'

def icon(sym_fn, x, y, s, kind):
    r = s*0.225
    if kind == "a":   # octagon already has ring; sits on slate tile
        tile = f'<rect x="{x}" y="{y}" width="{s}" height="{s}" rx="{r}" fill="{SLATE}"/>'
        return tile + place(sym_fn, x+s*0.14, y+s*0.14, s*0.72)
    tile = f'<rect x="{x}" y="{y}" width="{s}" height="{s}" rx="{r}" fill="{MID if kind=="c" else SLATE}"/>'
    return tile + place(sym_fn, x+s*0.14, y+s*0.14, s*0.72)

def build():
    for name, (fn, note) in CONCEPTS.items():
        k = name[0].lower()
        open(f"{OUT}/{name}-symbol.svg", "w").write(svg(512, 512, fn()))
        open(f"{OUT}/{name}-symbol-mono.svg", "w").write(svg(512, 512, fn(mono=("#101827","#FFFFFF")), bg="#FFFFFF"))
        full = place(fn, 20, 20, 200) + wordmark(240, 150, 120, True, True)
        open(f"{OUT}/{name}-horizontal-dark.svg", "w").write(svg(1000, 240, full, bg=MID))
        full_l = place(fn, 20, 20, 200, **({"tile": IVORY} if k == "c" else {})) + wordmark(240, 150, 120, False, True)
        open(f"{OUT}/{name}-horizontal-light.svg", "w").write(svg(1000, 240, full_l, bg=IVORY))
        open(f"{OUT}/{name}-icon.svg", "w").write(svg(1024, 1024, icon(fn, 0, 0, 1024, k)))
    # comparison sheet
    W, H = 1800, 1500
    body = label("MultiArena logo concepts (provisional)", 40, 60, 32, IVORY)
    labels = ["Full (dark)", "Full (light)", "Compact + monochrome", "App icon", "Small sizes 96/48/32/24"]
    for ci, (name, (fn, note)) in enumerate(CONCEPTS.items()):
        k = name[0].lower(); y0 = 100 + ci*470
        body += label(name.replace("-"," "), 40, y0+10, 26, GOLD)
        body += label(note, 40, y0+42, 18, IVORY, 0.7)
        # dark full
        body += f'<rect x="40" y="{y0+60}" width="520" height="150" rx="14" fill="{MID}"/>' + place(fn, 56, y0+72, 126) + wordmark(196, y0+170, 74, True)
        body += f'<rect x="40" y="{y0+226}" width="520" height="150" rx="14" fill="{IVORY}"/>' + place(fn, 56, y0+238, 126, **({"tile": IVORY} if k == "c" else {})) + wordmark(196, y0+336, 74, False)
        # compact + mono
        body += f'<rect x="590" y="{y0+60}" width="300" height="316" rx="14" fill="{MID}"/>' + place(fn, 640, y0+90, 200)
        body += f'<rect x="630" y="{y0+310}" width="40" height="40" fill="none"/>' + place(fn, 760, y0+310, 64, mono=(IVORY, MID))
        body += f'<rect x="910" y="{y0+60}" width="300" height="316" rx="14" fill="#FFFFFF"/>' + place(fn, 960, y0+90, 200, mono=("#101827","#FFFFFF"))
        # icon
        body += icon(fn, 1240, y0+60, 220, k) + icon(fn, 1490, y0+60, 110, k) + icon(fn, 1630, y0+60, 60, k)
        # small sizes
        sx = 1240
        for s in (96, 48, 32, 24):
            body += place(fn, sx, y0+310, s) if False else f'<rect x="{sx-6}" y="{y0+296}" width="{s+12}" height="{s+12}" rx="8" fill="{MID}"/>' + place(fn, sx, y0+302, s)
            sx += s + 36
    open(f"{OUT}/comparison-source.svg", "w").write(svg(W, H, body, bg=SLATE))

def render():
    env = dict(os.environ, FONTCONFIG_FILE=os.path.join(OUT, ".fonts.conf"))
    cache = "/private/tmp/claude-501/fc-cache"; os.makedirs(cache, exist_ok=True)
    open(env["FONTCONFIG_FILE"], "w").write(f'<?xml version="1.0"?><fontconfig><dir>{FONTS}</dir><cachedir>{cache}</cachedir></fontconfig>')
    subprocess.run(["rsvg-convert", "-o", f"{OUT}/comparison.png", f"{OUT}/comparison-source.svg"], check=True, env=env)
    for n in CONCEPTS:
        subprocess.run(["rsvg-convert", "-w", "1024", "-o", f"{OUT}/{n}-icon-1024.png", f"{OUT}/{n}-icon.svg"], check=True, env=env)
        subprocess.run(["rsvg-convert", "-w", "1000", "-o", f"{OUT}/{n}-horizontal-dark.png", f"{OUT}/{n}-horizontal-dark.svg"], check=True, env=env)
    os.remove(env["FONTCONFIG_FILE"])

if __name__ == "__main__":
    build(); render(); print("ok")
