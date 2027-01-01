# Multi-touch testing report (Phase 11.3.3)

## Status in one line
**Physical-device multi-touch: NOT performed (no physical Android device was connected).** Emulator hardware-level two-finger injection: NOT achieved (see below). Engine-level two-finger tests: done and passing.

## What was actually run
1. **Automated, engine level** (`tests/unit/test_multitouch_scenes.gd`, real game scenes in local mode, synthetic `InputEventScreenTouch/Drag` with two finger indexes through each scene's own `_input`):
   - 14 two-thumb games checked from each game's own touch zones: Ping Pong, Air Hockey, Spinner Battle, Sumo Battle, Sword Duel, Snake Battle, Racing Cars, Hungry Hippos, Tug of War, Quick Tap, Triple Match, Number Clash, Penalty Shootout, Basketball.
   - Per game: two simultaneous touches tracked; each finger owned by its own player/control; dragging one finger leaves the other finger's ownership unchanged; lifting one finger keeps the other held; lifting both leaves no touch held (no stuck controls).
   - Line Them Up is turn-based (only the current player's zone is active), so it is excluded by design and says so in the test output.
   - Quick Tap Speed: both players' simultaneous taps are both counted.
   - `tests/unit/test_touch_router.gd` (existing): simultaneous touches, ownership surviving zone crossing, release/cancel, per-player limits.
   - Five in a Row: pinch with two fingers never places a stone when the fingers lift; one-finger drag pans without placing.
2. **Emulator, hardware-style injection: attempted, not usable.** `adb shell input` is single-pointer. Raw `sendevent` to the virtio multi-touch devices and `adb emu event send` multi-touch batches were tried against Quick Tap Speed; the game registered no taps, so those attempts prove nothing and are not counted as a pass.
3. **Emulator single-finger checks** (adb): pause/resume, background/foreground 8 cycles, drag/tap in all 27 games' first screens.

## Fixed during this check
Top player's mirrored controls collided with the pause button (top-left) in Racing Cars (gas pedal), Snake Battle (boost), Sword Duel (parry/dodge) and Sumo Battle (guard). Controls were moved clear of the pause button; `tests/unit/test_pause_clearance.gd` guards it. The earlier Session-4 control review wrongly said "no overlaps"; this corrects it.

## Not covered (needs a person with a real device)
Manual checklist, two people, one phone, portrait:
1. Quick Tap Speed: both players hammer their pads at the same time for 10 s. Both counters rise steadily; neither pad freezes.
2. Quick Tap Duel: both tap on GO within the same moment; the faster tap wins; releasing and re-tapping works.
3. Air Hockey: both drag their mallets at the same time, one lifts, the other keeps moving; mallets do not jump.
4. Ping Pong / Spinner / Sumo / Sword / Snake / Racing: one thumb on the stick and the other thumb on a button on the same side; then both players at once. No stuck stick or button after lifting; the pause button never fires from a control tap.
5. Hungry Hippos and Tug of War: both players tap rapidly; counts are independent.
6. Swipe a system gesture (back/home edge swipe) from the screen edge while a control is held; the game should pause or ignore, not stick.
7. Multi-touch with three or more fingers on one side: extra fingers should be ignored, not break the game.
Record device model, Android version, and result per line.
