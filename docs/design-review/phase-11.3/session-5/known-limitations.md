# Known limitations and blockers (Phase 11.3.3)

## Blockers for a release sign-off
1. **No physical Android device was available.** Real two-thumb multi-touch, touch latency, thermals and low-end performance are untested. A manual checklist is in `multi-touch-report.md`.
2. **Emulator cannot inject multi-touch** (adb `input` is single-pointer; raw `sendevent` and `adb emu event send` attempts did not register). Multi-touch is covered only by engine-level synthetic events.

## Other limitations
- Five in a Row pinch zoom: limits, centring and no-stray-stone behaviour are covered by scene tests with two-finger events; it was not run with real fingers.
- Penalty: goal, miss and human-goalkeeper save were captured on the emulator; a frame of the computer keeper saving a human shot was not. The aim preview matches the real physics in unit tests; adb swipes cannot judge feel.
- Performance numbers are emulator-only (host GPU). Snake Battle has the most draw calls (about 200-223) and ran at 32 and 38 fps on two loaded runs before a clean 60 fps run; treat it as the first candidate for a low-end device check.
- Audio is generated and not listened to.
- Quick Tap states captured: WAIT, false start (top and bottom pad), next-round WAIT. Idle, win and restart states were exercised by tests and the result card elsewhere, not re-captured as Quick Tap frames.
- Small hint text (Dots and Boxes, Naval placement, Chess captured-piece labels) remains small.
- The debug-only Chess FEN hook and `firstHole` Mini Golf argument exist for test positions only (guarded by `OS.is_debug_build()`).
