# golf2 - Mini Golf art set

Licence: original work. Blender 5.3.1 (Cycles) renders plus procedural numpy/Pillow textures, no third-party assets.
Sources: `art-src/blender/golf2_*.py`. Regenerate: `golf2_tiles.py`, `golf2_ballskin.py`, `golf2_post.py` (Pillow, `~/.venvs/multiarena/bin/python`); `golf2_obj.py`, `golf2_props.py` (`Blender -b --python ... [-- part]`).

**What is Blender and what is Pillow (honest split)**
- Blender renders: ball strip, windmill bodies, windmill blades (blade only), bumpers, cups, tee mats, flag (pole + cloth, 4 wave frames), all 24 props.
- Pillow/numpy procedural (no 3D): all tiles (surfaces, course grounds), wall strips and corner caps, blocks/sliders/gates/posts, ramps, bridge planks/rail, ball equirect skin + dimple height map, ball shadow, rotors (Blender blade rotated and composited in Pillow + a drawn hub), FX strips (splash, hole sparkle, sand puff).

## Units
Game course unit = `u` (1 u ~ 1 cm; field 300 x 600 u, +y down, ball r 5 u, hole r 9 u). Unless stated, **4 px per u** (a 256 px tile = 64 u). Screen scale of the game is ~3.5 screen px per u, so draw sprites scaled by `u_scale = 1.0` in course space after setting `draw_set_transform(scale=1/4)`, or `scale = 1/4` on Sprite2D under the course node. Light is from the upper left, baked shadows fall to the lower right (static sprites only). Rotating sprites (rotors, blades) have NO baked shadow: draw them twice, first with modulate `#00000055` offset (2,3) u.

## Tiles (seamless, 256x256, 64 u) - `tiles/`
- `surface_<id>.png` for the 8 GolfData surfaces: green, fast, rough, sand, ice, stone, mud, wood; plus `surface_water.png` (hazard fill, scroll UV slowly for motion), `surface_bridge_planks.png` (planks run along y; rotate 90 deg for x-direction bridges).
- `ground_<course>.png`: garden, pine, tropical, desert, snow, temple, neon, sky - the course footprint ground (matches theme ground colours). Mow stripes are not baked (game's 30 u stripes can stay as a Polygon2D overlay).
- Use as Polygon2D `texture` + `texture_repeat`, `texture_scale = Vector2(1,1)*(1/4)` ... i.e. uv in px, polygon in u => `texture_scale = Vector2(4,4)`.

## Walls (`walls/`)
- `wall_<style>.png` 256x32 horizontal strip, tiles along x (64 u x 8 u). Styles: wood (garden), log (pine), bamboo (tropical), sandstone (desert), snow, temple, neon, cloud (sky), hedge (spare alternate for garden/pine). Draw by stretching a quad along a wall segment `a->b` with width ~6-8 u (collision is a zero-thickness segment + ball radius; centre the strip ON the segment) and UV repeat along the length (x px = length_u * 4). Edge lighting is symmetric, so rotation is fine; no baked shadow (draw a dark copy offset (2,3) u at 0.3 alpha, as now).
- `corner_<style>.png` 40x40 round post cap (10 u): draw at every wall vertex (centre anchor) to hide mitre seams.
- `bridge_rail.png` 256x24 rope rail with posts every 16 u, for bridge footprints (`bridge: true`); planks = `surface_bridge_planks.png`.

## Blocks / sliders / gates (`blocks/`)
All nine-slice (use StyleBoxTexture / NinePatchRect, margin 10 px), top-down, no baked shadow.
- `block_<style>.png` 64x64: static `block` movers (collision rect x,y,w,h; sizes seen 16x16 ... 150x14). One style per course wall style.
- `slider_<course>.png` 64x32: `slider` mover (rect w x h, h=10 u, w 50-60 u), hazard-stripe ends in the course accent.
- `gate_<course>.png` 64x32: closed gate bar (w 60-220, h 6-8 u). When open draw nothing but the two `gate_post_<course>.png` (40x40 = 10 u, centred on the left and right end of the rect) plus a faint accent line.

## Ramps (`ramps/`) - drawn over the ramp rect, up = dir (0,-1); rotate by dir for others, stretch to the rect (w x h u)
`ramp_desert_rise` 240x320 (60x80), `ramp_temple_rise` 240x360 (60x90) - raised ramps, `ramp_tropical_launch` 280x136 (70x34) and `ramp_sky_launch` 240x136 (60x34) - launch ramps with accent lip. Chevrons point up, lighter = higher end.

## Objects (`obj/`)
| file | px size | anchor (px) | maps to |
|---|---|---|---|
| `windmill_body_<snow|temple|neon|sky>.png` | 176x176 | (70,70) = hub centre | roof/tower under the rotor; hub collision circle r 7 u, tower visual r ~10 u; static shadow baked |
| `rotor_<course>_<n>_blades_len<L>.png` | snow 420, temple 444 / 528, neon 348, sky 396 (square) | centre | **separate rotating blades sprite**. Exactly the data windmills: snow 3 blades len 62, temple 3/66 and 4/80, neon 2/50, sky 2/58. 3 px/u (blade length L u = L*3 px from centre). Blade 0 lies along +x; set `rotation = angle` from `GolfSim.mover_state` (angle in game y-down radians = Godot rotation). Blade visual width 6 u vs collision thickness 5 u |
| `bumper_<course>.png` | 144x144 | (63,63) | circle bumper; body radius 14 u = 56 px. Draw scaled by `r/14` (garden/tropical/neon use r 13) |
| `cup.png`, `cup_neon.png`, `cup_gold.png`, `cup_snow.png` | 96x96 | (44,44) | hole r 9 u; dark opening radius 9 u (36 px), metal rim to ~10.8 u. neon->neon, temple->gold, snow->snow, rest->`cup.png` |
| `tee_mat*.png` (`tee_mat`, `_neon`, `_wood`, `_stone`, `_snow`) | 96x96 | (45,45) | tee pad around `start`; mat r 8 u |
| `flag_pole.png` | 96x160 | base (15,150) | pole 34 u tall; side view |
| `flag_cloth_white_strip.png` | 384x160 = 4 frames of 96x160 | same base (15,150) per frame | tintable pennant (modulate with theme accent), 16 x 10 u, play 4 frames ~8 fps |
| `flag_red_strip.png` | 384x160 | base (15,150) per frame | ready-made red flag with pole |
Flag is a side view while the course is top-down: place the base at the hole centre (as the current line flag does). No ground shadow baked for the flag.

## Ball (`ball/`)
- `ball_roll_24.png` 1536x64 = 24 frames of 64x64, 15 deg per frame; ball diameter 48 px (10 u -> px scale 1/4.8). It is white: modulate with the ball colour (coloured patterns are not baked; keep the game's `pattern` overlay or modulate only). The equator band shows rotation. Roll direction: frames advance as the ball rolls toward +x (right); rotate the sprite to the heading and advance frame by distance (circumference 31.4 u = 24 frames -> 1.31 u per frame).
- `ball_shadow.png` 64x64 soft, centred; draw offset (1.5, 2.5) u (+lift) as the game does now.
- `ball_skin.png` 512x256 equirect albedo (white, 332 dimples, equator band), `ball_dimple_height.png` 512x256 (bump map) for a sphere shader.

## Props (`props/`) - 3/4 view (camera 30 deg off vertical), shadow baked lower right. Anchor = ground contact point.
Not collision objects: decoration outside / around the course (the data currently has no `decor` entries). 4 px/u unless noted.
| file | px | ppu | anchor |
|---|---|---|---|
| garden_flower, garden_bush | 192x192 | 4 | (96,138) |
| garden_tree | 352x352 | 3 | (112,253) |
| pine_rock, pine_fern | 192 / 256 | 4 | (96,138) / (107,159) |
| tropical_palm | 384x384 | 3 | (123,269) |
| tropical_flower, tropical_shell | 192 / 160 | 4 | (96,138) / (80,115) |
| pine_pine, desert_cactus, temple_brazier, temple_pillar, temple_statue, neon_sign, snow_snowpine | 320x352 | 3 | (109,260) |
| desert_rock, desert_bones | 192 | 4 | (96,138) |
| snow_snowpile 224x192, snow_rock 192 | | 4 | centre-ish (112,138)/(96,138) |
| neon_tower | 448x480 | 3 | (116,365) |
| neon_wire | 224x192 | 4 | (112,138) |
| sky_cloud 256x224, sky_crystal 192x224, sky_bird 256 | | 3-4 | (128,161) / (96,161) / (107,159) |
(sky_cloud ppu 3, sky_crystal/sky_bird ppu 4.) Anchors are approximate to a few px; props are free-standing decoration so exactness is not critical.

## Effects (`fx/`, 128x128 frames = 32 u)
`splash_4.png` 512x128 (4 frames, play ~0.7 s, centre anchor, spawn at the sink point), `hole_sparkle_6.png` 768x128 (6 frames), `sand_puff_5.png` 640x128 (5 frames). Procedural Pillow drawings (not Blender).

## Texture memory (uncompressed RGBA, one course loaded incl. its tiles, walls, blocks, bumper, cup, tee, flag, ball, fx, its rotors/windmill body and props)
garden 4.6 MB, pine 4.6, tropical 4.8, desert 4.6, snow 5.4, temple 7.0, neon 5.6, sky 4.8 (all under 12 MB; all 22 MB if everything is loaded). `ball_skin` and `ball_dimple_height` (0.5 MB each) are only needed for a sphere shader and are not in these figures.

## Known caveats
- Rotors/blades have no baked shadow (rotating). Flag has none either.
- Snow ground/walls are pale; walls carry a blue outline so they still read on snow.
- Ball strip is white only; colour patterns of the 12 ball designs are not baked.
- Wall/ramp/block textures are 2D (flat shading with bevel), by design, so they can be stretched to any collision rect.
- Visually verified via contact sheets only, not yet inside Godot.
