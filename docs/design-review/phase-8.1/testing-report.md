# Phase 8.1 testing report

## Automated (run after the latest code changes)
- `tsc --noEmit`: clean.
- ESLint: 0 errors, 93 warnings (mostly `no-void`).
- Jest: 39 suites, 777 tests passed. Renderers are not covered because the Skia mock never runs `draw`.
- Android `./gradlew assembleDebug`: BUILD SUCCESSFUL.
- iOS simulator `xcodebuild` (Debug, no code signing): BUILD SUCCEEDED. The app was not launched on an iOS simulator.

## Emulator (Pixel_9_Pro, single player vs AI)
Screenshots in `before/` and `after/`. Each game was started and its gameplay screen inspected:
Ping Pong, Air Hockey, Spinner Battle, Sumo Battle, Sword Duel, Snake Battle, Racing Cars (driven with Gas held), Penalty Shootout, Basketball Shoot, Connect Four (moves played), Five in a Row (move played), Tic Tac Toe (screenshots taken, not inspected closely).

## Not tested
- Any physical device, iOS runtime, tablets, small phones, notches.
- Two players on one device: `adb` cannot send reliable simultaneous multi-touch. Physical-device checklist: both players steer/shoot at once, no control band overlaps a HUD, buttons release on lift, rotated player-2 HUD readable.
- Screen recordings (`recordings/` is empty), the result screen with real match data, pause screens, sound and haptics.
- Low/medium/high quality comparison on screen.
