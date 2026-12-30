# Performance report (Phase 11.2.1)

**All numbers come from the Android emulator (AVD Pixel_9_Pro, Android, 4 GB RAM, GPU = Apple M4 through the emulator's ANGLE/Vulkan translator, Compatibility renderer, debug APK).** They are not physical-device numbers. No physical device was available. The emulator forwards every GL call through a translator, so scenes with many separate draw operations are slower here than they should be on a phone, and fill-rate behaves differently. Use these numbers to compare scenes with each other and before/after, not to promise a frame rate on any phone.

## Method
- `autoload/perf_probe.gd` (inactive unless `user://perf_on` exists) prints one `PERF` line per second: fps, frame-time percentiles, frames over 20 ms and 33 ms, Godot monitors (static memory, texture memory, draw calls, nodes).
- `tools/perf_session.sh` drives a fixed adb session: launch, home, collection with scrolling, three benchmark games including two pause-menu restarts each, then `dumpsys meminfo` and `top`.
- Raw data: `perf-raw.log`, `perf-table.md`, `perf-raw-meminfo.txt`, `perf-raw-top.txt`.
- Godot only redraws when something changed, so a quiet screen reports a steady 60 fps while a moving one reports its real cost.

## Final results (last session, after optimisation)
| scene | seconds | avg fps | p50 ms | p95 ms | worst p99 ms | worst frame ms | frames >20 ms | frames >33 ms | texture MB (peak) | draw calls (peak) |
|---|---|---|---|---|---|---|---|---|---|---|
| splash.tscn | 6 | 54.4 | 16.75 | 23.63 | 83.3 | 83.3 | 74 | 6 | 31.7 | 60 |
| home.tscn | 32 | 51.0 | 19.34 | 21.57 | 115.3 | 115.3 | 312 | 4 | 97.7 | 129 |
| collection.tscn | 18 | 55.8 | 17.76 | 19.88 | 131.4 | 131.4 | 155 | 4 | 89.0 | 185 |
| setup.tscn | 9 | 58.4 | 16.67 | 19.07 | 80.2 | 80.2 | 9 | 6 | 92.7 | 55 |
| ping_pong_game.tscn | 42 | 59.6 | 16.67 | 17.11 | 72.6 | 72.6 | 17 | 3 | 113.2 | 67 |
| sumo_battle_game.tscn | 20 | 58.1 | 16.95 | 18.44 | 133.3 | 133.3 | 19 | 2 | 140.6 | 76 |
| pool_game.tscn | 34 | 54.3 | 18.39 | 20.11 | 74.2 | 74.2 | 642 | 4 | 108.7 | 96 |

Godot static memory over the whole session: min 51.3 MB, max 102.4 MB.

Whole app after the session: PSS 210 MB, RSS 325 MB (`perf-raw-meminfo.txt`). Godot static memory stayed between 51 and 102 MB over the session including six match restarts. Static memory stepped up once per game (about 5 to 10 MB when the game's assets loaded) and then stayed flat while restarting, so no growth per restart was seen in this short test. A longer soak test (dozens of restarts) was not run.

## What the profiling found and what was changed
| Finding | Evidence | Change | Result |
|---|---|---|---|
| Sumo ran at 38 fps | removing only the control drawing gave a flat 60 fps | each button, joystick base/thumb and the spin dial is painted once into a cached texture (`ControlArt._skin`, SubViewport UPDATE_ONCE); only the cooldown sweep and thumb position stay live | Sumo 38 fps to 58 fps, p50 25.7 ms to 17 ms |
| Pool rolling about 42 fps | per-frame mini-ball primitives, redraw of a still table | mini balls are one textured quad each; the table redraws about 5 times a second when nothing moves | quiet 60 fps, rolling around 54 to 60 fps |
| Collection frames up to 107 ms | 27 `clip_children` cards use off-screen buffers | `ThumbCard` is one textured rounded polygon, no mask buffer | worst spike 107 ms to 58 ms in the same scroll test (later runs 131 ms on one scroll; see remaining issues) |
| Shell backdrop about 60 draw commands per frame | code review | static backdrop is rendered once into a texture (`Backdrop`) | one quad per frame |
| Home fan animation | reduce-motion on gave 60 fps, motion on about 50 | crest pulse changed to a short pulse every 4.5 s | home still about 50 fps while animating; unresolved |

## Remaining issues (honest)
- Home and collection run at about 50 to 55 fps on this emulator while animating or scrolling. The cause was not isolated.
- Collection scroll still has single frames over 100 ms (first-scroll texture uploads of 27 thumbnails at 640x480 with mipmaps; texture memory peaks near 100 MB). Smaller thumbnail textures or lazy loading would help; not done.
- Pool while many balls roll is the busiest game (96 draw calls, 16 shaded sphere nodes).
- During this profiling a second, older game (Chess) opened by accident and measured **17 fps with 446 draw calls** on the emulator. It was not touched in this phase. This is a strong warning for the remaining 24 games: each needs a draw-call pass (cache static boards, backgrounds and controls the same way) as part of its redesign.
- Physics time per frame was 0.1 to 0.8 ms in Ping Pong and Pool, and 11 ms in single frames during Pool shots (the 240 Hz simulation). The monitor named `proc_ms` in the log is Godot's process-time monitor and reads higher than the frame time; it is kept in the raw log but not used for conclusions.
- Not measured: startup to first interactive frame on a cold install beyond what the log shows (splash 2.2 s by design plus load), input latency (no instrumentation, only felt through scripted swipes), battery, thermals, Low / Medium / High quality comparison (only Medium was profiled), CPU usage per game (a single `top` snapshot exists, not a time series).
