# Performance comparison

**Not measured in 11.4.** I did not run the `play_perf.sh` frame-time comparison before and after, so there is no before/after fps table and none is claimed. The 11.3.3 figures (emulator, host GPU: most games 59-60 fps; Snake Battle highest draw calls about 200-223) remain the last measurements (`phase-11.3/session-5/performance-report.md`).

Design notes relevant to performance (reasoning, not measurement):
- `ChamferBox` and `Hud.plate` use a handful of polygons per plate, no textures or shaders; the plates replace rounded-rectangle calls (`ArtLib.rr` composed several primitives each), so draw-call count per plate should be equal or lower.
- The round-button bezel is painted into the cached skin texture, so no per-frame cost.
- The results overlay redraws only while its animation or confetti runs (`queue_redraw` in the tween callback and `_process`, which stops when confetti ends).
- The splash now calls `load_threaded_get_status` for about 28 resources per frame during the splash only.
Physical-device performance is untested.
