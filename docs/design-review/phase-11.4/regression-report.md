# Regression report (11.4)

| Check | Result |
|---|---|
| Full unit suite (`tests/run_all.gd`), after all code changes | `TESTS_DONE tests=526 failed=0` (514 baseline + 12 new in `tests/unit/test_ui_114.gd`); 0 `SCRIPT ERROR`/`Parse Error` in the log |
| Scene smoke (`tests/smoke_scenes.gd`) | `SMOKE_DONE fails=0 games=27 ready=27` |
| 27 games launched in local 2-player on the emulator from the final build | all 27 rendered; logcat grep for `SCRIPT ERROR|FATAL EXCEPTION|ANR` returned 0 for each |
| Result overlay (Tic Tac Toe win), pause sheet, Home, splash on emulator | captured and inspected |

New tests: ChamferBox geometry, every theme button variation is a ChamferBox with working pressed/disabled styles, all Glyph kinds draw, result titles (two-player, VICTORY, DEFEAT, DRAW, override), result animation completes and settles on screen, reduced-motion result is instant, repeated show does not break, card stays in the lower screen, pause show/hide lifecycle, Hud parts draw under a rotated transform, 12 games adopt `Hud.plate`, Home category counts and tiles, splash progress is measured and never ahead of the loader.

Not covered by tests: HUD score-update animation (not implemented), control touch ownership changes (none made; existing tests still pass), different screen sizes for the new overlays beyond the 1080x2409 default, result screens on the remaining 26 games on device (they share the same overlay class).
Physical-device multi-touch remains an open release requirement.
