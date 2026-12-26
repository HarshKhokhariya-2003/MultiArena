# Migration progress

Branch: `godot-migration`. The React Native app is untouched.

| Stage | Status |
| --- | --- |
| A Audit and Godot setup | Done except the items below. Godot 4.8 and templates installed; iOS preset (`com.multiarena.godot`), unsigned device build succeeds, simulator build fails (template limitation, see ios-export.md); feature-parity matrix generated; empty project boots on macOS (headless import and run succeed) and on the Android emulator; debug APK exports and installs. Audit document written. Not done: iOS simulator run, baseline screenshots of the React Native app (earlier phase screenshots exist), reference-video analysis (videos cannot be watched here; same limit as before). |
| B Visual identity and shell | Not started |
| C Shared engine systems | Not started |
| D Ping Pong and Spinner Battle benchmarks | Not started |
| E–J | Not started |

Current Godot content: only a smoke scene (`scenes/splash`) that draws one coloured circle per touch index to check multi-touch handling. It is not the real splash screen.

Resuming: `cd multiarena-godot && godot --path .`; export with the command in `android-export.md`.
