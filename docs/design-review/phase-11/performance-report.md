# Phase 11 — performance report

Only measured numbers are listed. Device: Android emulator Pixel 9 Pro (software-assisted rendering), **debug** JavaScript build, run on a Mac. **No physical device, no release or profiling build, no iOS run.**

| Scenario | Frames | Median / p90 / p99 frame time | Android "janky" classification |
| --- | ---: | --- | --- |
| Memory Match, four card flips (11 s) | 102 | 16 / 17 / 19 ms | 94.1 % (Android's strict test) |
| Rock Paper Scissors, one full round (8 s) | 157 | 16 / 17 / 19 ms | 63.1 % |
| Quick Tap duel, five taps (12 s) | 190 | 16 / 32 / 34 ms | 95.8 % |
| Pool break (Phase 10, for comparison) | 231 | 16 / 32 / 34 ms | 73.6 % |

The frame-time percentiles show frames mostly near 16–19 ms in two of the games and 16–34 ms in Quick Tap, but the emulator's "janky" percentage is high in every case, so this is not evidence of a steady 60 FPS, and it does not say how a phone behaves.

Input timing for Quick Tap is in `quick-tap/input-performance.md` (handler mean 0.13 ms; event-to-handler mean 5.6 ms, 7 samples).

AI planning in jest (Node, development Mac): Memory AI decisions are instantaneous (the delay is the artificial thinking time); RPS decisions are a few microseconds over a short history. Not measured: CPU and memory use, asset loading time, game start-up time, real-device FPS. Static art (table, arena, cards at rest) is cached in Skia pictures and only moving parts redraw; the animation loops stop when idle (by design and by the authors' tests, not by a profiler).
