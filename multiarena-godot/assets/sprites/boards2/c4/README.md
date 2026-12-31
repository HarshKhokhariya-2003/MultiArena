# Connect Four (original, Blender-rendered discs; Pillow-procedural plates)

Geometry in `games/connect_four/c4_game.gd`: `cs = min(960 / bw, 860 / bh)`, box = `Rect2((vp.x - cs*bw)/2, 640, cs*bw, cs*bh)`, discs are drawn with r = 0.4 cs, holes in the old art are 0.4 cs. Sizes: classic 7x6 (cs 137.1), compact 6x5 (cs 160), advanced 9x7 (cs 106.7).

## Plates (the physical board)
Layering, bottom to top: `back_<size>` -> discs (drawn with `r_behind = 0.44 * cs`, bigger than the hole so the plate overlaps the disc edge) -> `plate_<theme>_<size>` -> optional `fx/hole_ao.png` over each hole.
- `plate_<theme>_<classic|compact|advanced>.png` RGBA front plate with TRANSPARENT circular holes (hole radius 0.40 cs; each hole has a raised bevelled rim and a thin decorative ring), raised frame 14 px wide (the game's box.grow(14)), rounded corners, baked soft drop shadow. Texture pixel size = grid px + 64: 1023x886 (classic), 1024x864 (compact), 1027x813 (advanced). Built at `ppc` px per cell = 137 / 160 / 107; draw at `box.position - (32, 32)` with scale `cs / ppc` (about 1.0).
- Themes = C4Data.THEMES: classicBlue (glossy blue plastic), woodenDeluxe, neonGrid (glowing violet rims), metallicChampionship (brushed steel), candyArcade (glossy pink).
- `back_<classic|compact|advanced>.png` RGB, 959x822 / 960x800 / 963x749, exactly the playfield (no frame): neutral grey cavity with vignette. Draw at `box.position`, scale `cs / ppc`, and tint with `modulate` = the theme's grid colour (e.g. #0C2B7A) so it reads as the dark cavity; neonGrid: #05030F.
- Memory: plate ~3.5 MB + back ~2.4 MB (RGB8) uncompressed.

## Discs (`pieces/<style>_<theme>_<p1|p2>.png`, 256x256, anchor (128,128) = hole centre, draw size `2.4 * r`)
Styles = C4Data.STYLES: classicSolid (glossy plastic with ring detail), metallicCoin (reeded metal coin), neonRing (glowing ring, no body), woodenToken (turned wood), crystalDisc (faceted glass), championshipMedal (metal medal with a star). Colours are the theme's p1 / p2 (classicBlue: p1 yellow, p2 red). 60 files. Viewed face-on (no tilt).

## fx
- `fx/disc_win_glow.png` 256x256 white alpha ring, same canvas as a disc (tint accent; pulse the alpha).
- `fx/hole_ao.png` 256x256 black alpha: ambient occlusion at the hole rim (canvas = hole diameter; draw over the disc inside each hole at size 0.8 cs).
- `fx/disc_shadow.png` 256x256 black alpha soft shadow for falling discs (draw at disc size).
- `fx/column_hover.png` 128x512 white alpha column preview band (stretch to column width x board height).
- `fx/winline.png` 256x64 nine-patch (margin 32): win line, white alpha, tint accent.
