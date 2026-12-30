# Thumbnail review (Phase 11.2.1)

All 27 thumbnails in `multiarena-godot/assets/thumbs/` were viewed at full size and contact-sheet size, and the five weak ones at 160x120. Scores 1-5 (5 best). Harsh grading: no reference piece scores 5 overall.

Redone this phase: racingCars, penaltyShootout, rockPaperScissors, tugOfWar, swordDuel (Blender 3D + Pillow grade; sources `art-src/blender/thumbs2_*.py`), plus sumoBattle (initially scored 3 for flat stiff vector figures) re-rendered the same way.

| id | Art | Recog | Comp | Light | Colour | 160px | Avg | Note |
|---|---|---|---|---|---|---|---|---|
| airHockey | 4 | 5 | 4 | 4 | 4 | 5 | 4.3 | Clean table and glowing strikers; reads instantly. |
| barrierBattle | 3 | 4 | 3 | 3 | 3 | 3 | 3.2 | Low-contrast stone board; walls and pawns get lost at small size. |
| basketball | 4 | 5 | 4 | 4 | 4 | 4 | 4.2 | Good bokeh arena; ball and hoop clear. |
| checkers | 4 | 5 | 4 | 4 | 4 | 4 | 4.2 | Warm board, readable pieces; slightly busy squares. |
| chess | 4 | 5 | 4 | 4 | 4 | 4 | 4.2 | Strong knight silhouette; board perspective reads well. |
| connectFour | 4 | 5 | 5 | 4 | 5 | 5 | 4.7 | Iconic grid, strong colour. |
| dotsAndBoxes | 4 | 5 | 4 | 4 | 4 | 4 | 4.2 | Paper and pencils work; dots tiny at 160px. |
| fiveInARow | 4 | 4 | 4 | 4 | 4 | 4 | 4.0 | Nice wood board; stones fine. |
| hungryHippos | 4 | 5 | 4 | 4 | 5 | 4 | 4.3 | Characterful; bold colours. |
| lineThemUp | 4 | 4 | 4 | 4 | 4 | 4 | 4.0 | Readable grid with glow row. |
| memoryMatch | 4 | 5 | 4 | 4 | 4 | 4 | 4.2 | Cards clear; centred fan. |
| miniGolf | 4 | 5 | 4 | 4 | 4 | 4 | 4.2 | Cute course with windmill; bright and legible. |
| navalBattle | 3 | 4 | 3 | 3 | 3 | 3 | 3.2 | Ships a little flat/pale on a busy sea texture. |
| numberClash | 4 | 4 | 4 | 4 | 4 | 4 | 4.0 | Tiles readable; centre badge small. |
| penaltyShootout | 4 | 5 | 4 | 4 | 4 | 4 | 4.2 | NEW 3D Blender: night stadium, diving keeper, ball; keeper small at 160px. |
| pingPong | 4 | 5 | 4 | 4 | 4 | 4 | 4.2 | Reference-quality; ball small. |
| pool | 4 | 5 | 4 | 4 | 4 | 4 | 4.2 | Reference-quality felt, balls and cue. |
| quickTap | 3 | 4 | 4 | 3 | 4 | 4 | 3.7 | Good buttons, but finger is crude and flat; acceptable, flagged. |
| racingCars | 4 | 5 | 4 | 4 | 4 | 4 | 4.2 | NEW 3D Blender: two open-wheelers on kerbed track; blobby sidepods, mild motion hint. |
| rockPaperScissors | 4 | 5 | 5 | 4 | 4 | 5 | 4.5 | NEW 3D Blender: fist, open hand, V with coral/green/blue sleeves; joints slightly sausage-like. |
| snakeBattle | 4 | 5 | 4 | 4 | 4 | 5 | 4.3 | Reference-quality. |
| spinnerBattle | 4 | 4 | 4 | 4 | 4 | 4 | 4.0 | Clear spark clash; slightly dark. |
| sumoBattle | 4 | 5 | 4 | 4 | 4 | 4 | 4.2 | RE-RENDERED in 3D (was flat vector, scored 3): chunky wrestlers on dohyo; lantern glows slightly flat. |
| swordDuel | 4 | 5 | 4 | 4 | 4 | 4 | 4.2 | NEW 3D Blender: crossing swords with spark burst in torch-lit arena; limbs a bit stiff/peg-like. |
| ticTacToe | 4 | 5 | 4 | 4 | 4 | 5 | 4.3 | Clean and instantly readable. |
| tripleMatch | 4 | 5 | 4 | 4 | 5 | 4 | 4.3 | Juicy fruit and gems. |
| tugOfWar | 4 | 5 | 4 | 3 | 4 | 4 | 4.0 | NEW 3D Blender: 1v1 strain on rope over mud marker; lighting a bit flat, faces small at 160px. |

## Remaining weak spots
- barrierBattle and navalBattle score about 3: low contrast/flat; averages 3.2 (just above the <=3 re-render threshold), so not re-rendered; candidates for a later pass.
- quickTap finger shape is crude.
- The six new 3D renders have a soft clay look that differs slightly from the 21 vector/illustrated thumbs; set is coherent in palette but not in technique.
- The new thumbs' Godot `.import` files were not touched; Godot will reimport the changed PNGs on next editor open.
