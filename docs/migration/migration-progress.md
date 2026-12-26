# Migration progress

Branch: `godot-migration`. The React Native app is untouched.

| Stage | Status |
| --- | --- |
| A Audit and Godot setup | Done except the items below. Godot 4.8 and templates installed; iOS preset (`com.multiarena.godot`), unsigned device build succeeds, simulator build fails (template limitation, see ios-export.md); feature-parity matrix generated; empty project boots on macOS (headless import and run succeed) and on the Android emulator; debug APK exports and installs. Audit document written. Not done: iOS simulator run, baseline screenshots of the React Native app (earlier phase screenshots exist), reference-video analysis (videos cannot be watched here; same limit as before). |
| B Visual identity and shell | Done and verified on the Android emulator (screenshots in `docs/design-review/phase-11.1/main-app/after/`): design tokens and Theme resource, logo, animated splash, home hub, 27-game collection with category chips and favourites, game setup screen (mode, difficulty, how-to-play), settings (sound, music, vibration, reduce motion, graphics quality), persistence. Tests: 65 assertions pass (registry, save) and every scene loads headless. Not done: sound effects/music (no audio manager yet), real two-finger test, Recently Played strip on home, Profile/Statistics/Tournament screens (see below), tablet and small-screen checks, iOS. No game is playable in Godot yet: START is disabled with an honest label. |
| C Shared engine systems | Not started |
| D Ping Pong and Spinner Battle benchmarks | Not started |
| E–J | Not started |

Existing RN features still to carry over: profile, statistics, match history, tutorial, and any tournament/challenge flow. They were not re-read in Stage B.

Resuming: `cd multiarena-godot && godot --path .`; export with the command in `android-export.md`.
