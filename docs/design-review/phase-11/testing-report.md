# Phase 11 — testing report

## Automated (run in this session, final state)
* `npx tsc --noEmit`: clean. `npx eslint src __tests__`: 0 errors (warnings only: inline styles, bitwise, `void`).
* `npx jest`: **76 suites, 1333 tests, all passing** (about 196 s).
  * Memory Match (8 suites, 79+ tests): board generation (exactly two per identity), seeded shuffle, select/resolve lock, turn rules, scoring, draw, Time Attack, Limited Moves, Preview, pausable clock, save/restore validation, AI memory and hidden-information tests, 30 challenges, board layout math, art structure (8 collections × ≥18 faces, unique ids, every face and environment draws), screen smoke tests.
  * Rock Paper Scissors (7 suites, 118 tests): all 9 standard and 25 advanced outcomes, draws, lock immutability, simultaneous reveal, best-of 3/5/7/11 and Endless, duplicate-resolution prevention, selection timeout, AI independence from the current choice and statistical checks, option parsing, save validation, art model, screen (private mode hides choices).
  * Quick Tap (7 suites, 101 tests): timer calibration, false starts (3 rules), held touch, duplicate/simultaneous pointers, ties, delay randomisation, Speed Tap counting, target generation/hits/expiry, accuracy, combos, precision judgements, AI delay ranges, pause voiding, timer cleanup, record validation, 40 challenges, screen smoke tests.
  * Registry and navigation tests updated for 19 playable games (8 not): selectors, Phase 4–10 integration tests; Naval Battle and Dots and Boxes replaced Memory Match and Quick Tap as the "unbuilt" examples.
* Phase 11 sound generation is deterministic (the existing WAVs did not change).

## Emulator (Pixel 9 Pro, debug build), through the real app UI
* Memory Match: default 4×4 setup, two flips and the computer's turn, Expert 6×6 Ocean on the Neon table (temporary default edit, reverted), two faces on that board.
* Rock Paper Scissors: single player round (draw), two-player private-turn flow with pass screen and a decided round.
* Quick Tap: duel against the computer, WAIT → GO, a false start, the result sheet, plus input probe numbers.

**Not exercised on the emulator**: Time Attack, Limited Moves, Preview and the 30-level ladder; every card collection and table except Animals/Wood and Ocean/Neon; RPS advanced mode, opposing-sides layout, other hand sets and arenas, selection timer, rules chart; Quick Tap Speed Tap, Target Rush, Color Reflex, Precision Tap, the solo challenge picker and the other environments; pause/background flows; small-screen and tablet layouts; low-graphics mode. They are covered only by jest. Multi-touch could not be simulated.

## Recordings
`memory-match/recordings/memory-flip.mp4`, `rock-paper-scissors/recordings/rps-round.mp4`, `quick-tap/recordings/quick-tap-duel.mp4` were captured with `screenrecord` (720×1280). **I could not play or decode video here, so none has been watched.**

## Builds
Android `./gradlew assembleDebug`: BUILD SUCCESSFUL (incremental). iOS simulator `xcodebuild … CODE_SIGNING_ALLOWED=NO`: BUILD SUCCEEDED (incremental). The JavaScript is bundled by Metro in debug builds, so these builds do not compile the new game code. No release build, physical device or iOS run.
