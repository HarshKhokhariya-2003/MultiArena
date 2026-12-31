# Air Hockey
**Before:** flat vector table (two colour halves with a gold star), circles for mallets and puck; per-frame drawing of ~400 primitives (air-hole grid).
**New art (Blender, `art-src/blender/airhockey_assets.py` + `airhockey_post.py`):** cabinet with chamfered playfield and goal recesses, glossy field, air holes, markings, sheen (4 themes: Arcade, Neon, Galaxy, Gold); mallets with rubber bumper, groove, stem and domed knob (8); pucks with ring and dot (4); soft shadow.
**UI:** compact score plates (safe-area aware, rotated for the top player in two-player), "GOAL!" pop in the scorer's colour. Room behind the table is a cached layer (gradient, spotlight pool, wall lines, stars for Galaxy).
**Feel:** speed-dependent puck: no streak below 22% of max speed, echo discs + stretched streak above; existing hit rings, sparks and shake kept.
**Controls:** direct touch unchanged (no on-screen controls in this game). Sprites sized to collision: mallet radius 27 units = 100 px of the 256 px sprite, puck 13 units = 50 px of 128.
**Tests:** `air` filter 19 tests, 0 failed. Rules, collision geometry and engine untouched.
**Emulator (Pixel 9 Pro AVD, host-GPU mode, debug build, Medium quality):** 59.9 fps average, p95 16.8 ms, worst frame 32 ms, 1 of 725 frames over 20 ms, peak 76 draw calls. Baseline for this exact game on the same session was not captured (the previous-code build was not installed), so there is no measured before/after for fps.
**Screenshots/recording:** `screenshots/airhockey-*.png`, `recordings/airhockey-gameplay.mp4`, `before-after/air_hockey.png` (desktop renders of old vs new code).
**Remaining:** Table selector in setup is still a text row ("Table > Arcade"); no visual theme picker yet. Sounds unchanged (not listened to). Low/High quality only changes trail/sparks as before. Two-finger simultaneous play not tested on hardware.
