# Performance report (Phase 11.3.3)

## Conditions (read first)
- **Android emulator (Pixel_9_Pro AVD, host GPU), debug build. No physical device and no low-end hardware were available.** Numbers show relative behaviour only; they are not predictions for older phones.
- Probe: `autoload/perf_probe.gd` 1-second samples (first two discarded) via `tools/play_perf.sh`; scripted adb taps/swipes in vs-computer mode.
- adb input spawns processes on the same Mac as the emulator. A first pass with a heavier "background swipe" script lowered several games' fps (Racing 36.7, Air Hockey 46, Sword Duel 45, Snake 32). Re-running the same games with the lighter script gave the table below. The heavy-script numbers are not representative, but they show these four are the most sensitive to host load.

## Results (lighter script, 21-26 one-second samples each)
| Game | avg fps | avg p95 frame | worst frame | frames >20 ms | peak draw calls | texture MB |
|---|---|---|---|---|---|---|
| Ping Pong (control) | 58.9 | 19.1 ms | 57 ms | 25 / 1303 | 50 | 104 |
| Air Hockey | 58.5 | 19.8 ms | 58 ms | 43 / 1358 | 81 | 85 |
| Sword Duel | 59.5 | 17.6 ms | 33 ms | 16 / 1314 | 76 | 124 |
| Racing Cars | 59.0 | 18.6 ms | 147 ms | 21 / 1304 | 111 | 111 |
Other games, first pass (heavier script): Mini Golf 59.0 fps (worst 75 ms), Spinner Battle 58.8 (131 ms), Penalty Shootout 59.9 (28 ms), Pool 60.0 (19 ms), Sumo Battle 59.7 (51 ms), Basketball 59.0 (131 ms).
Snake Battle: three runs gave 32.1, 37.6 and then a steady 60.0 fps (p95 16.7 ms, worst 80 ms in the first second, peak draw calls about 200-223). The two low runs coincided with host load; one run was clean. Treat Snake Battle as the game with the most draw calls and the highest risk on weak GPUs.
Worst single frames of 130-150 ms (Racing, Spinner, Basketball) appear once per run, at game start / first draw of a heavy layer; they are not sustained.

## Stability and memory
- Background/foreground: 8 cycles (Home key, relaunch) in Mini Golf. Process PSS 184.6 MB at start, 188.4 MB after the first cycle, then flat at 188.6-188.9 MB through cycle 8. The pause overlay appears on return as designed. No `SCRIPT ERROR`, `FATAL EXCEPTION` or ANR in logcat.
- Repeated launches (`tests/unit/test_game_cycles.gd`): 8 heavy games warmed once, then 24 more launches and closes. Object count, node count and orphan nodes did not grow beyond the test limits.
- Repeated setup open/close (`tests/unit/test_setup_lifecycle.gd`): 30 cycles plus immediate-free cases; no freed-node access, no growth.
- Texture memory per game 81-132 MB (app-wide figure from the probe).

## Not measured
Input latency in milliseconds (no instrumented touch-to-screen measurement), thermal throttling, battery, CPU %, low-end GPU behaviour, scene-transition timing beyond the worst-frame figures above, memory on a physical device. No optimisation was made this phase; none of the measured games showed a sustained problem on a clean run.
