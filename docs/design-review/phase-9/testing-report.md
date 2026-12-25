# Testing report

Final run: `npx tsc --noEmit` clean; `npx eslint src __tests__` 0 errors (214 warnings, mostly pre-existing style rules); `npx jest` 48 suites, 895 tests passing.
New tests: chess rules incl. perft (start 20/400/8902/197281, Kiwipete, positions 3–5), FEN/SAN/PGN, all draw/termination rules, clock; chess AI (mate in 1/2, hanging pieces, cancellation, determinism, legality at every level); checkers rules for both variants (mandatory/multi/max capture, flying kings, promotion timing, draws), checkers AI; board projection round trips (top/perspective, 8/10, flipped); screen tests that drive real touch events (tap, rapid taps, drag, drag-cancel, promotion incl. underpromotion, pause/resume, resign, result, onFinish payload, save/restore, corrupted save, lessons, unmount during search).
Android: `assembleDebug` succeeded; app run on the emulator with Metro; chess and checkers played by tapping (a move, a computer reply), both camera modes, 10×10, 11 theme/piece combinations captured.
iOS: simulator `xcodebuild` build succeeded; the app was not launched on iOS.
Not tested: physical devices; real multi-touch; time-control UI on the emulator; drag on the emulator; practice tools (hint/undo) on the emulator; the setup screen path for the new options and Quick Start memory; backgrounding on a device; TalkBack; tablet layouts; real frame-rate measurement.
