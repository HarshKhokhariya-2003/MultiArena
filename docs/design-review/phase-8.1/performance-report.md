# Phase 8.1 performance report

**Device:** Android emulator Pixel_9_Pro (software-assisted GPU, debug build, Metro attached), 1280x2856. **No physical device was tested**, so these numbers say little about real phones and are not FPS claims.

Method: for each game, start a single-player match, `adb shell dumpsys gfxinfo com.multiarena reset`, wait 12 s (Racing: hold Gas for 9 s), read `gfxinfo` and `meminfo`. One run per game.

| Game | Frames | Janky | p50 / p90 / p99 frame ms | PSS |
|---|---|---|---|---|
| Ping Pong | 650 | 11.2% | 21 / 27 / 31 | 647 MB |
| Spinner Battle | 688 | 4.7% | 16 / 17 / 18 | 714 MB |
| Snake Battle | 716 | 0.7% | 21 / 25 / 32 | 692 MB |
| Racing Cars (idle car) | 251 | 96.4% | 18 / 34 / 36 | 719 MB |
| Racing Cars (driving, after swapping the blurred car shadow for a flat one) | 296 | 89.5% | 16 / 21 / n/a | n/a |

Not measured: Air Hockey, Sumo, Sword Duel, Penalty, Basketball, board games.

## Findings
- Racing Cars is the heaviest game on the emulator (about 25 fps with the car moving). Swapping the per-car blurred shadow for a flat one gave a small gain only; the large cached track picture and scenery are the likely remaining cost. **Not fixed.**
- The Ping Pong and Snake "legacy janky" counts are high because the emulator misses 16.7 ms deadlines by a few ms; the modern janky percentages are the better figure.
- Memory is about 650-720 MB PSS in a debug build.

## What was done for performance
- Static scenery (tables, arenas, courts, pitches, boards) is recorded once into cached pictures keyed by theme and quality.
- Paints, gradients and blur filters are cached in `Gfx`.
- Particles are bounded by the quality profile; quality level only changes visuals, never gameplay.
- No FPS number is claimed for any device.
