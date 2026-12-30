#!/usr/bin/env python3
"""Renders three art-direction preview sheets (A Classic Premium Arcade, B Modern Competitive Gaming, C Stylized Realistic Arcade).
Run: ~/.venvs/multiarena/bin/python tools/brand/make_direction_previews.py"""
import os, subprocess, sys
sys.path.insert(0, os.path.dirname(__file__))
import make_logos as L
R = L.ROOT; OUT = f"{R}/docs/design-review/phase-11.2/art-direction"; os.makedirs(OUT, exist_ok=True)
TH = f"{R}/multiarena-godot/assets/thumbs"
SYM = L.symbol_b
def rect(x, y, w, h, r, fill, stroke=None, sw=2, op=1, extra=""):
    st = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ""
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" opacity="{op}"{st} {extra}/>'
def T(txt, x, y, size, fill, font="BarlowCondensed-ExtraBold.ttf", sp=0, anchor="l", op=1):
    if anchor != "l":
        wd = L.text_width(txt, font, size, sp); x = x - (wd/2 if anchor == "c" else wd)
    return L.text_path(txt, font, size, x, y, fill, sp, op)[0]
BODY = "Manrope-Variable.ttf"
DEFS = '''<defs>
<filter id="sh" x="-20%" y="-20%" width="140%" height="160%"><feGaussianBlur stdDeviation="6"/></filter>
<filter id="wood"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.18" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 0.45  0 0 0 0 0.27  0 0 0 0 0.12  0 0 0 0.9 -0.1"/></filter>
</defs>'''
D = {
 "A-classic-premium-arcade": dict(name="A  Classic Premium Arcade", bg=("#1B2840", "#101827"), accent=L.GOLD, btn_r=26, btn_edge=9, card_r=26, plate="rgba(16,24,39,.85)", angular=False, wood=True, sb="pill", note="midnight hall, brass-gold accents, bevelled buttons, wood and felt materials"),
 "B-modern-competitive": dict(name="B  Modern Competitive Gaming", bg=("#0B1020", "#070A14"), accent="#4DE1FF", btn_r=6, btn_edge=0, card_r=6, plate="rgba(7,10,20,.9)", angular=True, wood=False, sb="angled", note="flat near-black, cyan/magenta energy accents, angled cuts, no skeuomorphism"),
 "C-stylized-realistic": dict(name="C  Stylized Realistic Arcade", bg=("#3A2A1E", "#17110C"), accent="#F3C66C", btn_r=22, btn_edge=7, card_r=18, plate="rgba(23,17,12,.88)", angular=False, wood=True, sb="plaque", note="warm room light, real materials (wood, felt, brass), soft contact shadows, photographic depth"),
}
def phone(x, y, d, kind):
    w, h = 330, 700; g = []
    g.append(rect(x-6, y-6, w+12, h+12, 44, "#000", op=.55, extra='filter="url(#sh)"'))
    g.append(f'<clipPath id="c{kind}{x}"><rect x="{x}" y="{y}" width="{w}" height="{h}" rx="38"/></clipPath><g clip-path="url(#c{kind}{x})">')
    g.append(f'<defs><linearGradient id="bg{kind}{x}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{d["bg"][0]}"/><stop offset="1" stop-color="{d["bg"][1]}"/></linearGradient></defs>')
    g.append(rect(x, y, w, h, 0, f"url(#bg{kind}{x})"))
    a = d["accent"]; ink = "#101827" if not d["angular"] else "#06101A"
    def btn(bx, by, bw, bh, label, face, tcol=ink):
        s = ""
        if d["btn_edge"]: s += rect(bx, by+d["btn_edge"], bw, bh, d["btn_r"], face, op=.55) + rect(bx, by+d["btn_edge"], bw, bh, d["btn_r"], "#000", op=.35)
        if d["angular"]:
            s += f'<polygon points="{bx+14},{by} {bx+bw},{by} {bx+bw-14},{by+bh} {bx},{by+bh}" fill="{face}"/>'
        else:
            s += rect(bx, by, bw, bh, d["btn_r"], face)
        fs = bh*0.5
        while L.text_width(label, "BarlowCondensed-ExtraBold.ttf", fs) > bw-28 and fs > 12: fs -= 1
        return s + T(label, bx+bw/2, by+bh*0.5+fs*0.35, fs, tcol, anchor="c")
    if kind == "home":
        g.append(L.place(SYM, x+16, y+34, 46)); g.append(L.wordmark(x+68, y+72, 44, True))
        g.append(rect(x+16, y+104, w-32, 270, d["card_r"], "#000", op=.35))
        g.append(f'<clipPath id="hc{x}"><rect x="{x+18}" y="{y+106}" width="{w-36}" height="266" rx="{d["card_r"]}"/></clipPath><image href="{TH}/{"pool" if d["wood"] and "A" in d["name"] else ("pingPong" if d["angular"] else "pool")}.png" x="{x+18}" y="{y+106}" width="{w-36}" height="266" preserveAspectRatio="xMidYMid slice" clip-path="url(#hc{x})"/>')
        g.append(rect(x+26, y+318, w-52, 44, d["card_r"]*0.6, d["plate"].replace("rgba(", "rgb(").split(",.")[0].replace("rgb(", "#").replace(",", "") if False else "#0A0F18", op=.8))
        g.append(T("POOL BILLIARDS", x+w/2, y+349, 30, "#F8F3E7", anchor="c"))
        g.append(btn(x+16, y+404, 142, 74, "ONE PLAYER", a)); g.append(btn(x+172, y+404, 142, 74, "TWO PLAYERS", L.BLUE, "#FFFFFF" if d["angular"] else ink))
        g.append(btn(x+16, y+512, 142, 58, "QUICK PLAY", "#36B98A")); g.append(btn(x+172, y+512, 142, 58, "ALL GAMES", "#263951", "#F8F3E7"))
        for i, c in enumerate(["#F8F3E7"]*4): g.append(rect(x+22+i*76, y+612, 64, 46, d["card_r"]*0.5, "#263951"))
    elif kind == "setup":
        g.append(f'<clipPath id="sc{x}"><rect x="{x+16}" y="{y+40}" width="{w-32}" height="190" rx="{d["card_r"]}"/></clipPath><image href="{TH}/{"airHockey" if d["angular"] else "chess"}.png" x="{x+16}" y="{y+40}" width="{w-32}" height="190" preserveAspectRatio="xMidYMid slice" clip-path="url(#sc{x})"/>')
        g.append(T("AIR HOCKEY" if d["angular"] else "CHESS", x+30, y+212, 44, "#F8F3E7"))
        g.append(rect(x+16, y+250, w-32, 56, 28 if not d["angular"] else 4, "#0A0F18", op=.7)); g.append(rect(x+20, y+254, (w-40)/2, 48, 24 if not d["angular"] else 3, a))
        g.append(T("ONE PLAYER", x+20+(w-40)/4, y+289, 26, ink, anchor="c")); g.append(T("TWO PLAYERS", x+20+(w-40)*3/4, y+289, 26, "#9FAEC4", anchor="c"))
        for i, (k, v) in enumerate([("Table", "Classic"), ("Rounds", "3"), ("Aim guide", "Short"), ("Timer", "Off")]):
            yy = y+326+i*54
            g.append(rect(x+16, yy, w-32, 44, 14 if not d["angular"] else 3, "#263951", op=.85)); g.append(L.text_path(k, BODY, 17, x+30, yy+28, "#9FAEC4")[0]); g.append(L.text_path(v+"  ›", BODY, 17, x+w-30-L.text_width(v+"  ›", BODY, 17), yy+28, a)[0])
        g.append(btn(x+16, y+590, w-32, 82, "START", a))
    else:
        if d["wood"] and "C" in d["name"][:2]:
            g.append(f'<image href="{TH}/pingPong.png" x="{x}" y="{y}" width="{w}" height="{h}" preserveAspectRatio="xMidYMid slice"/>')
            g.append(rect(x, y, w, h, 0, "#000", op=.25))
        elif d["angular"]:
            g.append(rect(x, y, w, h, 0, "#0C1B2E")); g.append(f'<polygon points="{x+40},{y+120} {x+w-40},{y+120} {x+w-10},{y+560} {x+10},{y+560}" fill="#12304F"/>'); g.append(f'<line x1="{x+w/2}" y1="{y+120}" x2="{x+w/2}" y2="{y+560}" stroke="{a}" stroke-width="2" opacity=".7"/>')
        else:
            g.append(rect(x+28, y+110, w-56, 470, 22, "#5A3820")); g.append(rect(x+44, y+126, w-88, 438, 14, "#1B4F8F")); g.append(f'<line x1="{x+44}" y1="{y+345}" x2="{x+w-44}" y2="{y+345}" stroke="#F8F3E7" stroke-width="3"/>')
            g.append(rect(x+28, y+110, w-56, 470, 22, "url(#none)", op=0))
        # scoreboard
        sbx, sby = x+60, y+36
        if d["sb"] == "pill":
            g.append(rect(sbx, sby, w-120, 54, 27, "#0A0F18", op=.88)); g.append(rect(sbx+4, sby+4, 90, 46, 23, L.CORAL)); g.append(rect(sbx+w-120-94, sby+4, 90, 46, 23, L.BLUE))
        elif d["sb"] == "angled":
            g.append(f'<polygon points="{sbx},{sby} {sbx+(w-120)/2-4},{sby} {sbx+(w-120)/2-18},{sby+50} {sbx+8},{sby+50}" fill="#FF3D6E"/><polygon points="{sbx+(w-120)/2+4},{sby} {sbx+w-120},{sby} {sbx+w-128},{sby+50} {sbx+(w-120)/2+18},{sby+50}" fill="#4DE1FF"/>')
        else:
            g.append(rect(sbx-6, sby, w-108, 56, 12, "#6B4423")); g.append(rect(sbx-2, sby+4, w-116, 48, 9, "#2A1A0F")); g.append(rect(sbx+2, sby+8, 90, 40, 7, L.CORAL)); g.append(rect(sbx+w-120-88, sby+8, 90, 40, 7, L.BLUE))
        g.append(T("5", sbx+(w-120)/2-52, sby+40, 36, "#F8F3E7", anchor="c")); g.append(T("3", sbx+(w-120)/2+52, sby+40, 36, "#F8F3E7", anchor="c"))
        # controls
        cx, cy = x+84, y+h-100
        g.append(f'<circle cx="{cx}" cy="{cy+6}" r="58" fill="#000" opacity=".4"/><circle cx="{cx}" cy="{cy}" r="58" fill="#1B2840" stroke="{a}" stroke-width="{2 if d["angular"] else 3}" opacity=".95"/><circle cx="{cx}" cy="{cy}" r="26" fill="{a}"/>')
        bx2, by2 = x+w-84, y+h-100
        g.append(f'<circle cx="{bx2}" cy="{by2+8}" r="50" fill="#000" opacity=".4"/><circle cx="{bx2}" cy="{by2}" r="50" fill="{L.CORAL}"/><circle cx="{bx2}" cy="{by2-6}" r="38" fill="#fff" opacity=".12"/>')
    g.append("</g>")
    return "".join(g)
def sheet(key, d):
    W, H = 1500, 1020; a = d["accent"]; g = [DEFS, rect(0, 0, W, H, 0, "#15171C")]
    g.append(T(d["name"], 40, 76, 58, a)); g.append(L.text_path(d["note"], BODY, 21, 42, 112, "#C9D2E2")[0])
    for i, k in enumerate(["home", "setup", "game"]): g.append(phone(40+i*370, 150, d, k))
    # palette + type + buttons
    px = 1170
    g.append(T("PALETTE", px, 170, 30, "#F8F3E7"))
    pal = [d["bg"][1], d["bg"][0], "#F8F3E7", a, L.CORAL, L.BLUE, "#36B98A"]
    for i, c in enumerate(pal): g.append(rect(px+(i%4)*76, 186+(i//4)*76, 66, 66, 12, c, "#FFFFFF", 1))
    g.append(T("TYPOGRAPHY", px, 400, 30, "#F8F3E7")); g.append(T("MULTIARENA", px, 470, 64, a)); g.append(L.text_path("Body text: Manrope", BODY, 19, px, 506, "#C9D2E2")[0])
    g.append(L.text_path("0123456789   12 : 08", "Manrope-Variable.ttf", 30, px, 552, "#F8F3E7")[0])
    g.append(T("BUTTON STATES", px, 620, 30, "#F8F3E7"))
    for i, (lab, op) in enumerate([("NORMAL", 1), ("PRESSED", .8), ("DISABLED", .35)]):
        yy = 640 + i*84
        if d["angular"]: g.append(f'<polygon points="{px+12},{yy} {px+300},{yy} {px+288},{yy+64} {px},{yy+64}" fill="{a}" opacity="{op}"/>')
        else:
            if d["btn_edge"] and lab != "PRESSED": g.append(rect(px, yy+d["btn_edge"], 300, 64, d["btn_r"], "#000", op=.35))
            g.append(rect(px, yy + (6 if lab == "PRESSED" else 0), 300, 64, d["btn_r"], a, op=op))
        g.append(T(lab, px+150, yy+44, 34, "#101827", anchor="c"))
    svg = L.svg(W, H, "".join(g)).replace("<svg ", '<svg xmlns:xlink="http://www.w3.org/1999/xlink" ', 1)
    import re, base64
    svg = re.sub(r' href="(/[^"]+\.png)"', lambda m: ' xlink:href="data:image/png;base64,' + base64.b64encode(open(m.group(1), "rb").read()).decode() + '"', svg)
    open(f"{OUT}/{key}.svg", "w").write(svg)
    subprocess.run(["rsvg-convert", "-o", f"{OUT}/{key}.png", f"{OUT}/{key}.svg"], check=True)
for k, d in D.items(): sheet(k, d)
print("previews ok")
