# Sword Duel
**Before:** ellipses and circles for bodies, drawn sword line, flat tiled floor.
**New art (agent, reviewed by me; `art-src/blender/sword2_*.py`):** one chunky knight (helmet, pauldrons, tabard, cape, buckler, sword) in coral (P1) and blue (P2), headings front/frontright/right/backright/back (left mirrored), animations idle, walk, attack, heavy, block, dodge, hit, guardbreak, victory, defeat (430 frames, 10.9 MB RGBA); contact shadow, sword-trail crescent, block spark strip, dust; 4 arena floors (courtyard, bamboo, desert, moonlight).
**Synchronisation:** attack/heavy/block/dodge frames are chosen from the engine's own timers (windup, active, recovery, block time, dodge time), so the animation and the hit window are the same clock. The combat engine is untouched. There is no run animation because the game has no run state.
**In game:** per-character tint (12% toward the character colour) is the only visual difference between the six fighters; shadow sprite; trail tinted by player and flipped with the swing direction; guard-break stars; perfect-block arc; afterimages while dodging.
**Controls:** ControlArt joystick, attack (heavy-charge ring), guard and dodge with cooldown.
**Tests:** `sword` 20/20 pass.
**Emulator:** 59.5 fps average, p95 17.8 ms, worst 50 ms, 4/718 frames over 20 ms, peak 89 draw calls; whole-app texture memory 218 MB (sprites are the largest addition; a per-arena unload would help).
**Limits:** six fighters share one body (stats differ, look barely); sword is in the right hand so mirrored headings show it in the left; sprite scale 1.1 units per px chosen by eye; arena image is stretched 1.4% in one axis; the red inset line is part of the rendered floor art; sounds unchanged and unheard.
