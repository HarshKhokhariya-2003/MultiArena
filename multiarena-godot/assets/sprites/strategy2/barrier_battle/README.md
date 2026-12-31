# Barrier Battle art
Licence: original. Pawns and barriers are Blender 5.3.1 Cycles renders of procedural lathe/box geometry; board tiles, frame, markers and the ghost/invalid variants are procedural Pillow/numpy (not Blender). No third-party assets.

## Geometry (BarrierGame._cs = min(980/n, 112) -> 112 px for 7x7, 108.9 px for 9x9; cells drawn inset 4 px, so a groove is 8 px)
All sprites are authored at cs = 112. For a 9x9 board scale by cs/112 = 0.972.
- board/cell_<theme>_{a,b}_112.png: 112x112, rounded cell inset 4 px (transparent margin) so tiles butt on the 112 grid; a = (x+y) even, b = odd. Themes mint/wood/slate (BarrierData ids).
- board/frame_<theme>_128.png: nine-patch, 30 px margins; stretch to board side + 28 (14 px outset each side, matches the 14 px grow around the grid). Centre is the groove colour.
- markers/goal_p1_112.png (red, chevrons up, goal row 0) and goal_p2_112.png (blue, chevrons down, last row): overlay on cell, same inset as cells.
- markers/move_dot_p1_96.png, move_dot_p2_96.png: legal move dots, centred on cell, display ~0.6 cell. markers/turn_ring_128.png: gold ring for the pawn on the move.
- pieces/pawn_p1.png (red, round-head pawn) and pawn_p2.png (blue, cone with jewel): 128x160, base-ellipse centre about pixel (64,125); 30 deg elevated view, shadow bottom-right. Anchor sprite so (64,125) sits on the cell centre (slightly lower looks natural), ~0.9 scale for 9x9.
- walls/wall_<theme>_h.png: 256x48, body 212 px long (two cells minus margin) x 17 px thick, centre (128,24) = the grid corner at anchor (c,r) i.e. at origin + (c+1, r+1)*cs. _v.png: 48x256 for vertical barriers. Variants _ghost_ (placement preview, translucent) and _invalid_ (red tint). mint = cream, wood = dark walnut, slate = amber, matching BarrierData wall colours.
- markers/slot_valid_{h,v}.png (green) and slot_invalid_{h,v}.png (red): glow behind the barrier while sliding, same size/centre as walls.
Caveat: wood cell grain is procedural noise, a little busy; 9x9 board is composed by tiling cells in Godot (no full-board texture) to keep memory low.
