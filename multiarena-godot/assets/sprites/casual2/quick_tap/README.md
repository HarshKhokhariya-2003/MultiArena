# casual2 / quick_tap - original, Blender-rendered reaction pads; Pillow-procedural stages and effects

Licence: original. The pads are Blender (Cycles) renders of bevelled gunmetal housing + chrome rim + glossy pillow pad, top-down orthographic; the soft gloss band, halo glows, ripple, stage backgrounds and 9-slice panels are Pillow/NumPy-procedural. No third-party assets.
Sources: `art-src/blender/casual2_qt_pads.py` (Blender -b), `casual2_bg.py` (stages), `casual2_post.py` (gloss, halos, packing).

## Options covered
`QtConfig.STAGES` = arcade, circuit, sports, space, factory, stage (backgrounds + panels). The pad is the player's big tap surface in Reaction Duel, Colour Reflex and Precision Tap (`_pad_rect()` = Rect2(60, half-340, vp.x-120, 300), 960x300 at the 1080 viewport) and the whole-field pad of Speed Tap (Rect2(60, 70, vp.x-120, h-150), about 960x1054). Target Rush and the mode text/numbers are drawn by the game.

## Pads (`pad_<size>_<state>_p<1|2>.png`)
States = the game's colours in `_paint_pad`: `idle` (slate, nothing happening / result shown dim), `wait` (dark red, WAIT), `go` (green, lit, visual GO), `go_audio` (gold, GO by sound), `pressed` (blue, the pad is sunk below the rim), `false` (hot red, false start flash), `locked` (dark, Colour Reflex lock-out). No text is baked in: draw "TAP", times and labels with the game's font.
- `small`: game rect 960x300. Sprite 1008x348 (24 px transparent margin on every side holds the baked drop shadow): draw at `pad.position - (24, 24)`, size = `pad.size + 48`. Corner radius 60 px, rim 7 px, pad inset 30 px (the live pad surface is Rect2(54, 54, w-108, h-108) of the sprite). If the viewport is not 1080 wide stretch horizontally (the rim gets a little thicker or thinner; fine for 1000-1200 px).
- `big`: game rect 960x1054, rendered at HALF size 504x551 (12 px margin): draw at `pad.position - (24, 24)` with size `pad.size + 48`, i.e. scaled 2x (soft but the surface is flat). Used for Speed Tap: `wait` before the start, `go` while counting, `pressed` for a tap flash, `locked` when finished.
- `_p1` = lit from the upper left (bottom player, upright). `_p2` = lit from the lower right and with the gloss band at the bottom: draw it with the game's PI rotation for player 2 (the top player), then the light is from the upper left on screen. In single-player/versus-computer both pads may use `_p1`/`_p2` exactly as the duel layout does.
- Glow for the lit states: `glow_pad_small.png` 1056x396 (48 px margin round the 960x300 rect; draw at `pad.position - (48, 48)`), `glow_pad_big.png` 528x603 (half scale, draw 2x). White; tint green (go), gold (audio go) or red (false start) and pulse alpha 0.5-1.0.
- `fx_ripple.png` 256x256 white ring: spawn at the tap position, scale 0.4 -> 2.2 while fading.

## Stages (`stage` option)
- `bg_<stage>.png` 540x1200 opaque (stretch 2x to the viewport): arcade = red halftone burst, circuit = neon circuit traces, sports = mown pitch with lines, space = nebula and stars, factory = steel plate with hazard stripes and rivets, stage = spotlit curtain.
- `panel_<stage>.png` 256x256 nine-patch, slice margin 84 px, 22 px shadow margin: panel plate behind the scoreboard / play area (`panel` colour of `QtConfig.STAGES`).

## Size and memory
On disk 5.7 MB (pads 4.6 MB). Load only what the mode needs: Duel/Colour/Precision = small pads (7 states x 2 players x 1.4 MB RGBA = 19.7 MB if all loaded; load `go_audio` only for audio signal and `_p2` only when a second pad is on screen, which halves it), Speed Tap = big pads (1.1 MB each). Plus one stage background (2.6 MB).

## Caveats
Not run in Godot. The "pressed" pad is only 0.2 units lower than the others (subtle sunk look, plus a darker blue); the game can add a 4-6 px downward offset or 0.97 scale while pressed for stronger feedback. Pads have no player-specific colours: colour comes from the state.
