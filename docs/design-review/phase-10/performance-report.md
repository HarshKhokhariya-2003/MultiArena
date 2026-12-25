# Phase 10 — performance report

Only numbers that were actually measured are listed. **No physical device was used**, so no real-device FPS exists.

## Simulation cost (Node on the development Mac, not a phone)

| Measurement | Result |
| --- | --- |
| Pool: 16-ball break, 1157 fixed steps (4.8 s of play) | 31.1 ms total, 26.9 µs per 1/240 s step |
| Golf: full-power stroke on a hole, 107 steps | 0.4 ms, 4.05 µs per step |
| Pool AI planning (mean / max) | Beginner 2/3 ms, Easy 4/5, Medium 4/4, Hard 70/269, Expert 71/264 |
| Golf AI planning (mean / max) | Beginner 6/17 ms, Easy 93/124, Medium 203/230, Hard 338/363, Expert 583/603 |

A phone is several times slower than this Mac, but the physics is roughly three orders of magnitude cheaper than one 16 ms frame, and AI planning is asynchronous (yields to the UI) and cancellable.

## Frame timing (Android emulator Pixel 9 Pro, debug JS build, `dumpsys gfxinfo`)

During a Pool break (231 frames): median frame 16 ms, 90th percentile 32 ms, 95th 32 ms, 99th 34 ms, 0 missed vsyncs, 2 slow-UI-thread frames; Android classified 170 of 231 frames (73.6 %) as janky under its strict criterion (the legacy criterion: 2, 0.9 %). The GPU percentiles reported by the emulator (4950 ms) are not meaningful and are ignored. The emulator renders in software and a debug build runs unoptimised JavaScript, so this is **not** evidence of 60 FPS on hardware; it only shows frames are mostly 16–32 ms in this environment. Golf frame timing was not measured separately.

## Design choices that bound cost

* Static layers (pool table, golf hole) are recorded once into a cached Skia picture and replayed; only balls, movers, cue / putter and guide are drawn each frame.
* Simulation runs at a fixed step inside the animation loop, decoupled from React state; React state changes only at stroke / turn boundaries.
* `graphicsQuality: low` drops stripes, texture noise, extra scenery and the sphere shader.
* Course geometry is data; only the current hole is rendered; previews render lazily on the course-select screen.
* Known cost: with the zoom camera following a rolling golf ball, the static layer is re-recorded when the view moves.

## Not measured

Real-device FPS, memory, battery, release-build frame times, Android release-build startup.
