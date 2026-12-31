# Snake Battle
**Before:** each snake drawn from ~340 circle/line primitives in four passes per frame (shadow, outline, fill, pattern) plus procedural heads.
**New art (agent, reviewed by me; `art-src/blender/snake2_*.py`):** eight skins (head, tail, body strip each), four food types, five power-ups, five arenas with hedge/ice/neon/space frames, four obstacle sprites, props, sparkle/puff/streak effects (9 MB RGBA).
**Architecture:** one textured `Line2D` per snake (tile mode, width taper curve), a round-capped shadow line, an optional glow line while boosting, head and tail `Sprite2D` nodes, tongue flick as a child sprite. A snake of any length is a few draw calls instead of hundreds. Body strips were rotated 90 degrees (`snake2_bodyH_*.png`) because Line2D tiles along the texture's X axis.
**Layers:** static (room + arena, once), per-frame view (obstacles, food, power-ups), snake nodes, top layer (auras, sparkles, HUD, controls).
**Controls:** ControlArt joystick and boost with energy ring; HUD chips unchanged, top chip clamped below the safe area.
**Tests:** `snake` 23/23; smoke 27/27.
**Emulator:** 59.8 fps average, p95 16.9 ms, worst 34 ms, 2/726 frames over 20 ms, peak 213 draw calls (higher than other games: Line2D joints and many food items; still 60 fps here), whole-app texture memory 159 MB.
**Limits:** heads are a stylised slab shape with forward-looking eyes and no blink; arenas are 512 px (soft when enlarged); props are not placed (screen margin is small); arena image replaced the per-arena rim art, obstacles for the garden arena still use the old circle drawing; death does not yet play a body-segment break-up, only fade plus puff.
