# Phase 11.4 progress (resume here after any interruption)

Rules: nothing committed or pushed; all changes uncommitted on branch godot-migration. Emulator = Pixel_9_Pro (`emulator -avd Pixel_9_Pro -gpu host`). Deploy: `cd multiarena-godot; bash tools/deploy.sh`. Tests: `godot --headless --path . --script tests/run_all.gd -- <filter>`; full suite ~20 min in background (baseline 514/0); smoke `tests/smoke_scenes.gd` (27/27).

| Milestone | Status | Notes |
|---|---|---|
| 11.4.1 Audit + design system | docs written | initial-ui-audit.md, gaming-design-system.md |
| 11.4.2 Splash + Home | Home done (category strip, glyph buttons, 1P/2P tags); splash NOT started | native launch flash + 1.2 s black gap found (see audit) |
| 11.4.3 Controls | not started | |
| 11.4.4 Scoreboards / HUD | not started | no shared HUD component exists: every game draws its own |
| 11.4.5 Result, pause, animation | Results + Pause restyled (done, emulator-checked on TTT); animation-review.md pending | |
| 11.4.6 Visual audit + final regression | not started | |

## Log
- Baseline before screenshots: `screenshots/before/`.
- New files: `ui/chamfer_box.gd` (ChamferBox StyleBox), `ui/glyph.gd` (icon family + Glyph.Box). `ui/arena_theme.gd` buttons now use ChamferBox for all Button variants.
- Home: category strip (CatTile), glyph mode buttons, showcase tags. Collection accepts `cat` arg.
- ResultsOverlay rewritten (bottom card, emblem, player plates, count-up, VICTORY/DEFEAT vs AI). PauseOverlay restyled.
- Still to do: splash (native launch + real progress), shared Hud + adoption in 27 games, ControlArt restyle, tests, 11.4.6 audit, remaining docs.
- Final state 11.4: suite 526/0, smoke 27/27, 27 games logcat-clean. Docs complete (see completion-checklist.md for Partial items). Splash bar done; native-launch Gradle experiment failed and was reverted. HUD plates in 12/27 games.
- Follow-up (user feedback on device screenshots): top HUD plates no longer sit under the camera cutout (110-130 px centre gap in the board/casual games; Penalty/Basketball top plate lowered below `safe.y`); result scrim seam fixed (single uniform scrim); splash floor band removed (`Backdrop.floor_grid=false` on splash); new crest logo (`assets/brand/logo_symbol.png`, app icons, horizontal logos regenerated from an SVG drawn for this). Focused tests pass (ui_114, ttt, penalty, basketball, memory, quick_tap, checkers, chess, golf, hungry); full suite not re-run after these follow-ups.
