# Performance report, Phase 11.3 (session 1)

## Conditions (read first)
- Android emulator, AVD Pixel_9_Pro, debug build, Medium quality. **No physical device.**
- This session the emulator would only boot reliably in `-gpu host` (Metal) mode; the ANGLE mode used for the Phase 11.2.1 numbers hung at boot. **The two sets of numbers are therefore not comparable.** The first host-GPU session after a crash-recovery boot also ran everything at ~34 fps (Ping Pong included) until the emulator was rebooted; the numbers below are from the healthy session, and Ping Pong (untouched) is the control: 59.9 fps.
- Measurement: `tools/game_perf.sh` (scripted adb taps/swipes, no screen recording running), 12-13 one-second probe samples, first two seconds discarded. Probe is `autoload/perf_probe.gd`.

## Shared: collection / home hitch (task section 3)
Finding from the Phase 11.2.1 raw log: the ~110-131 ms frame is the **first frame after opening the collection** (27 thumbnails loaded synchronously and 27 tiles built, each tile ~10 draw commands). It is not a scrolling hitch; scrolling itself ran at p50 17-21 ms.
Changes: (1) thumbnails are requested on worker threads during the splash (`ResourceLoader.load_threaded_request`); (2) each tile (thumbnail + shade + title plate + tag) is baked once into a cached texture (`GameTile.bake`), at most 2 bakes per frame and only for tiles near the screen, with the favourite heart still live; (3) rounded thumbnails already used one textured polygon (11.2.1).
Results (different GPU modes, so indicative only):
| | worst frame on opening | draw calls while on screen |
|---|---|---|
| Phase 11.2.1 log (ANGLE session) | 117-131 ms | 141-185 |
| Preload only, no baking (host GPU session) | 46 ms | not recorded |
| Preload + unbudgeted baking (host GPU) | 145 ms | 81-91 |
| **Final: preload + budgeted baking (3 runs, host GPU)** | **46, 47, 51 ms** | **86-96** |
So the preload removes the hitch and the bake halves draw calls; on this GPU mode fps was already 60 in every variant, so the scroll-time benefit of baking is not demonstrated here, only the draw-call reduction. Not done: scroll recording with frame times; texture memory is unchanged (thumbnails are 640x480; whole-app texture memory 136-218 MB depending on the game) and smaller or lazily loaded thumbnails remain an option.

## Batch A games
| Game | avg fps | p95 | worst frame | frames >20 ms | peak draw calls |
|---|---|---|---|---|---|
| Ping Pong (control, unchanged) | 59.9 | 16.8 | 32 ms | 1 / 726 | 55 |
| Air Hockey | 59.9 | 16.8 | 32 ms | 1 / 725 | 76 |
| Spinner Battle | 59.9 | 16.8 | 32 ms | 1 / 729 | 80 |
| Sword Duel | 59.5 | 17.8 | 50 ms | 4 / 718 | 89 |
| Snake Battle | 59.8 | 16.9 | 34 ms | 2 / 726 | 213 |
Baseline (before) numbers for the four games were **not captured** on this emulator session, so no before/after fps claim is made for them. What is documented is the architectural change (e.g. Snake: ~340 x 4 primitives per snake per frame -> a few textured nodes; Air Hockey: 400+ air-hole circles -> baked in the table sprite).
Not measured this session: CPU %, memory growth over repeated restarts, scene load time, Low/High quality per game, physics time. Texture memory is app-wide (peak 136-218 MB, highest with Sword Duel).
