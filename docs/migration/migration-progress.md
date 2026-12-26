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

## Stage D (Ping Pong finished; Spinner Battle not started)
* Ping Pong: PPPhysics/PPEngine/PPAI ported from the RN rules and constants; ball sub-stepped (no tunnelling, tested at 30/60/120/240 Hz); AI per difficulty with a human speed limit; playable scene (table, net, shaded paddles, ball shadow/trail/spin mark, impact rings, sparks, shake that respects Reduce motion, scoreboard outside the table); direct-drag control; shared pause/results; setup chips for First to 5/7/11 and Rounds 1/3/5 (remembered per game).
* Sound: six new sounds synthesised by `tools/make_pingpong_sounds.py` (three paddle variants, wall, serve, score). File analysis only: peaks 0.6-0.8, no clipping, de-clicked ends. Nobody has listened to them yet.
* Tests: 37 pass (physics/AI maths, a full AI match, two simultaneous synthetic touches).
* Emulator (single pointer via adb): one-player and two-player matches, setup chips, pause, automatic pause when the app goes to the background and returns, Low/Medium/High compared (Low: no trail, fewer effects; High: table banding and trail). Screenshots in `docs/design-review/phase-11.1/games/ping-pong/after/`.
* Not verified: two real fingers on a device; how the sounds sound; frame timing and battery; table themes from the RN version were not ported (single original look); results screen and multi-round flow only covered by unit/headless tests, not played to the end on the emulator.
