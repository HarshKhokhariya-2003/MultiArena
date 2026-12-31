# Five in a Row (original, Blender-rendered stones; Pillow-procedural boards)

Geometry in `games/five_in_a_row/g5_game.gd`: box = `Rect2((vp.x - s) / 2, 540, s, s)`, `s = min(vp.x - 120, 960)` = 960 at 1080 wide; `cs = s / bw`; intersections at `(i + 0.5) * cs`; sizes 9 / 15 / 19 (ids compact / standard / extended); stone radius `cs * 0.46`. The board lives in a clipped view that zooms and pans, so the surface texture is a plain square without frame.

## Boards (themes = G5Data.THEMES: traditionalBamboo, premiumWalnut, marbleMaster, zenGarden, neonStrategy)
- `surface_<theme>.png` 960x960 RGB, no lines: bamboo strips, walnut, white marble, raked sand, dark neon. Stretch to the board view rect (`Rect2(0, 0, 960, 960)` inside `_bv`, i.e. the same transform as the old `draw_rect`).
- `grid_<theme>_<compact|standard|extended>.png` 960x960 RGBA overlay drawn over the surface with the same transform: engraved grid lines (dark groove + light lip) and the star points (3,3 style positions as in `_paint_view`: 9 -> 2/4/6, 15 -> 3/7/11, 19 -> 3/9/15). Self-contained (works on any base), a few tens of KB, theme groove colour = G5Data grid colour; neonStrategy = glowing violet. Lines are baked at 960 px, so at the maximum 3.6x zoom they are softened; if crisp lines at zoom matter more, keep drawing the vector grid on top of `surface_<theme>.png` and skip the overlay.
- `frame_<theme>.png` 256x256 nine-patch (margin 40) transparent centre, ring 24 px wide: wood / bamboo / stone / neon frame to draw around the (unzoomed, unclipped) board rect `box.grow(24)`.
- Memory: surface 2.8 MB + overlay 3.7 MB; merge once at load if you need one texture.

## Stones (`pieces/`, 256x256, anchor (128,128), draw size `2.4 * r` with r = `cs * 0.46`; tilt 10 degrees)
- `traditional_<theme>_<p1|p2>.png` glossy slate / shell stones in the theme p1 / p2 colour; `marble_<theme>_<p1|p2>` veined; `crystal_<theme>_<p1|p2>` faceted glass; `neon_<theme>_<p1|p2>` glowing orb (colours = theme p1 / p2, so on light themes the orb is near-white, as the old code).
- `metallic_<p1|p2>` (steel #8A929C / #E4E8EE with concentric turning marks) and `wooden_<p1|p2>` (#5B3A1F / #E0BD84) have fixed colours like `_mark`. 44 stone files total.

## fx
- `fx/stone_shadow.png` 256x256 black alpha, offset like the old shadow (0.08 r, 0.14 r); same canvas / anchor as stones.
- `fx/lastmove.png` last-move ring (draw at the stone canvas, size `2.4 * r`; tint accent), `fx/hint_ring.png` pending / hint ring (outer), `fx/stone_win_glow.png` winning-stone glow, `fx/winline.png` nine-patch (margin 32) win line. All white alpha.
