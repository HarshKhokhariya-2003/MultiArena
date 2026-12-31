# racing2 - Racing Cars sprites

Original, Blender-rendered (cars, props) and procedurally generated with numpy/Pillow (tiles, strips, effects). No third-party assets.
Sources: `art-src/blender/racing2_cars.py`, `racing2_props.py`, `racing2_props_post.py`, `racing2_post.py`, `racing2_tracks.py`.

View: pure top-down, one camera for everything. Game units: car ~30-35 long, heading 0 = +X (nose to the right of the image).

## Cars (root folder)
- `car_<id>_p1.png` / `car_<id>_p2.png` : 256x144, **6 px per game unit**, anchor = image centre (128,72) = car centre. Nose +X. Draw with `rotation = heading`, scale `1/6` (times camera zoom). p1 = primary colour (`c1`), p2 = the `alt` colour of rc_data.gd. ids: rookie roadster rally turbo muscle drift falcon vortex thunder apex.
- Soft, neutral lighting, NO baked cast shadow. Paint, glass, headlight lenses, tail lights, stripe/secondary colour (`c2`), spoiler (only if `spoiler` is true) are baked in. **Wheels are NOT baked**: the body has wheel arches; draw `wheel.png` under the body.
- `wheel.png` : 44x32 px (7.3x5.3 units), centre anchor. Outer side (silver rim sliver) toward +Y of the image: for the +Y wheels draw as is, for the -Y wheels flip vertically. Draw each wheel at (±0.95*a, ±(W/2-0.4)) rotated by `heading` (+`steer` for the front pair), same placement as the current code, size (L*0.2 x 4.8) or natural size 7.3x5.3 / 6.
- `shadow_<id>.png` : 256x144, same anchor/scale; blurred black, alpha ~0.55. Draw before the car, offset about (2.2, 3.2) units like the current shadow.
- `brake_<id>.png` : 256x144, same anchor/scale; bright red rear lamps with a halo. Draw on top of the car only while braking (optionally `BLEND_ADD`; works with normal blending too).
- Body tilt/flash: modulate the car sprite with `Color(1,1,1)` plus a white flash by `self_modulate` lerp or a shader; no baked damage.

## Effects (root folder, horizontal strips)
- `fx_smoke_strip.png` 4 frames of 96x96 (grey-white tyre smoke, grows and fades). Spawn at a rear-tyre position; modulate for alpha; scale ~ 0.06-0.12 (1 px = 1/6 unit nominal; puff nominal diameter ~ 12-16 units).
- `fx_dust_strip.png` 4 frames of 96x96 (warm beige; tint with `modulate` per surface: sand, dirt, snow = white, grass = green).
- `fx_spark_strip.png` 4 frames of 32x32 (collision/scrape sparks, additive friendly).
- `fx_boost_strip.png` 4 frames of 96x48, flame points to -X, **anchor = right-centre (95,24)** = rear bumper centre. Nominal 16 units long at 6 px/unit. Cycle frames at ~20 fps, scale length by `nitro_level`.
- `fx_skid_stamp.png` 48x8 (8x1.3 units): tile along the skid segment (length axis = X), rotate to the segment direction; the existing `draw_line` width 1.6 corresponds to a stamp height of 1.6 units.
- `fx_headlight_beam.png` 160x96, anchor left-centre (0,48), points +X, additive, optional (night/snow).

## Tracks (`tracks/`) - seamless tiles at **4 px per game unit** (512 tile = 128 units; use world-space UVs, mesh `texture_repeat`, no vertex colour tint needed - modulate white). Mapping onto the existing `_strip()` meshes in `_build_track_meshes`:
| existing mesh | texture |
|---|---|
| ground background rect | `<track>_ground.png` (tile by world position) |
| run-off strips (`off`, and the lighter inner one) | `<track>_off.png` |
| road (asphalt) | `<track>_asphalt.png`; zone surfaces: desert `dirt` zone -> `desert_dirt.png`; snow `snow` zone -> `snow_snow.png`, `ice` zone -> `snow_ice.png` |
| kerbs | `<track>_kerb.png` 64x128: u across (6 units = KERB, inner edge at u=0 toward the road), v along; 128 px = 12 units = 2 alternating stripes (matches the `(i/3)%2` pattern: 6-unit stripes). |
| edge lines | `<track>_edge.png` 16x128 (4 units wide, drawn 1.4-2.4 units wide; v = 32 units per repeat) |
| centre dashes | `<track>_dash.png` 16x128: 32-unit period, 80% on, rest gap (alpha) |
| barriers | `<track>_barrier.png` 32x128 RGBA: 8 units (BARRIER) across, 32 units along; outer (shadow) side at u=1. rookie=steel guard rail, city=painted concrete wall, desert=sand-bag/timber blocks, forest=timber fence, snow=snow bank with blue marker, grand=tyre wall |
| start line | `finish_chequer.png` 64x64 (2x2 cells of 8 units): tile across the road width, 2 rows. `grid_slot.png` 128x64 (32x16 units, nose toward +X) painted starting-box bracket, place per grid slot. |
Mipmaps/`texture_repeat` ON for the tiles. Tracks: `rookie city desert forest snow grand` (ids as in rc_data.gd). Tile themes: rookie fresh tarmac + mown grass; city slab pavement + gravel + oil-stained tarmac; desert sand ripples + sun-bleached tarmac + rutted dirt; forest mossy leaf-littered tarmac + dark grass; snow salted wet tarmac + packed snow + ice cracks; grand clean rubbered tarmac + striped turf.

## Props (`props/`) - top-down, **4 px per game unit**, anchor = image centre = object centre, with a soft shadow baked toward screen right/down (light from upper-left; do not also draw the old drop shadow). Do not rotate (shadow direction).
- decor kinds -> files (variant `k` = `_a/_b/_c` from `d["k"]`): tree -> `tree_a..c` (44x44 units canvas, 176 px; canopy radius ~10.5 units at r=1 -> scale by `r`), building -> `building_a..c` (52x42 units, roof 34x26), cactus -> `cactus_a..c` (44x40), pine -> `pine_a..c` (40x40), snowpine -> `snowpine_a..c` (40x40), stand -> `stand_a..c` (64x36, grandstand 46x18).
- extras: `rock_a..c` (28x24), `bush_a/b` (22x20), `tyres_red/white/blue` (14x14, tyre stack) for run-off corners.
Canvas units = px/4; sprites are slightly larger than the old procedural shapes because of the shadow margin, scale the sprite by `r` only.

## Texture memory (uncompressed RGBA)
All cars + shadows + brakes + fx: 6.4 MB (only the cars in the race are needed: ~0.6 MB per car incl. p1/p2, shadow, brake). One track tile set: rookie/city/forest/grand 3.2 MB, desert 4.3 MB, snow 5.3 MB. All props 2.4 MB. Worst case (every car + snow + all props) ~14.1 MB; typical race (4 cars + one track + its props) < 8 MB.

## Caveats
- Lighting on the cars is baked relative to the sprite (light from the top); it rotates with the car, as expected for a 2D-rotated sprite.
- Paint colours for the game's runtime `c.color`: only `c1` (p1) and `alt` (p2) are pre-rendered; other colours need a modulate/shader on a neutral tint.
- Tiles are textures only; the game must build UVs (the `_strip` meshes currently have no UV).
