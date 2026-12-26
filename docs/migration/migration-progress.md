# Migration progress

Branch: `godot-migration`. The React Native app is untouched.

| Stage | Status |
| --- | --- |
| A Audit and Godot setup | Done except the items below. Godot 4.8 and templates installed; iOS preset (`com.multiarena.godot`), unsigned device build succeeds, simulator build fails (template limitation, see ios-export.md); feature-parity matrix generated; empty project boots on macOS (headless import and run succeed) and on the Android emulator; debug APK exports and installs. Audit document written. Not done: iOS simulator run, baseline screenshots of the React Native app (earlier phase screenshots exist), reference-video analysis (videos cannot be watched here; same limit as before). |
| B Visual identity and shell | Done and verified on the Android emulator (screenshots in `docs/design-review/phase-11.1/main-app/after/`): design tokens and Theme resource, logo, animated splash, home hub, 27-game collection with category chips and favourites, game setup screen (mode, difficulty, how-to-play), settings (sound, music, vibration, reduce motion, graphics quality), persistence. Tests: 65 assertions pass (registry, save) and every scene loads headless. Not done: sound effects/music (no audio manager yet), real two-finger test, Recently Played strip on home, Profile/Statistics/Tournament screens (see below), tablet and small-screen checks, iOS. No game is playable in Godot yet: START is disabled with an honest label. |
| C Shared engine systems | Done and verified, with gaps listed. Lifecycle, touch router, stick maths, fixed stepper, AI scheduler, audio manager with buses/pool/packs, match statistics, GameBase with countdown/pause/results/background handling. 24 headless tests (167 checks) pass, including an end-to-end match on the developer harness with two simultaneous synthetic touches. Checked on the emulator via the harness: countdown, tap scoring in both halves, pause sheet, results sheet (screenshots in `docs/design-review/phase-11.1/engine/`). Gaps: real two-finger input not tested; sound is only unit-tested (nothing was listened to; the copied WAVs are the old generated ones and still need replacing in Stage D); no frame/physics/AI timing measurements; Statistics and match-history screens not built; lifecycle pause on real app-background not exercised on a device; fixed stepper unused until Stage D. |
| D Ping Pong and Spinner Battle benchmarks | Not started |
| E–J | Not started |

Existing RN features still to carry over: profile, statistics, match history, tutorial, and any tournament/challenge flow. They were not re-read in Stage B.

Resuming: `cd multiarena-godot && godot --path .`; export with the command in `android-export.md`.

## Stage D (in progress): Ping Pong
* Done: PPPhysics/PPEngine/PPAI ported from the RN rules and tuning (same constants); ball moves in sub-steps (no tunnelling, tested at 30/60/120/240 Hz); AI per difficulty (reaction, prediction, mistakes, speed cap); playable scene with table, net, shaded paddles, ball with trail/shadow/spin mark, impact rings and sparks, scoreboard outside the table, direct-drag control, shared pause/results. Setup START now launches it (one player, three difficulties; two players on one screen).
* Tests: 37 tests pass (rules/physics maths, AI ordering, full AI match, two simultaneous synthetic touches in two-player mode).
* Checked on the emulator: one-player match starts, countdown, ball serves and trails, a swipe moves the red paddle, pause works (screenshots in `docs/design-review/phase-11.1/games/ping-pong/after/`).
* Not done / unverified: two real fingers on a device; sound (still the old generated WAVs, nothing listened to); points-to-win and rounds options on the setup screen (fixed at 7 and 1 for now); frame timing; low/medium/high visual differences were not compared on screen; table themes from the RN version not ported.
