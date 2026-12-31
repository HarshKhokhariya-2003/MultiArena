# Spinner Battle
**Before:** coloured discs with blade polygons, concentric circles for the arena.
**New art (agent-produced, reviewed by me; `art-src/blender/spinner_*.py`):** six tops (striker 3 swept blades, guardian 8 lugs, cyclone 5 fans, titan 4 blocks, phantom 6 dark spikes, balance 4 brass lugs) in P1 coral and P2 blue; brushed-steel stadium with raised wall and bolts; soft shadow, spark strip, impact flash. Shadow/sparks/flash were produced with Pillow, not Blender.
**In game:** top sprite rotates with the engine's spin (a faint trailing copy at high spin reads as blur), precesses (visual-only offset) as energy falls below the sluggish threshold, shrinks on ring-out; arena tinted per existing arena id (classic, neon, ice, lava); static layer for background + arena (shake moves the layer, no redraw).
**Controls:** ControlArt joystick and boost button (cooldown sweep, active ring), energy chips unchanged, top chip clamped under the safe area.
**Tests:** `spinner` 13/13 pass; physics and balance untouched.
**Emulator:** 59.9 fps average, p95 16.8 ms, worst 32 ms, 1/729 frames over 20 ms, peak 80 draw calls, texture memory (whole app) 171 MB.
**Limits:** ice/lava/neon arenas are tints of one steel image, not separate artworks; no 12-degree tilt sprites; no per-arena atmosphere props; sound unchanged and not listened to.
