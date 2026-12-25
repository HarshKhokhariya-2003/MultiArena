# Phase 10 — testing report

## Automated (all run in this session)

* `npx tsc --noEmit` — clean.
* `npx eslint src __tests__` — 0 errors, 240 warnings (inline styles, `no-void`, `no-bitwise`; none new in kind).
* `npx jest` — **54 suites, 1034 tests, all passing** (about 204 s; the 48-hole solvability test dominates).
  * Pool: `poolPhysics` (17), `poolRules` (26), `poolAI` (11).
  * Mini Golf: `golfPhysics` (21), `golfAI` (59: course data and validator, every one of the 48 holes solvable with the real physics, AI cancel / determinism / level ordering / time bounds, scoring and match-play rules).
  * `phase10Integration`: registry entries (options, 6 tables, 8 cues, 8 courses, 12 balls, 6 putters), Pool screen flows (menu, leave confirmation, 9-ball), Mini Golf screen flows (course list, choose course, tee off, pause, leave, restore prompt).
  * Older suites updated for the new playable count: sixteen playable games, eleven not; Pool was replaced by Memory Match as the "not built" example in `App` / selector tests.

## Emulator (Pixel 9 Pro API image, debug build, Metro on 8081)

Exercised through the real UI: Pool launch, aim guide, power-bar break, computer reply with group assignment; Mini Golf course selection, tee off, drag-putts, rolling, resting, hole completion, computer's turn, par announcement, scorecard sheet, save / continue prompt (appeared after a reload mid-round), and single holes from Tropical, Snow, Sky, Temple and Neon courses with moving obstacles. Screenshots are in `pool/screenshots` and `mini-golf/screenshots`; I looked at each.

**Not exercised on the emulator:** 9-ball, local two-player, ball-in-hand placement, called pocket, fouls and push-out (covered by unit tests only); Mini Golf match play, playoffs, water / out-of-bounds drops, slider control, two-player mode, the remaining Pine and Desert holes in play. Multi-touch cannot be simulated.

## Recordings

`pool/recordings/pool-break.mp4` and `mini-golf/recordings/golf-putt.mp4` were captured with `adb shell screenrecord` (the golf one fell back to 720 × 1280 and is only 34 KB). **I could not decode or watch either video** in this environment, so they are unreviewed.

## Builds

* Android `./gradlew assembleDebug`: BUILD SUCCESSFUL (incremental, 19 s).
* iOS simulator `xcodebuild … -sdk iphonesimulator … CODE_SIGNING_ALLOWED=NO`: BUILD SUCCEEDED (incremental, 5.7 s).
* Android release and a physical device / iOS simulator run: **not done**.
