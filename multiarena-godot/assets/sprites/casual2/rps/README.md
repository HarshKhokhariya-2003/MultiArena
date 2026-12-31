# casual2 / rps (Rock Paper Scissors) - original, Blender-rendered hands; Pillow-procedural stages and effects

Licence: original. The hands are Blender (Cycles) renders of procedurally built 3D hands (capsule fingers, ellipsoid palm, cuff) with per-style materials; stage backgrounds, 9-slice panels, burst, outcome glows and the contact shadow are Pillow/NumPy-procedural. No third-party assets.
Sources: `art-src/blender/casual2_rps_hands.py` (Blender -b), `casual2_bg.py` (stages), `casual2_post.py` (packing, fx).

## What the options really are
`RpsData.HANDS` are six hand STYLES (not skin tones): classic (skin F2C79B, blue cuff), gloves (red boxing glove, white cuff), robot (silver metal, cyan cuff, palm lamp), cartoon (yellow, black outline, red cuff), gauntlet (gold metal, brown leather cuff), cyber (dark navy, neon cyan rim, violet cuff). `RpsData.STAGES` = classic, boxing, lab, medieval, neon, space. Hands per variant: rock, paper, scissors, lizard, spock (Lizard and Spock exist in the "advanced" rules).

## Hands: `hands_<style>/<pose>_p<1|2>.png`
Poses: `rock`, `paper`, `scissors`, `lizard`, `spock` + shake frames `fistup` (fist raised toward the camera: larger, flatter) and `fistdown` (fist lowered: smaller, tilted). 14 files per style per player = 84 files.
- Size 320x360 RGBA, 200 px per game unit. The game's `_hand(c, kind, ctr, sz, rot, dim)` draws about one unit tall at `sz` px per unit: scale the sprite by `sz / 200`. Anchor = the hand centre `ctr` = pixel (160, 160) of the sprite (hand extent in unit coordinates: x -0.8..0.8, y -0.8..1.0, y down; fingertips of paper reach y about -0.65, the cuff bottom y about 1.0). Draw with `rotation = rot` about that pivot.
- `_p1` = the pose as player 1 (bottom half) sees it: fingers up, thumb on the left (right hand, back of hand towards the viewer), key light from the upper left. `_p2` is the same pose lit from the lower right: it is meant to be drawn with the game's rotation of PI for player 2, so after the rotation the light is again from the upper left. Do not additionally flip it.
- Camera: orthographic with 10-38 degrees tilt depending on the pose (fists are tilted more so the knuckles and curled fingers read). No baked shadow; use `hand_shadow.png`.
- `rock` shows the folded-in fingers with the thumb across; `scissors` = index+middle V with the thumb pinning ring and pinky; `paper` = open palm; `spock` = Vulcan split between middle and ring finger; `lizard` = a sock-puppet "beak" (fingers curved together toward the thumb, googly eyes, dark mouth) because a lizard has no standard hand shape.
- Dim (loser / locked pick): modulate the sprite to about (0.35, 0.37, 0.45) instead of the old `dim` lerp.
- Count-down shake: alternate `fistup` / `fistdown` (and `rock`) around the shake; reveal: swap to the chosen pose.

## Effects
- `fx_burst.png` 512x512 white starburst (16 rays, ring); tint gold, play scale 0.3 -> 1.4 with alpha fade at the reveal.
- `glow_win.png`, `glow_lose.png`, `glow_draw.png` 384x384 white radial plates with a rim ring; tint gold / red / silver-blue, draw behind the hand (about 1.5 x hand size).
- `hand_shadow.png` 256x96 soft black ellipse; draw at `ctr + (0, 60)`, hand-size scaled, alpha 0.5.

## Stages (`stage` option)
- `bg_<stage>.png` 540x1200 opaque (stretch 2x to the viewport): classic = halftone dots and sunburst, boxing = ring canvas with ropes, lab = tiled panels, medieval = castle bricks, neon = synth grid, space = nebula and stars.
- `panel_<stage>.png` 256x256 RGBA nine-patch, slice margin 84 px, 22 px transparent shadow margin: the stage plate for `_stage_rect()` (use the game's `panel` colour already baked in).

## Size and memory
On disk 6.2 MB (hands 4.6 MB, stages 1.5 MB). Per session load one style (14 hand sprites = 6.5 MB RGBA) + one stage (bg 2.6 MB + panel) + fx = about 10 MB uncompressed. Only the poses of the chosen rules need loading (standard rules: rock, paper, scissors, fistup, fistdown).

## Caveats
Not run in Godot. The lizard pose is stylised, not a literal hand shape. Hands are right hands for both players (P2 is the same hand rotated). The game's old `lizard`/`spock` shape tables are no longer needed if these sprites are used.
