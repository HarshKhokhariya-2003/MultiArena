# Penalty Shootout 2 sprites

Licence: original work, Blender-rendered (keeper, ball, goal frame, nets) or procedurally generated in Python/Pillow/NumPy (backdrops, pitch overlays, ripple, shadow). No third-party assets. Ad-board text uses the repo's own OFL font (BarlowCondensed-ExtraBold) and invented names only (KORVA, BRIXEL, LUMEO, FIZZO, STRATA, PELORA, NIMBA, TRUVO); they have not been trademark-searched.
Sources: `art-src/blender/penalty2_{lib,keeper,ball,goal,post}.py` (Blender 5.3.1 renders to a scratch dir, `penalty2_post.py` downsizes and builds the procedural layers).

## Game projection (from `pen_physics.gd`, `pen_data.gd`)
Canvas 360x640 logical, pinhole camera at (0, 2.6, -3.5), focal 640, centre (180,106). Scale at depth z is `s = 640 / (z + 3.5)` px/m: spot z=0 -> 182.9, keeper z=10.75 -> **44.9**, goal line z=11 -> **44.1**, rear net z=13 -> 38.8.
Goal: 7.32 x 2.44 m, posts r 0.06 centred at x=+-3.72, bar centre y=2.5, net depth 2.0 m (box: back plane z=13, side planes, roof). Ball r 0.11 m.
Sprite px are higher-resolution than logical px; draw with the scale given per asset (all textures are linear/filtered, pre-multiplied-safe).

## Files (memory = uncompressed RGBA estimate, ~12.6 MB total)
| File | Size px | Notes |
|---|---|---|
| `keeper_<kit>.png` x6 (classic, street, pro, neon, arctic, golden = `PenData.KEEPERS` ids) | 1024x148 | strip of 8 cells 128x148 (Godot `hframes=8`) |
| `ball_<id>.png` x8 (classic, crimson, ocean, golden, neon, street, galaxy, frost = `PenData.BALLS`) | 960x48 | strip of 20 frames 48x48 |
| `shadow_soft.png` | 64x32 | black radial blob (ball flight/ground shadow, keeper shadow) |
| `goal_frame.png` | 720x300 | posts, crossbar, ground shadow (white, tint with `post`) |
| `goal_back.png` | 720x300 | rear frame, dark back panel, back net |
| `goal_side.png` | 720x300 | side and roof nets (white, tint with `net`) |
| `net_ripple.png` | 1024x128 | 8 frames 128x128, impact ripple, plays once then fades (alpha 0 on last) |
| `pitch_detail.png` | 360x454 | grain/wear/vignette overlay (black/white with alpha), 1 px = 1 logical px |
| `pitch_lines.png` | 540x681 | painted lines (white, tint with `line`), 1.5x |
| `backdrop_<id>.png` x5 (classic, night, street, desert, snow) | 540x285 (opaque RGB) | sky + stands + crowd + floodlights/deco + ad boards, 1.5x of the 360x190 band |

## Keeper (`PenKeeper`)
Cell 128x148 at **56 px/m**; **pivot = hip at (64, 84)** px from the cell top-left. Front view (keeper faces the shooter). Draw scale = `_sc(KEEPER_Z)/56` = 44.9/56 = **0.80**. Place the sprite so the pivot is at `_p(k.x, k.hip_y, KEEPER_Z)`; ground contact is 0.95 m (53 px) below the pivot. Rotate about the pivot by `k.tilt` (radians; + = right, game sign) for dives, flip_h for mirror.
Frame order (index -> use):
0 `ready` idle, arms spread (hands match K_REACH arm capsules at spread=1)
1 `step` side-shuffle, left leg out; flip_h for stepping right (alternate 0/1 by `sin(k.step)` sign, ~9 rad/s, ~5 fps)
2 `crouch` windup (`mode == "windup"`)
3 `stretch` arms overhead along the body axis: dive mid/high (`mode == "dive"` / `lie` with level 1-2), straight jump (dir 0), high save. Rotate by `tilt`; do not flip (symmetric); the dive direction comes from tilt sign
4 `stretch_low` legs trailing, hands together: low dive (level 0) and `lie`/`recover` at low level; rotate by `tilt`
5 `celebrate` arms in a V, fists, shouting (`celebrate > 0`)
6 `conceded` hands on head, sad face (goal scored; `eng.phase` result, not caught)
7 `hold` arms hugging the chest, ball NOT included (draw the ball at `(hand_l+hand_r)/2` when `caught`)
The art is single-pose per state; blend by cross-fading or snap on mode changes. No animation fps is baked in; `recover` should ease back via 4 -> 3 -> 0 over `K_RECOVERY`. Kits match jersey/shorts/gloves/skin/hair/trim colours of `PenData.KEEPERS`.

## Ball
Frame size 48 px for a 0.22 m ball (218 px/m). Draw with `scale = (BALL_R*2*s)/ (46)` (the sphere fills about 46 of 48 px); frame 20 uniform at near distances stays crisp up to s=183 (about 40 px). Frame k = rotation about the **screen X axis** by k*18 degrees, front surface moving down (topspin, ball flying away). Choose frame from accumulated roll `fposmod(roll_angle, TAU) / TAU * 20`; reverse the index direction for backspin; apply in-plane `rotation` for sidespin. Lighting is baked (key light upper left); do not rotate the sprite itself for roll. Neon variant has emissive seams.
Shadow: `shadow_soft.png` centred at `_p(b.x, 0, b.z)`, width about 2.6*r, alpha `0.32*(1-hgt)`.

## Goal layers, draw order
backdrop -> pitch bands (code colours) -> `pitch_detail` -> `pitch_lines` -> `goal_back` -> keeper/ball -> `goal_side` (draw before the ball if the ball should appear in front of side/roof net) -> `goal_frame` -> ball in front.
Goal sprites are rendered with the game camera at 4 px/logical px then downsampled to 2 px/logical px: draw `goal_*` at **position (0, 90) logical, scale 0.5** (720x300 -> 360x150 logical, rows 90..240). All three share the same rect.
Pitch overlays: `pitch_detail` top-left at (0, 186) scale 1.0; `pitch_lines` top-left at (0, 186) scale 1/1.5; extend beyond the canvas with plain code colour. Backdrop: top-left (0,0), scale 1/1.5 (logical 360x190); it contains its own ad boards at logical y 174..187 (stop drawing the code-made boards, crowd and floodlights) and the stand wall; clamp-extend the leftmost/rightmost columns for wider screens. Stadium ids match `PenData.STADIUMS` (lights/snowfall/deco particles stay in code).
`net_ripple`: 128 px cell = 2.0 m on the back net, i.e. draw about 78 logical px (scale 0.61) centred on the projected impact point; 8 frames over ~0.6 s.

## Caveats
Pitch band colours and sky for non-classic stadiums are expected to come from code (`pitch_a/b`); only grain and lines are art. Poses are discrete (no inbetweens). Keeper has no shadow baked in. Stadium goal-post colour is a tint (street yellow, snow red) over white art. Only checked on contact sheets, not in the engine.
