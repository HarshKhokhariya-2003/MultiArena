# Naval Battle art
Licence: original. Ships are Blender 5.3.1 Cycles renders of procedural geometry (extruded hull outline, cylinders, boxes), straight top-down orthographic.
Everything else (damaged/sunk variants, water, fx, radar, reticle) is procedural numpy/Pillow, not Blender. No third-party assets.

## Geometry
Game cells: own fleet 56 px (10x10) / 70 px (8x8); target grid 98 px (10x10) / 112 px (8x8). Ships are authored at **96 px per cell** and should be scaled by cell/96 (own board 0.58 to 0.73, target board 1.02 to 1.17). Fleet matches NavalBoard.FLEETS exactly: carrier 5, battleship 4, cruiser 3, submarine 3, destroyer 2 (classic, quick, armada use these five types only).
Sprite size = length_in_cells*96 x 96. Centre of sprite = centre of the ship's cell run, so place at the midpoint of ship_cells(). Hull beam is ~66 px of 96; the remainder is shadow margin.

ships/<type>_h.png: horizontal, bow toward +x (right). <type>_v.png: same rotated 90 deg clockwise (bow down), size 96 x length*96. Shadow falls bottom-right in _h and bottom-left in _v (baked by rotation, acceptable).
Variants: _damaged_* (scorch and glowing embers, shown on a ship that has taken hits but is afloat), _sunk_* (desaturated, dark, water-washed, foam rim; for revealing wrecks on the target grid).
Sizes: carrier 480x96, battleship 384x96, cruiser 288x96, submarine 288x96, destroyer 192x96.

## Water (water/*.png, 112x112, seamless on all edges; 2 px grid line baked on top and left edges)
fleet_<theme>_112: own waters for ocean/night/arctic/sunset (NavalData ids). radar_<theme>_112: dark green phosphor radar look used for the target/attack grid (same for all themes except faint tint-free, theme name kept for symmetry). Scale by cell/112 (own 0.5 to 0.63). The grid line is part of the tile, so the game need not draw it.

## FX (fx/)
- hit_explosion_10x192.png: 10 frames, 192x192, horizontal strip, fireball + shock ring + smoke; ~14 fps for 0.7 s. Centre of frame = cell centre; draw at about 1.4 cells.
- miss_splash_8x128.png: 8 frames 128x128, foam rings + droplets. About 12 fps.
- fire_smoke_8x96.png: 8 frames 96x96, looping flame with smoke wisp; origin bottom centre (48,90). Loop on damaged/hit cells at about 10 fps.
- radar_sweep_512.png: beam pointing +x with fading trail counter-clockwise; rotate clockwise about the centre. radar_rings_512.png: static rings and cross hair.
- reticle_gold_128.png, reticle_lock_128.png: targeting reticle (selected cell / ready to fire). Centre = cell centre.
Honest note: explosion/flame are procedural noise composites, serviceable rather than hand-painted; smoke is subtle.
