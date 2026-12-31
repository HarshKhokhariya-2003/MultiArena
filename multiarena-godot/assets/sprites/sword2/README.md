# sword2 - Sword Duel sprites (Phase 11.3)

Licence: **original, Blender-rendered** (characters, sword, shield; Cycles) and original procedural NumPy/Pillow art (arenas, effects). No third-party assets.
Sources: `art-src/blender/sword2_char.py`, `sword2_render.py` (Blender), `sword2_post.py`, `sword2_arenas.py` (Python). Raw 432 px renders in `art-src/render/sword2/` (not shipped).

## Fighter sprites (same architecture as `sumo2/`)
- Files: `{p1|p2}_{anim}_{front|frontright|right|backright|back}.png`; left headings = mirror (see `mirror_rule` in `frames.json`). P1 coral outfit `#F16A55`, P2 blue outfit `#548EFF`.
- Frame 144x144, pivot (72, 99) = ground contact point. Strips are tight-cropped; `crops[anim][dir]` = {x,y,w,h} inside the 144 frame. Draw frame i at `(-72 + crop.x, -99 + crop.y)` (mirrored: `off_x = 144 - (off_x + w)`).
- Camera identical to sumo2 (ortho, 52 deg pitch); 22.5 px per world unit. Body is ~1.3 units wide, so the body (excluding sword) is ~30 px wide, ~50 px tall; sword reach up to ~2.8 units (~63 px) from the pivot. For `SwordData.RADIUS` = 16 game units use roughly 0.7-0.8 game units per sprite pixel (body width ~ 2*RADIUS), tune visually.
- The sword is in the RIGHT hand, so mirrored (left) headings show it in the left hand. A small buckler is on the left arm.
- Animations (frames / fps / loop):

| anim | frames | fps | loop | game state |
|---|---|---|---|---|
| idle | 4 | 5 | yes | idle |
| walk | 6 | 12 | yes | moving |
| attack | 6 | 15 | no | light swing: frames 0-1 windup, 2-3 active, 4-5 recovery (phases in frames.json) |
| heavy | 6 | 12 | no | heavy swing: 0-2 windup (hold on 2 while charging), 3-4 active, 5 recovery |
| block | 3 | 8 | no | blocking: play then hold last frame (or ping-pong 1-2) |
| dodge | 4 | 14 | no | dodging: backward hop, 0-2 dash, 3 recover |
| hit | 3 | 12 | no | hitstun |
| guardbreak | 3 | 6 | yes | guardbreak stagger, sword flung up |
| victory | 4 | 7 | yes | round/match won |
| defeat | 4 | 5 | no | defeated: kneel and slump |

  No separate "run" (the game has dash = dodge, no run).
- Memory: 430 frames, **10.86 MB uncompressed RGBA after tight crops** (34 MB if uncropped), under the 14 MB budget. (Frame size 144 retained; frame counts as above.)
- Facing: front sprites face the camera, back sprites show the cape/back; verified on `art-src/previews/sword2_sheet.png` (P1) and `sword2_sheet_p2.png` (P2).

## Effects
- `shadow.png` 128x64 black soft ellipse contact shadow (centre = pivot; scale to ~2x RADIUS wide).
- `sword_trail.png` 256x256 white soft crescent: outer arc faces +x (swing direction), brighter toward the +y (leading) end. Tint, rotate to the swing angle, fade out over ~0.15 s.
- `block_spark.png` 384x96 strip, 4 frames of 96x96 (warm white/yellow sparks), play once at the block contact point (~16 fps).
- `dust_puff_00..03.png` 96x96 soft dust, play in sequence for dodge start/landing (alpha already low; tint to arena if wanted).

## Arena floors (top-down, 1024x1024, no characters)
`arena_courtyard.png`, `arena_bamboo.png`, `arena_desert.png`, `arena_moonlight.png` (ids match `SwordData.ARENAS`).
Each image maps onto the duelling floor `SwordData.FLOOR` = Rect2(38, 138, 284, 280) (stretch 1024 px to 284 x 280 units, ~3.6 px per unit; aspect error ~1.4%).
Layout: a 40 px outer trim band (~11 units), a 5 px accent inset line at 48 px, and the **playable floor = whole image minus the 40 px band** (inner 944 px square, about 262 x 259 units centred on the floor). A faint centre emblem (rings radius 64/118/150 px = ~18/33/42 units) sits at the centre. Corner studs at the four corners. Fighter start rings, vignette and effects should be drawn by the game on top.

## Regenerating
```
/Applications/Blender.app/Contents/MacOS/Blender -b --python art-src/blender/sword2_render.py -- p1 art-src/render/sword2/p1 all all 432 24   # and p2
~/.venvs/multiarena/bin/python art-src/blender/sword2_post.py
~/.venvs/multiarena/bin/python art-src/blender/sword2_arenas.py
```
Caveat: sprite poses are hand-posed (no rig) and have not been viewed in game; frame timings above are suggestions mapped from SwordData durations.
