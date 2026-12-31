# triple_match (original, Blender-rendered gems; Pillow plates/glows/fx)
Kinds are 0..6 in `TmConfig.KINDS` order: circle (red), triangle (yellow), square (blue), star (orange), diamond (green), heart (pink), hex (purple); `KIND_COUNT` 5/6/7 just uses the first N.

| file | size | use |
|---|---|---|
| `gem_{i}_{shape}.png` (7) | 192x192 | RGBA, facet-cut glossy gem with a thin dark contour. Centre = anchor. The shape's outer radius is 76.8 px (0.8 of the half canvas), so to match the existing code `_shape(r)` draw the sprite at **2.5 x r** game units square (r = `rr.size.x * 0.32`). |
| `gem_shadow.png` | 192x192 | soft contact shadow, draw under each gem with the same size, offset ~ (0, 0.06 r). |
| `plate_{mint,night,sunset}.png` | 192x192 | rounded tile body (`TmConfig.THEMES[x].tile`), draw at the cell rect (cs-14, corner ~26). Gloss strip on top. |
| `tray_{mint,night,sunset}.png` | 192x192 | **9-slice**, patch margin 48 px; the source is 2x: draw with scale 0.5 so the rim is ~24 units; centre is a darker recessed floor. Use for the board tray `Rect2(-14,-14,BW+28,h+28)` (rim colour from the theme `edge`). |
| `glow_selected.png`, `glow_matched.png` | 256x256 | halo ring (gold / green) around a plate; the plate occupies the centre 192 px, so draw at plate size x 1.333. Pulse alpha. |
| `combo_burst_strip.png` | 8 frames of 256x256 | 0.5 s one-shot at each matched cell (replaces `burst`) or at the mid point for combos; scale ~ cell size x 1.4. |

Readable at 48 px (all shapes keep the old silhouettes). Memory 4.7 MB uncompressed (all 3 themes) - load only the active theme (plate+tray) + gems (1.0 MB).
No separate "matched" gem frames: use the glow + a scale-up/fade tween.
