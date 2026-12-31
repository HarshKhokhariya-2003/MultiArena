# Dots and Boxes art
Licence: original, fully procedural (numpy/Pillow supersampled); no Blender renders in this game, no third-party assets. Themes paper/blueprint/chalk/neon match DotsData ids; P1 = red, P2 = blue (colours per theme are brightened for dark themes).

## Geometry (DotsGame: _cell = min(930/n, 260) -> 260 for 3x3, 232 for 4x4, 186 for 5x5; dots at the grid corners)
Authored for a 256 px cell: scale by cell/256.
- bg/bg_<theme>_512.png: seamless opaque 512 tile (paper grid 64 px, blueprint 32/128 px, chalk smudges, neon grid). Tile across the screen.
- dots/dot_<theme>_64.png: centred on grid corner. dots/dot_select_ring_96.png: gold selection ring.
- lines/line_<theme>_p{1,2}_v{1,2}_h.png: 288x48 strokes (two hand-drawn variants each so neighbours differ); dot centres at x=16 and x=272, y=24 (256 px apart). Vertical edges: rotate 90 deg about the sprite centre. Scale uniformly. Styles: marker pen, inked line, chalk, neon tube.
- lines/line_<theme>_empty_h.png: faint dashed guide for unplayed edges. lines/last_glow_h.png (gold) and hover_glow_h.png (white): same 288x48 frame, draw under/over the last or hovered line.
- boxes/box_<theme>_p{1,2}_240.png: claimed-box stamp, 240x240 centred on the box (4 px margin each side of the 256 cell). Marks: P1 X, P2 O (readable without colour).
Caveat: chalk fills look slightly muddy; reduce modulate alpha if needed.
