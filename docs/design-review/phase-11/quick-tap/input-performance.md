# Quick Tap — input performance (measured)

Measured on the Pixel 9 Pro emulator with a debug JS build, using the dev-only probe in `InputProbe.ts` (touches were injected with `adb shell input tap`, ~7 recorded touch-downs in one Reaction Duel match):

| Metric | Result |
| --- | --- |
| Touch handler duration, mean / p95 / max | 0.13 ms / 0.55 ms / 0.55 ms |
| Event timestamp to handler entry, mean / p95 / max | 5.6 ms / 18.9 ms / 18.9 ms |
| Calibration offset (minimum observed) | 5.5 ms |
| Samples | 7 |

Seven samples are too few for a distribution and `adb input tap` is not a real finger. The handler cost shows no React state update in the path; the latency shows event delivery to JavaScript on the emulator, which differs from a phone. Frame timing during a duel (`dumpsys gfxinfo`, 190 frames): median 16 ms, p90 32 ms, p99 34 ms.

**Multi-touch**: genuine simultaneous two-player touches could not be produced with emulator automation (`adb input` injects one pointer at a time). The pointer-ownership logic is covered by unit tests with synthetic simultaneous events only.
Physical-device checklist: two people tap both pads at the same instant; a finger resting on a pad at GO must not count; five-finger Speed Tap; rotate the top player's view; background the app mid-round.
