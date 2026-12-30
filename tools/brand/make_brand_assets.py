#!/usr/bin/env python3
"""Final brand assets from logo concept B. Run: ~/.venvs/multiarena/bin/python tools/brand/make_brand_assets.py
Outputs: multiarena-godot/assets/brand/* (runtime), icons in multiarena-godot/assets/icons/, iOS set in assets/brand/ios/,
SVG sources in art-src/brand/. Replace the logo by swapping assets/brand/logo_symbol.png (all UI reads it via Brand autoload helpers)."""
import os, subprocess, sys
sys.path.insert(0, os.path.dirname(__file__))
import make_logos as L
R = L.ROOT
B = f"{R}/multiarena-godot/assets/brand"; I = f"{R}/multiarena-godot/assets/icons"; S = f"{R}/art-src/brand"
for d in (B, I, S, f"{B}/ios"): os.makedirs(d, exist_ok=True)
sym = L.symbol_b
def w(path, svg): open(path, "w").write(svg)
def png(src, dst, size=None, width=None):
    cmd = ["rsvg-convert"] + (["-w", str(size or width)] if (size or width) else []) + ["-o", dst, src]
    subprocess.run(cmd, check=True)
# symbols (tight crop of the shield: viewBox 40..472 x 20..500)
vb = '0 0 512 512'
w(f"{S}/symbol.svg", L.svg(512, 512, sym()))
w(f"{S}/symbol-mono-dark.svg", L.svg(512, 512, sym(mono=("#101827", "#FFFFFF"))))
w(f"{S}/symbol-mono-light.svg", L.svg(512, 512, sym(mono=("#F8F3E7", "#101827"))))
# wordmarks
wm_d = L.wordmark(0, 150, 150, True); wm_l = L.wordmark(0, 150, 150, False)
ww = L.text_width("MULTI", "BarlowCondensed-ExtraBold.ttf", 150, 150*0.03) + L.text_width("ARENA", "BarlowCondensed-ExtraBold.ttf", 150, 150*0.03)
w(f"{S}/wordmark-dark-bg.svg", L.svg(int(ww)+4, 170, wm_d)); w(f"{S}/wordmark-light-bg.svg", L.svg(int(ww)+4, 170, wm_l))
horiz = L.place(sym, 0, 0, 220) + L.wordmark(250, 160, 150, True)
w(f"{S}/logo-horizontal-dark.svg", L.svg(int(250+ww)+10, 230, horiz))
horiz_l = L.place(sym, 0, 0, 220) + L.wordmark(250, 160, 150, False)
w(f"{S}/logo-horizontal-light.svg", L.svg(int(250+ww)+10, 230, horiz_l))
stack = L.place(sym, 0, 0, 360) + L.wordmark(-10, 470, 150, True, True)
for n, p in [("symbol", "symbol.svg"), ("symbol_mono_dark", "symbol-mono-dark.svg"), ("symbol_mono_light", "symbol-mono-light.svg"), ("wordmark", "wordmark-dark-bg.svg"), ("wordmark_light", "wordmark-light-bg.svg"), ("logo_horizontal", "logo-horizontal-dark.svg"), ("logo_horizontal_light", "logo-horizontal-light.svg")]:
    png(f"{S}/{p}", f"{B}/{n.replace('symbol','logo_symbol',1) if n=='symbol' else n}.png", width=512 if "symbol" in n else 900)
# icon bg
bg = f'<defs><radialGradient id="g" cx=".5" cy=".38" r=".8"><stop offset="0" stop-color="#2E4565"/><stop offset="1" stop-color="#101827"/></radialGradient></defs><rect width="432" height="432" fill="url(#g)"/>'
w(f"{S}/adaptive-bg.svg", L.svg(432, 432, bg)); png(f"{S}/adaptive-bg.svg", f"{I}/adaptive_bg.png")
s_fg = 292
w(f"{S}/adaptive-fg.svg", L.svg(432, 432, L.place(sym, (432-s_fg)/2, (432-s_fg)/2, s_fg))); png(f"{S}/adaptive-fg.svg", f"{I}/adaptive_fg.png")
# full-bleed master 1024 (no alpha, no rounding: stores round it)
bg1024 = bg.replace('width="432" height="432"', 'width="1024" height="1024"')
full = bg1024 + L.place(sym, (1024-700)/2, (1024-700)/2 - 6, 700)
w(f"{S}/app-icon-master.svg", L.svg(1024, 1024, full)); png(f"{S}/app-icon-master.svg", f"{I}/app_icon.png")
subprocess.run(["magick", f"{I}/app_icon.png", "-background", "#101827", "-alpha", "remove", "-alpha", "off", f"{B}/ios/AppIcon-1024.png"], check=True)
subprocess.run(["magick", f"{I}/app_icon.png", "-resize", "192x192", f"{I}/launcher_192.png"], check=True)
for sz in (20, 29, 40, 58, 60, 76, 80, 87, 120, 152, 167, 180):
    subprocess.run(["magick", f"{B}/ios/AppIcon-1024.png", "-resize", f"{sz}x{sz}", f"{B}/ios/AppIcon-{sz}.png"], check=True)
# size readability strip
strip = ""; x = 20
for sz in (192, 96, 48, 32, 24):
    strip += f'<g transform="translate({x},20)">' + L.place(sym, 0, 0, sz) + '</g>'; x += sz + 30
w(f"{S}/size-test.svg", L.svg(x, 232, strip, bg="#263951")); png(f"{S}/size-test.svg", f"{R}/docs/design-review/phase-11.2/brand-assets/size-test.png")
os.system(f"cp {S}/*.svg {R}/docs/design-review/phase-11.2/brand-assets/ 2>/dev/null")
print("brand ok")
