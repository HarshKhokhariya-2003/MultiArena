# casual2 / memory_match (original, Blender-rendered cards; Pillow-procedural icons, backgrounds, effects)

Licence: original. Card bodies are Blender (Cycles) renders of a glossy bevelled plastic slab; the printed card-back artwork and the face icons are Pillow-procedural (the icon shapes are the game's own shape lists from `games/memory_match/mm_faces.gd`, re-rendered at 4x supersampling); table backgrounds, 9-slice panels and glow/sparkle sprites are Pillow/NumPy-procedural. No third-party assets.
Sources: `art-src/blender/casual2_mm_tex.py` (card back / blank textures), `casual2_mm_cards.py` (Blender -b), `casual2_mm_faces.py` (icons), `casual2_mm_post.py` (packing, shadow, glow), `casual2_bg.py` (backgrounds + panels).
Options covered exactly: collections `MmFaces.COLLECTIONS` = animals, fresh, space, vehicles (18 faces each, 72 total); tables `MmEnv.ENVS` = wood, marble, room, station, island, neon.

## Card body (all RGBA, transparent corners)
Design size 300 x 390 (ratio 1.30; the card is 3.0 x 3.9 Blender units rendered at 100 px per unit, corner radius 36 px, 16 px thick). The game's card rects vary (width <= 300, height 1.15 to 1.45 x width): scale the sprite to the card rect (non-uniform scale up to ~12 % is fine; for very tall cards crop-fit or use `card_back_*` with a 9-slice of 96 px).
- `card_back_<coll>.png` 300x390: the card back for each collection (colours = `back_a`/`back_b` of the collection, medallion with a paw / sprout / ringed planet / wheel, lattice, keylines). Glossy, bevelled, baked rim highlight.
- `card_blank.png` 300x390: cream card front with a faint inset frame and corner pips, no icon. Draw the face icon centred on it.
- `card_shadow.png` 360x450: soft black drop shadow; card sits in the centre (30 px margin each side). Draw offset by (0, 8) px.
- `card_edge.png` 24x390: card seen exactly edge-on (cream plastic edge). Draw at the card centre while the flip is near 90 degrees (width 12-24 px).
- Flip helper strips (5 frames of 300x390, frame i at x = i * 300): `flip_back_<coll>.png` and `flip_blank.png`, rotation about the vertical axis of 0, 20, 40, 60, 80 degrees, long-lens perspective (the near edge is a little larger), card centred in each frame so the pivot is the frame centre. Back frames are used for flip angle 0-90 (back showing), blank frames for angle 90-180 played in reverse (80, 60, 40, 20, 0) with the face icon scaled in x by cos(angle) on top. Frames are optional: scaling `card_*` in x plus `card_edge.png` gives the same effect more cheaply.
- Light comes from the upper left; the frames are lit that way, so draw them unrotated (no Godot rotation).

## Faces
`faces_<coll>.png` 1152x576: 6 columns x 3 rows of 192x192 cells, row-major in the same order as `MmFaces.COLLECTIONS[coll]["faces"]` (index i -> x = (i % 6) * 192, y = (i / 6) * 192). Each icon has the game's dark outline (2B1B3A), fills the central 93 % of the cell and has a soft baked contact shadow (about 3 px down). Transparent background. On a 300 px wide card draw the cell at about 250 px; on small cards (6 columns, ~150 px cards) 125 px (the cell is then minified 1.5x, fine).

## Effects
- `glow_match.png` 420x510: white soft glow ring around a card (card in the centre, 60 px margin). Tint with `modulate` (gold, or the player colour). Pulse alpha/scale 1.0-1.06.
- `rim_match.png` 300x390: thin crisp white rounded rim on the card edge (tint). Replaces the game's matched edge colour.
- `fx_sparkle.png` 96x96: four-point sparkle (warm white), spawn 6-10 around a matched pair, scale 0.3-1.2, fade.

## Tables (select with the `env` option)
- `bg_<env>.png` 540x1200 opaque (9:20, stretch 2x to 1080x2400/2409): wood planks with grain and joints, marble veining, cosy-room striped wallpaper, space-station panels with lights, island water with caustics, neon synth grid.
- `panel_<env>.png` 256x256 RGBA nine-patch (slice margin 84 px; the outer 22 px of transparent margin hold the drop shadow): felt/steel play-field plate in the env's `panel` colour with a bevelled rim and top sheen. Use under the card grid (`_panel` rect in `mm_scene.gd`, grown by the shadow margin).

## Memory
On disk 5.9 MB. Loaded for one session: 1 background 2.6 MB + 1 faces atlas 2.6 MB + 1 back, blank, shadow ~1.3 MB + optional flip strips 2.3 MB each (back, blank) = ~9 MB (13 MB with both flip strips) uncompressed RGBA. Enable VRAM compression on `bg_*` and `faces_*` if needed.

## Caveats
Not run in Godot (no import files were generated; Godot creates the `.import` files on first open). The matched/dim look of the old code (`dim`) is not baked: darken with `modulate`.
