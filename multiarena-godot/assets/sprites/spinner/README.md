# Spinner Battle sprites

Licence: original, Blender-rendered (tops, arena; Blender 5.3.1, Cycles, scripts in `art-src/blender/spinner_*.py`).
`shadow.png`, `sparks_strip.png`, `impact_flash.png` are original and procedurally generated with Python/Pillow/NumPy (`spinner_fx.py`). No third-party assets.

## Tops (12 files)
`top_<id>_<p1|p2>.png`, id in striker, guardian, cyclone, titan, phantom, balance. 256x256 RGBA.
- Anchor/centre: (128,128). Top-down, no baked directional shadow, symmetric dome lighting: safe to rotate in Godot.
- Collision radius mapping: the outermost blade/lug tip reaches 100 px from centre, so **100 px = the top's collision radius**.
  Draw scale = `radius / 100.0` (game radius = 15 + defense*0.45: striker 16.8, cyclone 16.8, phantom 17.25, balance 18.15, guardian 19.05, titan 19.05 units), i.e. `Sprite.scale = Vector2.ONE * radius / 100.0` when the canvas is already in game units. Sprite quad is 256 px = 2.56 x radius.
- p1 = coral/red tint, p2 = blue tint (plastic plate, core cap, guardian shield lugs are tinted; metals are shared).
- Silhouettes: striker 3 swept steel blades; guardian 8-lug shield with steel rim; cyclone 5 fan blades; titan 4 heavy gunmetal blocks; phantom 6 reversed dark-chrome spikes (spins the other way visually); balance 4 round brass lugs with steel ring.

## FX
- `shadow.png` 256x256, centre (128,128), soft black blob, radius ~96 px of 100 (use same scale as the top, offset a few units for contact shadow).
- `sparks_strip.png` 512x128 = 4 frames of 128x128 (left to right), centre of each frame is the impact point; use additive blend. 128 px ~ 1.0 x radius of typical top (scale to taste).
- `impact_flash.png` 128x128, centre (64,64), warm white/yellow burst, use additive blend, scale up quickly then fade.

## Arena
`arena.png` 1024x1024 RGBA (transparent outside the outer skirt), centre (512,512). Scale: **2.7027 px per game unit** (400 px = ARENA_RADIUS 148).
- Playable floor edge (thin steel marker ring) at r = 400 px = 148 units.
- Wall inner base ~ 412 px (152.4 units), wall top lip ~ 445-458 px (the game's rim was r+18..r+22 = 170 units = 459 px), outer skirt to ~ 512 px (189 units).
- Display scale in Godot: `1.0 / 2.7027 = 0.37` per unit (draw texture size 378.9 x 378.9 game units centred on SBData.CENTRE).
- Inner target rings at at r = 150 px and 58 px are decorative. Dark blue steel, concentric brushing, scratches, 12 skirt bolts. Same art for all four arena ids; tint with `modulate` if per-arena colour is wanted (ice/lava/neon will need modulate or overlays).

## Not delivered
- 12-degree tilt versions: skipped (can be faked by scaling Y ~0.98 and rotating, or by a tiny squash); can add if requested.
