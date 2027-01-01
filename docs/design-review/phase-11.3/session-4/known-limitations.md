# Known limitations (Phase 11.3.2)

- All verification was on the Android emulator (Pixel 9 Pro AVD, debug build). No physical device; no hardware multi-touch; no landscape.
- Five in a Row pinch-zoom was not exercised through adb (taps and pan only lightly). Zoom/pan not signed off.
- Nested horizontal card rows inside the vertically scrolling setup page: the axis lock in `TouchScroll` is covered by logic but drag-gesture feel was only checked with adb swipes.
- Quick Tap: the reported faint dark patch was not reproduced; false-start frame shows duplicated "FALSE START" text (cosmetic, left alone to protect timing).
- Penalty: save and miss outcomes were not captured as emulator frames; trajectory is unit-tested against the real physics.
- Chess: frame/clock/promotion sprite art is not wired; end screen after checkmate not separately inspected.
- Setup previews: arenas for Spinner/Sumo and fighter bodies are palette cards over single art; Mini Golf previews are static renders (regenerate with `tools/gen_golf_previews.gd` if courses change).
- Sounds are generated and not listened to.
- Everything is uncommitted by instruction.
