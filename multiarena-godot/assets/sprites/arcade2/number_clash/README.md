# number_clash (original, Blender-rendered tiles/plates; Pillow digits/buttons/fx)
Scale: tiles are 1.5 px per game unit (1 px = 0.667 unit).

| file | size | use |
|---|---|---|
| `tile_{ocean,grape,ember}_{normal,selected,matched,locked}.png` (12) | 333x303 | one tile = `_tile_rect(i)` 222x202 units (selected tiles are drawn `grow(5)`: scale 1.045). normal = theme `tile` colour with soft bevel; selected = gold rim; matched = green rim (claimed set); locked = desaturated grey (wrong-claim lock). Centre = tile centre. |
| `digits_{ocean,grape,ember}.png` | 960x960 atlas, 5x5 cells of 192x192 | value v (1..25) at cell `((v-1)%5, (v-1)//5)`. Embossed ink in the theme `ink` colour, **baseline at y=147 of the cell, horizontally centred**, same font (Barlow Condensed ExtraBold) and size as the code's 100 pt digits (150 px at 1.5 px/unit). Draw the cell centred on the tile centre. Supports `max_n` 9/15/25. (You may keep drawing text in code instead.) |
| `band_1..8.png` | 64x64 | glossy colour orbs = `BAND` dots (index `(v-1)%8 + 1`), draw 20 units at tile top-left (+36,+36). |
| `badge_p1.png`, `badge_p2.png` | 96x96 | red/blue player orbs for the header / board owner marker. |
| `plate_{ocean,grape,ember}.png` | 192x192 | **9-slice** (margin 48, source 2x: scale 0.5) board plate for `Rect2(-14,-14,BW+28,BH+28)`; rim = theme `edge`, recessed floor. |
| `panel_target.png`, `panel_sum.png` | 256x124 | dark glass panels for the target (540x124 at (0,6)) and sum (400x124 at (560,6)) readouts; 9-slice horizontally (margin 60, none vertically). Gold / white outline. |
| `claim_ready.png`, `claim_idle.png`, `claim_locked.png` | 256x120 | CLAIM button states (green / blue-grey / red), 9-slice margin 60 horizontally, draw to `CLAIM_RECT` 960x120. |
| `claim_burst_strip.png` | 8 frames of 256x256 | one-shot over claimed tiles (0.5 s); `wrong_flash.png` 192x192 red cross flash for a wrong claim (0.4 s fade). |

States are baked into the tile art; apply `modulate` for press feedback only. Memory: 19.4 MB uncompressed for everything; one theme (4 tiles 1.6 MB + digits 3.7 MB + plate) is ~5.7 MB.
