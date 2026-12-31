# tug_of_war (original, Blender-rendered characters/rope/markers; Pillow backgrounds/fx/flags/zones)
Characters are seen from behind/above (camera 58 deg off vertical, ortho), standing on the rope axis and facing **up the screen** like the bottom team (player 1).
For the top team (player 2 / computer) the game rotates the sprite 180 degrees about the pivot (as the pads already do) or uses the blue set mirrored vertically.

Frames: `{red|blue}_{anim}_{i}.png`, **256x256**, pivot (128, 222) = ground point between the feet = rope x position; 61 px per model unit (character ~2.9 units tall -> ~177 px).
Recommended draw scale ~1.2-1.3 (character ~215-230 game units tall). `frames.json` has the table below. red = player 1, blue = player 2.

| anim | frames | fps | loop | use |
|---|---|---|---|---|
| rest | 2 | 2 | yes | before PULL / idle |
| pull | 4 | 10 | yes | advance one frame per tap (or play at 10 fps while taps arrive) |
| strain | 2 | 14 | yes | when stamina is low (< 0.3) or the marker is against you; shaking |
| win | 4 | 8 | yes | round winner (arms up, hop) |
| fall | 4 | 8 | no | round loser: stumbles and falls forward (towards the rope), hold the last frame |

Other files:
- `rope_{meadow,beach,snow}.png` 64x128, **seamless vertically** (checked, mean seam diff 2/255). Rope diameter ~54 px of the 64 -> draw at 0.5 scale (32 units wide ~ the code's 26 outline); tile every 64 units, scroll by `m*400` like the current fibre ticks. Colours = `look.rope`.
- `marker_{meadow,beach,snow}.png` 192x192: glossy disc marker (mark colour red/blue/red per look), diameter ~184 px -> draw at ~96 units (current radius 46). Pole socket at +0.36 units (x ~ +69 px from centre). `flag_{look}_strip.png`: 4 frames of 160x112 waving pennant (white with team-colour stripe), pole at x=8, draw its pole base at marker centre + (36,0) units, scale 1.0, ~8 fps.
- `ground_{meadow,beach,snow}.png` 540x1204 opaque backgrounds (mown stripes + clover; rippled sand + shells; snow + ski tracks); stretch 2x to 1080x2409 (use linear filter; mostly smooth). Replace the gradient bands; keep the duel wash on top.
- `zone_{red,blue}.png` 460x90: finish-zone plate with a checker band, draw at 2x for `Rect2(80, ROPE_BOT-150 | ROPE_TOP-30, vp.x-160, 180)` (red = player 1's bottom zone, blue = top).
- `dust_strip.png` 6 frames of 128x128 (0.35 s, at the marker, replaces dust circles); `effort_strip.png` 6 frames of 160x160 (speed lines + sweat drops, play at the pulling team on strain or each tap).

Memory 18.9 MB uncompressed all-in; characters 32 x 0.26 MB = 8.4 MB (both teams), ground ~2.9 MB each (load the active look only).
Limits: characters use a single body type per team (not 3 per team); no per-frame hand-on-rope contact, the rope is drawn separately through the hands (hand position is at +0.9 units forward of the pivot at rest ~ 55 px).
