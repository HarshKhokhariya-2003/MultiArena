# line_them_up (original, Blender-rendered discs/frames; Pillow sockets/textures/glows)
Pieces: `LtuConfig.COLORS` = red/circle, blue/square, green/triangle, yellow/diamond (symbols are always shown, they serve colour-blind play).

| file | size | use |
|---|---|---|
| `disc_{red,blue,green,yellow}.png` | 192x192 | disc with embossed white symbol. Disc diameter is 168 px of 192 (0.875) -> draw at `2*r/0.875` units square where r = `cs*0.36` (board) or 44/52 (palette). Centre anchor. Colours match `COLORS[i].col`. |
| `disc_{col}_plain.png` | 192x192 | same without the symbol (use for the faded "next/preview" piece or ghost). |
| `disc_shadow.png` | 192x192 | soft shadow, same size, offset (+3,+5) units. |
| `cell_{wood,slate,candy}.png`, `cell_{look}_alt.png` | 160x160 | one board cell incl. socket hole (hole dia 0.8 of the cell). Draw at `cs x cs` (plate inset ~5%); `_alt` for the darker checker cells (`(x+y)%2==0`). |
| `frame_{wood,slate,candy}.png` | 256x256 | **9-slice** board frame (patch margin 76 px, hollow centre), source 1 px = 0.01 unit scale 2.56 units: draw with scale 0.44 so the border is ~34 units, for `Rect2(o-34, BOARD_W+68)` (corner radius ~44). |
| `fill_{wood,slate,candy}.png` | 256x256 opaque, seamless | tile under the cells inside the frame (draw first, 1 px = 1 unit or 0.5). |
| `win_line.png` | 256x64 | soft gold line glow: stretch x to the line length (centre-to-centre of the end cells), rotate to the line angle, tint P1/P2 colour via modulate. |
| `win_ring.png`, `last_ring.png` | 192x192 | gold ring glow around a scoring disc (pulse scale 1.0-1.25) / thin ring for the last move; scale like the disc. |
| `burst_strip.png` | 6 frames of 192x192 | 0.4 s sparkle burst on each cell of a new line. |

Memory 4.8 MB uncompressed (discs 1.2 MB). The three looks and sizes 5/6/7 need no extra art (board is built from frame + fill + cells). Not provided: palette tray backgrounds.
