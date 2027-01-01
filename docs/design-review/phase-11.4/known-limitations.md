# Known limitations after 11.4

1. **Native launch gap not fixed.** The black gap before the first engine frame and the system launch frame are produced by Android before Godot runs. Fixing it needs the Gradle export path; the attempt failed offline (wrapper downloads Gradle 8.14.5) and was reverted. Needs a machine with network access to retry.
2. **HUD adoption is partial.** 12 of 27 games use `Hud.plate`; 15 (Connect Four, Five in a Row, Quick Tap, Memory Match, RPS, Racing, Penalty, Basketball, Hungry Hippos, Triple Match, Number Clash, Line Them Up, Tug of War, Ping Pong, Air Hockey) keep their previous HUD. The score-pop, match-point and AI-tag helpers exist but are not wired into any game.
3. **Controls redesign is minimal** (bezel on round buttons only). No per-game control redesign, no new control icon set, no Quick Tap/Penalty/Racing control restyle.
4. **Home:** no per-game unique card identity; the 1P/2P tag is static text.
5. **Results:** only the Tic Tac Toe win variant was visually inspected; no "new record" state (no record tracking exists for the games in question in the overlay API).
6. **Not re-inspected visually:** 27 setup screens, collection, settings, profile, other screen sizes, landscape.
7. **No performance measurement** in 11.4 (see `performance-comparison.md`).
8. Impeccable's automatic audit tooling misdetected the project as iOS/React Native; it was used as a critique lens only, and no automated Impeccable after-audit was run.
9. Physical-device testing (including two-thumb multi-touch) has not been done.
