# Basketball Shoot 2 sprites

Licence: original work. Blender 5.3.1 renders (ball frames, rim, rim bracket, backboards, poles) and procedural Python/Pillow/NumPy (equirect ball skins that feed the Blender ball renders, net frames, effects, court backdrops, floors, board face decals, ball shadow). No third-party assets, no real brands or text (ad boards and graffiti are abstract shapes).
Sources: `art-src/blender/basket2_{tex,ball,decals,hoop,post,court}.py`. Order: `basket2_tex.py` -> `basket2_ball.py` (Blender) ; `basket2_decals.py` -> `basket2_hoop.py` (Blender) ; `basket2_post.py [balls hoop net fx]` ; `basket2_court.py`. Scratch renders go to the session scratch dir (paths are constants at the top of each script).

## Game projection (from `bb_physics.gd` LaneView, `bb_data.gd`)
Metres: x sideways, y up, z toward the hoop wall. Pinhole, `s = focal / depth` px per metre, `focal` = 600 (one lane) or 400 (two lanes, lane width 180), depth = distance along the view axis + CAMERA_BACK 3.2, camera height 2.5, view centre (lane_width/2, 290). The camera yaws toward the hoop (`phi`), so sprites are frontal-view billboards scaled by `s` at the object's depth; for side positions squash the board/rim sprite horizontally by about `cos(phi)`.
Reference scale of every hoop sprite: **200 px per metre** (`scale = s / 200`). Ball: 0.24 m. At the close spot s ~ 107 (hoop is ~1.9x downscaled), at long range s ~ 59.
Decorative layers never carry collision: rim ring radius 0.2286 m (collision tube 0.0125; the visual tube is 0.021 m radius so the ball visually just touches the paint), board 1.83 x 1.05 m with bottom at y 2.9, rim at y 3.05.

## Ball (all frames lit once, key light upper left; do not rotate the sprite for roll)
| File | Size | Notes |
|---|---|---|
| `ball_<id>.png` x8 (classic, midnight, crimson, ocean, golden, neon, galaxy, frost = `BbData.BALLS` ids) | 2304x96 | 24 frames of 96x96 (Godot `hframes=24`). Frame k = rotation about the **screen X axis** by k*15 deg, front surface moving down (topspin, ball flying away). Sphere fills about 92 of 96 px; draw with `scale = (2*BALL_R*s) / 92` centred on the projected ball. Frame = `fposmod(roll, TAU)/TAU*24`; reverse for backspin; in-plane `rotation` for sidespin. Neon seams are emissive (baked glow). Memory 0.84 MB each |
| `basketball_equirect.png` (= classic) and `basketball_equirect_<id>.png` x8 | 512x256 RGB | Body skins for a sphere shader like `games/pool/ball_sphere.gdshader` (same convention: pole axis = body x, `u = 0.5 - atan(z,y)/2pi`, `t = acos(x)/pi`). Pebbled leather and seams are painted in; lighting is not. The Blender frames use exactly this mapping |
| `ball_shadow.png` | 128x48 | black radial blob (procedural); tint/alpha in code. Centre at `project(x,0,z)`, width about 2.6*r*(1-height factor) |

Ball options match the data: `pattern` classic/panel = plain seams in `seam` colour; crimson has an accent band; neon has glow rings; galaxy has nebula and stars; frost has two accent bands.

## Hoop (compose back to front)
Order: `pole_<court>` -> `board_<court>` -> `bracket_<c>` -> `rim_back_<c>` -> `net_*` -> ball (when behind/inside the hoop) -> `rim_front_<c>` -> ball (in front). `<c>` = `orange` (arena, street, rooftop, beach rim `#FF5A1F`/`#FF7A1F`; tint slightly if wanted) or `green` (neon court, `#39FF88`, emissive).
| File | Size | Anchor / placement |
|---|---|---|
| `rim_back_<c>.png`, `rim_front_<c>.png` | 128x40 | Same canvas; **anchor = canvas centre = rim centre (0, RIM_Y, HOOP_Z)**. Rendered at a camera elevation of 5.2 deg below the rim plane (ellipse ry/rx ~0.09, as the game's camera at 2.5 m looking at the 3.05 m rim from 5-10 m). `back` = far arc (z > hoop), drawn behind the ball; `front` = near arc, drawn over it. Ring diameter 0.457 m = 91 px + tube. Scale by `s(RIM_Y, HOOP_Z)/200`; scale y only up/down if the camera ratio differs (flat ellipse tolerates 0.6x-1.8x) |
| `bracket_<c>.png` | 64x48 | rim mounting plate; anchor centre (32, 28) at (hoop x, RIM_Y, board z) i.e. where the rim touches the board; 0.32 m wide |
| `board_<court>.png` x5 | 384x228 | backboard with 9 px padding; **the board quad is the inner 366x210 (1.83x1.05 m)**, anchor = canvas centre = board centre (hx, 3.425, HOOP_Z + 0.38). Shooter's square is drawn on it (0.6x0.45 m, bottom edge exactly at rim height = 0.15 m above the board bottom). Glass boards (arena, rooftop, neon) have a translucent pane (alpha 0.40/0.42/0.62) with opaque frame and lines; street = painted steel plate with rivets; beach = painted wood planks (both opaque) |
| `pole_<court>.png` x5 | 64x640 | support pole 3.15 m tall incl. floor flange, padded base (trim colour) and top arm flange; **anchor = bottom centre**; stretch vertically between `project(hx,0,bz+0.7)` and `project(hx,3.1,bz+0.1)` (the game's pole line), width 0.32 m*s. Colours: arena steel + orange pad, street dark steel, rooftop dark steel + blue pad, neon violet with glowing pink strip, beach wood + teal pad |
| `net_idle.png` | 112x112 | net lattice (white/grey, alpha); **anchor = (56, 8) = rim centre**; hangs 0.45 m (90 px) below; top radius 0.2286 m, hem 0.1 m. Tint with court `net` colour via `modulate` (neon pink etc.) |
| `net_sway.png` | 896x112 | 8 frames of 112x112: damped swish, hem offset px = 0, 9, -7, 5, -3.5, 2, -1, 0.5 (mirror horizontally for the opposite side); play at 24 fps (0.33 s) after a score or rim touch, scale by the bumped strength |
| `net_pass.png` | 896x112 | 8 frames of 112x112: ball passing through (bulge travels down, hem flares, recovers); play once at 30 fps (0.27 s) when the ball crosses the rim plane downward |

## Effects (additive blend recommended)
| File | Size | Notes |
|---|---|---|
| `fx_rim_spark.png` | 768x96 | 8 frames 96x96, centre = contact point; 24 fps; plays on rim/board hits; scale about 0.6-1.0 |
| `fx_score_burst.png` | 2304x192 | 12 frames 192x192, centre = rim centre; white/gold, tint with `modulate`; 24 fps (0.5 s); use `clean`/swish for bigger scale |
| `fx_glow.png` | 128x128 | soft round glow for net flash / neon halos |

## Courts (one per `BbData.COURTS` id: arena, street, rooftop, neon, beach)
| File | Size | Notes |
|---|---|---|
| `backdrop_<id>.png` | 540x900 opaque | scenery only (no collision, no markings). 1.5 px per logical px. **Baseline = row 870** (where the wall meets the floor): draw at logical `y = base_y - 870/1.5` (= `base_y - 580`) with width 360 (+ extend colour at the sides); the bottom 30 px sit under the floor. This keeps the wall glued to the floor line for every shooter position (`base_y` is 413..490 in one-lane view); it also means the scenery shifts slightly with distance, which reads as parallax. The top of the art is a plain colour that can be extended upward for the game's `-ext_y` margin |
| `floor_<id>.png` | 540x480 opaque | floor material (wood varnish with light reflections / asphalt with cracks and stains / green rubber with granules / dark glossy floor with neon reflections / sand with ripples); non-directional on purpose, because the game's markings, perspective stripes and the camera yaw vary per position. Draw its top edge at `base_y` (logical 360x320), under the code-drawn lines (keep the `fan`, key, 3-pt lines; the old alternating `floor_b` strips can be dropped or drawn at low alpha). Extend the left/right edge colours for wider screens |
Court art: arena = tiered crowd under spotlights, scoreboard, banners, LED ad band; street = brick wall with abstract graffiti, chain-link fence, lamp, skyline; rooftop = sunset skyline, string lights, parapet with planters; neon = dark wall with neon tube art, lasers, synthwave grid, silhouette crowd; beach = sea, island, sailboat, palms, umbrellas, hut, wooden rail.

## Texture memory (uncompressed RGBA)
One court (backdrop 1.93 + floor 0.99 + board 0.33 + pole 0.16 = 3.33 MB) + two ball strips (1.7 MB; 0.84 each) + shared hoop/net/fx/shadow (2.9 MB) = **about 7.9 MB** worst case (limit 12 MB). Equirect skins add 0.5 MB each only if the shader route is used instead of the strips. All 90 files together are about 31 MB, so load per court / per selected ball only.

## Honest notes
- Blender: ball frames, rim halves, bracket, backboards, poles. Procedural Pillow/NumPy: equirect skins, board face decals (inputs to the Blender renders), nets, effects, backdrops, floors, shadow. The courts are flat 2D paintings, not 3D renders.
- Floors have no baked perspective or plank joints (camera yaw varies per shooting spot); the game's drawn markings carry the perspective.
- Rim spark/burst/net frames are plain vector-style Pillow drawings with a soft blur, not Blender.
- Not visually verified in engine; sprite alignment numbers above are derived from the code, so check the first in-game screenshot and nudge anchors by a pixel or two if needed.
