# chess2 sprites (original, Blender-rendered)

Licence: original, Blender-rendered (pieces: lathe/extruded geometry rendered with Cycles; boards, frames, fx and panels: procedural Python/Pillow). No third-party assets.
Sources: `art-src/blender/chess2_pieces.py` (Blender -b), `art-src/blender/chess2_post.py` (Pillow/NumPy).

## Pieces
`pieces_<style>.png`, style ids = ChessData.STYLES: staunton, wooden, metallic, marble, medieval, crystal. 768x320 RGBA, one atlas per style.
- Cell 128x160. Column order: king, queen, rook, bishop, knight, pawn (x = col*128). Row 0 = white, row 1 = black (y = row*160).
- Anchor: base centre of the piece = pixel (64, 140) inside the cell (centre of the base ellipse, where it touches the board). Draw the cell with its anchor at the square's base point.
- Camera: orthographic, 22 deg elevation (slight 3/4 top-down), one camera for all pieces. Piece base ~78 px wide, king ~125 px tall (top of the cross at y~22).
- Knights face left (-x) for both colours. No baked shadow: use `piece_shadow.png` (128x64, black alpha, centre = anchor; draw it with its centre at the base anchor, modulate alpha as needed).
- `icons/<style>/<w|b>_<type>.png`: 64x64 captured-tray icons (tight crop, centred, bottom-aligned with 3 px margin), 72 files.
- Texture memory per style: atlas 768x320x4 = 0.98 MB uncompressed.

## Boards (ids = ChessData.THEMES: walnut, marble, championship, glass, kingdom, neon)
- `board_<theme>.png`: 768x768 RGB, squares only (no frame, no coordinates), 96 px per square, a1 dark square bottom-left (rank 8 at top, a8 = light), per-square texture variation. Stretch to the board rect (Godot `_box()`, up to 980 px). 1.77 MB uncompressed each.
- `tiles/<theme>_light.png`, `tiles/<theme>_dark.png`: 128x128 single squares (for separately drawn squares).
- `frame_<theme>.png`: 256x256 RGBA nine-patch frame, slice margin 72 px, transparent centre, rounded outer corners (radius 28). Stretch around the board (the game's frame is board rect grown by 24 px; use the NinePatch margin region at ~24-30 px displayed size, or scale it).
- Neon is dark with a glowing cyan inner edge; glass tiles have a diagonal sheen.
- Light/dark colours match ChessData; the coordinate letters are still drawn by the game.

## Highlights (white/alpha, tint with modulate)
- `fx_select.png` 128x128: selected-square glow (edge glow plus faint fill).
- `fx_lastmove.png` 128x128: last-move square tint.
- `fx_dot.png` 64x64: legal-move dot (draw white; tint with accent).
- `fx_capture.png` 128x128: capture ring.
- `fx_check.png` 192x192: check glow (tint red, centre = king square centre; draw at 1.0-1.3x square size).
- `fx_hint_ring.png` 128x128: thin hint ring.

## Panels
- `promo_panel.png` 256x256 nine-patch (margin 56), dark plate with gold edge.
- `clock_plate.png`, `clock_plate_active.png` 256x96 nine-patch (margin 36); active plate is a warm gold tint.

Total for one style + one board + all fx ~3 MB uncompressed (pieces 0.98 + board 1.77 + tiles/frame/fx ~0.5).
