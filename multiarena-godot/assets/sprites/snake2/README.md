# Snake Battle sprite set (snake2)

Licence: original, Blender-rendered (Cycles, Blender 5.3.1) for everything except `snake2_fx_boost_streak.png` and `snake2_shadow.png`, which are original procedural (NumPy/Pillow, ImageMagick). No third-party assets. Sources: `art-src/blender/snake2_*.py` (`snake2_lib.py` shared; run each with `Blender -b --python <script>`). Total texture memory about 8.96 MB uncompressed RGBA (arenas 5.2 MB of it); about 2.4 MB on disk.

All sprites are PNG RGBA, straight alpha. Gameplay units are the game's logical units (`sn_data.gd`: BODY_R 4.5 -> body width 9, HEAD_R 5, FOOD_R 5.5, POWER_R 8, FIELD = Rect2(18,110,324,320)).

## Scale conventions
* Snake sprites: **8 px per game unit** (body 72 px = 9 units). In `draw_set_transform` space (units) draw a sprite at `size_px / 8`. Use `TEXTURE_FILTER_LINEAR_WITH_MIPMAPS` (import mipmaps on) because on screen the body is only ~20-30 px wide.
* Food, power, props, obstacles: 128 px canvases, object sits centred (slightly raised by the baked 24-28 degree camera tilt; sprites do not rotate).
* Arena: 1 game unit = `ARENA_SIZE/352` px (512 px image -> 1.4545 px/unit).

## Body (one strip per skin) - `snake2_body_<skin>.png`, 72 x 56
Skins: crimson, ocean, neon, golden, emerald, frost, shadow, rainbow (ids match `SnakeData.SKINS`; patterns scales/bands/diamond/spots/stripes/dots/mist/rainbow as in the data).
* Seamless along the **long (vertical, 56 px) axis only**; the strip's width (72 px) is the body thickness. The scale lattice repeats every 28 px (2 repeats per tile). One tile = 56/72*9 = **7.0 game units = SEG_GAP** of body length.
* Pre-baked cylindrical shading (light top-left, darker belly-coloured edges), so do not rotate the strip per segment; draw it along the path.
* Recommended: one `Line2D` (or `draw_polyline` with a textured mesh) per snake, `width = 9` (BODY_R*2), `texture = body strip`, `texture_mode = LINE2D_TEXTURE_TILE`, `texture_repeat = TEXTURE_REPEAT_ENABLED` (set on the Line2D/CanvasItem), `joint_mode = ROUND`, `begin/end_cap_mode = NONE`, points = the snake's trail, head end first or last (the strip is symmetric enough that direction does not matter). With TILE mode the strip is scaled so its width equals the line width (9 units); the tile length is then 7 units. This is 1 draw call per snake however long it gets (MAX_LEN_SEGS 170).
* Alternative (no Line2D): one textured quad per segment, `Rect2(-4.5, -3.5, 9, 7)` rotated to the segment direction with the strip's V axis along the heading, spaced SEG_GAP=7 units, drawn tail to head.

## Head - `snake2_head_<skin>.png`, 160 x 176, facing UP
* **Anchor / game head position = pixel (80, 96)**. Draw as `draw_texture_rect(tex, Rect2(-10, -12, 20, 22), ...)` rotated by heading, where up (-Y in the image) is the direction of travel (rotate by `heading + PI/2` if heading 0 means +X).
* Bottom edge (y = 176) is the neck: 72 px wide (= body width), joins the first body segment. Head proper is about 96-106 px wide (about 1.4x body); horns/fins/hood reach up to ~140 px (about 2x body width). Neck tube lies at pixel y 112-176; draw the head over the body.
* Variants per `SnakeData.SKINS[].head/eye`: dragon (horns, slit gold eyes), round (cheek fins, round white eyes), viper (pits, glowing magenta eyes), python (blotch, round eyes), cobra (hood), frost (ice spikes, wide eyes), shadow (violet wisps, glowing eyes), runner (rainbow crest, blush). Eyes are baked (open, looking forward); blink/squash in code if wanted.
* `snake2_tongue.png` 48 x 64: forked tongue, base at the bottom centre (24, 60), tip up. Draw behind the head (before the head) with its base at the snout (about head pixel (80, 20)) and scale `y` for a flick.

## Tail tip - `snake2_tail_<skin>.png`, 96 x 128, pointing DOWN (away from the body)
* Anchor = top-edge centre pixel (48, 0): place it at the end of the last body segment; the top edge is 72 px wide (body width) and the tail tapers to a point (flame, fin, spade, rattle, point per skin `tail`). Rotate so image "down" points away from the previous segment (rotate by `direction_to_tail + PI/2`... i.e. -Y of the image points toward the body). Draw size = 12 x 16 units.

## Food (128 x 128) - draw at about 14 units (= 1.27 * FOOD_R*2); anchor centre
* `snake2_food_normal.png` (red apple), `snake2_food_golden.png` (golden apple), `snake2_food_energy.png` (cyan energy orb with bolt), `snake2_food_crystal.png` (purple gem).
* `snake2_shadow.png` 128 x 128 soft black ellipse (about 70% alpha): draw first, offset by (+1, +2.6) units, at about the same width as the food; modulate alpha with the food's `al`.
* Power-ups, draw at about 18 units (POWER_R*2 * 1.1): `snake2_power_speed.png` (gold, bolt), `_shield` (blue shield), `_magnet` (pink U magnet), `_double` (green "2x"), `_slow` (violet snowflake). Colours match `POWER_COLOR`. Pulse/glow rings stay in code.

## Arena - `snake2_arena_<garden|neon|desert|frozen|space>.png`, 512 x 512 (re-render larger with `ARENA_SIZE=1024 blender -b --python snake2_arena.py` for sharper output, 4 MB each)
* Image covers a **352 x 352 unit square centred on the playfield centre (FIELD_CX,FIELD_CY)=(180,270)**, i.e. game rect (4,94)-(356,446). Draw with `draw_texture_rect(tex, Rect2(4, 94, 352, 352), false)`.
* Playable FIELD (18,110)-(342,430) lines up with the wall's inner face: in image px (512) x 20.4-491.6, y 23.3-488.7. Wall/hedge/ice blocks/neon rail occupy the ring outside that. The area outside the square (screen background) is still drawn by `_draw_bg` using the arena `bg` colour.
* Ground includes subtle mowing/sand/snow stripes (every 20 units, like the current `field`/`field2`), grass/sand/snow texture, a few flowers/pebbles near the edges (garden/desert/frozen), glowing grid (neon, every 20 units) and deck panels + star specks (space). Garden = hedge ring; desert = sandstone block wall; frozen = ice blocks with snow caps; neon = dark hull with cyan glowing rails; space = hull with violet rails and corner pylons.
* Colour-matched to `ARENAS`: garden #1F6B34/#4FB65A, neon #2DE2E6, desert #E3B776, frozen #CFEFFF (a little darker than data for contrast), space #8F6BFF.

## Obstacles (in-field discs) - `snake2_obstacle_<neon|desert|frozen|space>.png`, 128 x 128
Garden has no obstacles. Disc of diameter about 100 px (0.78 of the canvas) centred; to match an obstacle of radius `r` units draw a square of `2*r*1.28` units centred on it. A baked soft shadow falls to the lower right. neon = pink emitter pad, desert = sandstone boulder, frozen = ice block with snow cap, space = asteroid.

## Decorative props (draw outside the playable cells, e.g. in the screen margin) - 128 x 128, centred, soft shadow baked (lower right)
`snake2_prop_rock_a`, `_rock_b` (garden/grey), `_bush`, `_flowers_red`, `_flowers_yellow` (garden), `_cactus`, `_rock_sand` (desert), `_ice`, `_snowrock` (frozen), `_pylon` (neon), `_crystal`, `_asteroid` (space). Suggested 10-14 units wide.

## Effects
* `snake2_fx_sparkle.png` 512 x 128: 4 frames of 128 x 128 (left to right), gold/white 4-point star burst growing then dispersing. Anchor centre. Draw about 18-22 units, 0.25-0.3 s total, additive/normal blend, `modulate` to tint.
* `snake2_fx_puff.png` 512 x 128: 4 frames of 128 x 128, elimination smoke puff expanding and fading (frame 4 about 20% opaque), with gold debris specks in frames 1-3. Anchor centre. Draw about 24-30 units; tint with the skin colour via `modulate` if wanted.
* `snake2_fx_boost_streak.png` 64 x 192: speed lines, bright end at the TOP. Anchor top-centre (32, 0): place at the tail side of the head and rotate so the bright end faces the head (i.e. image up = toward the head), scale about 0.1 (6.4 x 19 units); alpha-modulate with boost.

## Caveats
* Textures are authored at the stated pixel sizes; if the game renders much larger than 3x logical scale, bodies and arena will look soft (arena can be re-rendered at 1024).
* Heads have baked, forward-facing eyes and no animation frames; tongue is a separate sprite for flicking.
* No audio or Godot import settings are included (mipmaps recommended for body/head/tail; arena and props can use mipmaps too).
