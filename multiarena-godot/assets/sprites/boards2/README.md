# boards2 sprites: Tic Tac Toe, Connect Four, Five in a Row, Checkers

Licence: original, Blender-rendered. No third-party assets.

What is Blender and what is not (stated honestly):
- Pieces (`<game>/pieces/*.png`): modelled and rendered in Blender 5.3.1 (Cycles, lathe / extruded geometry, procedural materials), 2x supersampled to 256x256. The neon styles get an additive glow added afterwards in Pillow.
- Boards, frames, grid overlays, back plates and all fx sprites: procedural NumPy / Pillow (noise-based wood, marble, bamboo, sand, brushed-metal and plastic materials lit with a height-map relief shader). They are not Blender renders.
- Sources: `art-src/blender/boards2_pieces.py` (Blender -b), `boards2_tex.py` (materials), `boards2_post.py` (boards, fx, piece post). Re-run: `Blender -b --python boards2_pieces.py -- <scratch> <ttt|c4|g5|ck>` then `~/.venvs/multiarena/bin/python boards2_post.py all <game>`.

Common conventions
- Light comes from the upper left in every sprite (matches the highlight placement of the existing 2D code).
- Piece canvas: 256x256 RGBA. The body radius is exactly 106.67 px (ortho scale 2.4 units over 256 px, body radius = 1 unit). To draw a piece with the game's own radius `r`, draw the 256 px sprite at size `2.4 * r` with the anchor (listed per game) on the cell/intersection centre. Sprites keep ~21 px of margin for glow and shadow.
- No baked shadows on pieces; each game has a separate soft shadow sprite in `fx/`.
- `fx/*.png` are white + alpha and meant to be tinted with `modulate` (theme accent colour), except the black shadow sprites.
- All viewport numbers assume the project viewport width 1080 (boxes are 960 px wide for Tic Tac Toe, Five in a Row and Checkers).
- Textures are opaque-or-alpha PNG. Memory is the uncompressed RGBA size at runtime; see each game's README. Load only the selected theme / size / style.
