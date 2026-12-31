# Tic Tac Toe (original, Blender-rendered marks; Pillow-procedural boards)

Geometry in `games/tic_tac_toe/ttt_game.gd`: board box `Rect2((vp.x - s) / 2, 540, s, s)` with `s = min(vp.x - 120, 980)` = 960 px at 1080 wide; `cs = s / bw`; sizes 3 / 4 / 5 (ids classic / advanced / expert). The game's frame is `box.grow(14)`.

## Boards (themes = TttData.THEMES: arcadeFlat, modernMinimal, neonArcade, marbleElite, chalkboard)
- `base_<theme>.png` 1040x1040 RGBA: board surface + raised frame + soft drop shadow, no lines. Frame is 24 px wide (the game's box.grow(24)), rounded corners r=38, the playable square is the central 960x960 at offset (40, 40). Draw at `box.position - (40, 40)`, scale `box.size.x / 960`. arcadeFlat is flat (no frame): flat #DC8A6A square, transparent pad.
- `grid_<theme>_<3|4|5>.png` 1040x1040 RGBA overlay, same position/scale, drawn on top of the base: engraved grooves (modernMinimal), gold inlay (marbleElite), chalk lines (chalkboard), glowing neon lines (neonArcade), thick black printed lines with a hard shadow (arcadeFlat). Inner lines only at `cs * i`, from 16 px inside the box edge, exactly where the current `_paint_board` draws them. The overlay is a minimal-alpha difference layer (`blend(base, overlay) == lit board`), so it is only valid over its own `base_<theme>.png`.
- Runtime memory: base 4.3 MB + overlay 4.3 MB uncompressed. To stay under 6 MB, merge once at load (`Image.blend_rect`) into one 4.3 MB texture and free the overlay.

## Marks (`pieces/`, 256x256, anchor (128, 128) = cell centre, scale `2.4 * r` with r = `cs * 0.3` as in `_paint_marks`)
Mark 1 = X (star in starMoon), mark 2 = O (crescent moon in starMoon). X tips reach the corners (+-r, +-r) like the current `_shape`.
- `classic_<theme>_<x|o>.png`: glossy raised plastic in the theme's p1 / p2 colour (10 files; theme colours from TttData).
- `metallic_<x|o>` steel / copper, `neon_<x|o>` cyan / magenta glow tube, `wooden_<x|o>` two wood tones, `crystal_<x|o>` translucent cyan / pink glass, `starMoon_<x|o>` gold star / silver moon. Fixed colours, as in `_mark`.
- Camera tilt 10 degrees (slight 3/4 view so the raised edge reads).

## fx
- `fx/winline.png` 256x64, nine-patch (horizontal margin 32): capsule glow, white alpha. Stretch between the first and last winning cell centres, rotate, tint with accent.
- `fx/hint_cell.png` 256x256: rounded cell highlight for the hint (white alpha, tint accent; draw at cell size * 256/176).
- `fx/mark_shadow.png` 256x256 black alpha: soft contact shadow offset to the lower right; same canvas / anchor as the marks.
