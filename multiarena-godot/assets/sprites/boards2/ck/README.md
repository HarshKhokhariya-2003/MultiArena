# Checkers (original, Blender-rendered pieces; Pillow-procedural boards)

Geometry in `games/checkers/checkers_game.gd`: box = `Rect2((vp.x - s) / 2, 540, s, s)`, `s = min(vp.x - 110, 980)` = 970 at 1080 wide; `n` = 8 (american) or 10 (international); `cs = s / n`; piece radius `r = cs * 0.37`. The game draws a frame at `box.grow(22)` and the lit squares at (row + col) even, dark squares at (row + col) odd; row 0 is at the top, square (0,0) is light (the pattern is identical when the board is flipped).

## Boards (themes = CkData.THEMES: classicWood, walnut, marble, championship, metal, neon)
- `board_<theme>_<american|international>.png` 1028x1028 RGBA: 960x960 squares (120 px per square for 8x8, 96 px for 10x10) with a 22 px frame (12 px outer + 10 px lighter inner bevel), rounded corners, baked soft drop shadow, 34 px transparent pad. Draw at `box.position - (34, 34)` with scale `970 / 960` (that is `s / 960`). Per-square tone variation and hairline seams are baked in; wood squares alternate grain direction (light horizontal, dark vertical); neon has glowing inset borders on dark squares (like the old code). 12 files, ~4.2 MB each uncompressed.
- Highlights, last move, selected piece and legal moves stay game-drawn on top; use the fx sprites below.

## Pieces (`pieces/<style>_<p1|p2>_<man|king>.png`, 256x256, anchor (128, 158.7) = centre of the piece's footprint on the board, draw size `2.4 * r`)
Styles = CkData.STYLES: wooden, gloss, metal, marble, crystal, champion; p1 = first / red-or-light side (t1 colours), p2 = second (t2). Colours are exactly the data colours (e.g. gloss p1 #E23B34, p2 #23232B). Camera tilt 22 degrees. King = two stacked discs plus a gold crown; champion men carry a gold star. 24 files. The base ellipse sits at the anchor; the top face is shifted up by the piece height as in the game's own 2-layer drawing.
- `fx/piece_shadow.png` 256x256 black alpha, same canvas / anchor.

## fx (white alpha, tint with the theme accent)
- `fx/sq_select.png` 128x128 selected-square glow (draw at cs x cs), `fx/sq_last.png` 128x128 last-move tint, `fx/sq_target_dot.png` 128x128 legal-target dot with dark halo (dot r = 0.12 cs, halo 0.17 cs, tint the white dot only), `fx/ring_movable.png` 128x128 ring for the mandatory-capture pulse (ring radius 0.46 cs when drawn at cs x cs), `fx/winline.png` nine-patch (margin 32) path / hint line.
