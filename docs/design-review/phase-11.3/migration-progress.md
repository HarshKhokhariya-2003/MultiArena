# Phase 11.3 progress (session 1)

Status key: DONE = implemented, tested, seen on the emulator. PARTIAL = see notes. TODO = not started.
Everything is uncommitted, as instructed. Phase 11.2.1 was committed earlier at the user's request (f6b7cab).

| # | Game | Batch | Status | Notes |
|---|---|---|---|---|
| 1 | Air Hockey | A | DONE | Blender table (4 themes), mallets, pucks; static room layer; speed-dependent streak; GOAL pop; safe-area score plates |
| 2 | Spinner Battle | A | DONE | Blender tops (6 x P1/P2), steel stadium, shadows, flashes; wobble at low spin; ControlArt joystick and boost; static arena layer |
| 3 | Sword Duel | A | DONE | Blender knight, 5 headings x 10 animations driven by engine timers, 4 arena floors, sword trail, ControlArt controls |
| 4 | Snake Battle | A | DONE | Blender heads/tails/food/power-ups/arenas/obstacles; each snake is one textured Line2D; sparkle and puff effects |
| 5-24 | Racing Cars ... Tug of War | B-F | TODO | not started this session |
| shared | Collection first-frame hitch | | DONE | see performance-report.md |
| shared | Chess 17 fps investigation | | TODO | scheduled with Batch C |
| shared | Thumbnail style unification, 27-sheet | | TODO | after gameplay redesigns |
| shared | Android launch window, iOS simulator, quality tiers, audio checklist | | TODO / partial | see known-limitations.md |

Method used per game: baseline screenshot from the previous commit (desktop render of `git archive HEAD`), Blender assets (three by parallel agents, reviewed by me), integration with static layers + shared ControlArt, headless tests, deploy, emulator screenshots and scripted-input performance run (no recording running during measurement), 12-14 s recording.

Next session starts with Batch B (Racing Cars first, then Penalty Shootout, Basketball, Mini Golf), then the Chess performance investigation.

## Batch B asset sets delivered (not yet integrated)
Racing Cars (`assets/sprites/racing2/`, 120 PNGs: 10 cars x P1/P2, shadows, brake glows, wheel, effects, 6 distinct track tile sets, props) and Penalty Shootout (`assets/sprites/penalty2/`, 27 PNGs: 6 keeper kits, 8 spin-frame balls, goal frame/net layers, net ripple, 5 stadium backdrops, pitch overlays). Both were made by background agents from scripts in `art-src/blender/` and have **not** been loaded in Godot or visually reviewed by me yet. Integration and emulator verification are the first tasks of session 2.
Regression after Batch A: 482 tests, 0 failed; smoke 27/27.

---
## Session 2 status (all changes uncommitted)

**Verified checkpoint:** full regression suite `TESTS_DONE tests=487 failed=0` (includes new `test_phase113_art.gd`). Smoke test was NOT re-run after Session 2 changes.

### Batch B (Racing Cars, Penalty Shootout, Basketball Shoot, Mini Golf) and Chess
| Game | Art integrated | Tests | Emulator (host-GPU, debug, Medium) | Docs |
|---|---|---|---|---|
| Racing Cars | yes (`assets/sprites/racing2`), picture selectors in setup, ControlArt controls | 19/0 | 10.2 -> 44.1 fps gesture run, 59.8 fps idle; draw calls 489 -> 105 | games/racing-cars.md |
| Penalty Shootout | yes (`penalty2`), keeper poses from engine state | 20/0 | 59.8 fps, 83 draw calls | games/penalty-shootout.md |
| Basketball Shoot | yes (`basket2`) | 18/0 | 59.8 fps, 104 draw calls | games/basketball.md |
| Mini Golf | yes (`golf2`) tiles, walls, movers, ramps, ball roll, flag, fx | 15/0 | 59.7 / 59.6 fps (temple / neon) | games/mini-golf.md |
| Chess | atlas pieces + baked board; highlight/check/select sprites wired (desktop tests only, not re-checked on emulator) | 13/0 | 49.1 -> 59.7 fps, 424 -> 110 draw calls | games/chess.md |

### Batch C-F assets (delivered by agents, NOT yet integrated)
- Batch E (`assets/sprites/strategy2/`): delivered, not yet reviewed by me beyond the agent's report.
- Batch F (`arcade2/`): delivered per the agent report (Hungry Hippos, Triple Match, Number Clash, Line Them Up, Tug of War); not yet reviewed or integrated by me. Batch C (`boards2/`: ttt, c4, g5, ck; 49 MB on disk; agent flags weak Five in a Row neon stones and crystal sprites; merge base+overlay at load for memory): delivered, not yet reviewed or integrated. Batch D (`casual2/`): agent still running at last check.

### Known open items
Racing low-fps tail after gestures unexplained; Penalty/Basketball/Mini Golf had no before baselines; setup visual selectors for Penalty, Basketball, Mini Golf, Chess not done; Penalty swipe/power feedback not improved; Mini Golf props/putter/aim controls not redone; chess frames/clocks/promo panel sprites not wired; Android 12+ launch window only glanced at (one screenshot mid-launch, no conclusion); collection round-2 optimisation, thumbnails unification, iOS simulator investigation, Low/High profiling, Batch A limitation fixes not started; emulator screenshots for Batch B are in `screenshots/`, no recordings made.

### EXACT NEXT TASK / RESUME
1. Check `assets/sprites/{boards2,casual2,arcade2}` completion; review contact sheets of every asset set (including strategy2).
2. Integrate Batch C (Tic Tac Toe, Connect Four, Five in a Row, Checkers), then D, E, F: one game at a time, run its tests, deploy with `tools/deploy.sh`, measure with `tools/play_perf.sh`.
3. Then the cross-cutting items above, re-run the smoke and full suites, and update this file. Do not start Phase 11.4 until the user has reviewed.

## Session 3 status (uncommitted; nothing committed or pushed)

Implemented and emulator-verified (host-GPU emulator, debug build, Medium quality; screenshots only, no recordings yet):
- Batch C: Tic Tac Toe, Connect Four, Five in a Row, Checkers (boards2 art). Five in a Row grid-contrast tweak not redeployed/verified.
- Batch D: Quick Tap, Memory Match, Rock Paper Scissors (casual2 art; hidden-info rules preserved).
- Batch E: Dots and Boxes, Naval Battle, Barrier Battle (strategy2 art). Naval miss-marker tweak not redeployed.
- Batch F: Line Them Up, Number Clash, Triple Match, Hungry Hippos, Tug of War (arcade2 art), each verified on the emulator with one screenshot; no FPS samples were captured for these five (play_perf scene filter mismatch), so performance is NOT yet measured.
- Mini Golf (golf2 art) and Chess highlight sprites integrated; Chess highlights not yet visually checked on the emulator.
- Racing low-FPS tail: not reproduced in a 47 s re-run (59.8 fps avg); attributed to emulator/screencap load, not proven.

Not started: setup-screen visual selectors, Penalty swipe feedback, Batch A limitations (Sword/Spinner/Snake variants), thumbnail unification and contact sheet, collection optimisation round 2, Low/Med/High profiling, Android launch-window and iOS investigations, recordings, final docs.

Resume: run the full suite (`tests/run_all.gd`) and smoke; then setup selectors (`scenes/setup/setup.gd::_add_pick_row`), then Chess emulator highlight screenshots.

### Session 3 checkpoint 2
- Full regression after Batches C-F: `TESTS_DONE tests=487 failed=0`; smoke `SMOKE_DONE fails=0 games=27 ready=27` (both run before the setup-preview change; smoke re-run after it, see below).
- Setup screens: 16 option rows converted to picture selectors via `_add_pick_row` using existing art (Penalty ball/keeper/stadium, Basketball ball/court, Chess board, Checkers board, Naval waters, Triple Match/Number Clash/Line Them Up/Tug of War looks, Hungry Hippos bowl). Ball/keeper previews use the first frame of the sprite strip. Emulator-verified for Penalty, Basketball, Chess, Naval, Tug of War (screenshots in `screenshots/session3-setup-previews-*`). Tug of War look preview is only the marker disc (weak). Not converted: Mini Golf course/ball (no preview art, ball ids don't match), TTT/C4/G5 themes and styles, Memory/RPS/Quick Tap, Batch A games.
- Debug hook: `user://autostart.json` accepts `"setup": true` to open a game's setup screen.
Next: Chess highlight screenshots on all themes, Penalty swipe feedback, Batch A variation, thumbnails + contact sheet, collection round 2, quality profiling, Android/iOS investigations, recordings, remaining docs.

## Phase 11.3.2 (uncommitted)
Chess/G5/TTT/Naval visual fixes, Penalty swipe-aim feedback, picture selectors for 26 games (52 rows) with real-art previews, redesigned setup cards, controls review of 27 games. Final regression 500/0, smoke 27/27. Details: `session-4/` (completion-checklist.md, known-limitations.md).

## Phase 11.3.3 (uncommitted)
Fixed a critical end-of-match bug in Chess and Checkers (no result screen), Quick Tap duplicate false-start text, top-player controls under the pause button (Racing, Snake, Sword Duel, Sumo), setup helper lifetime guards, Penalty idle hint. Added tests (514 total, 0 failed), smoke 27/27. Emulator-only evidence; physical-device and real multi-touch testing still outstanding. Details: `session-5/`.

## Phase 11.4 (premium UI pass) - partially complete, uncommitted
Done: design audit and design system; chamfered button surface for the whole theme (`ChamferBox`); icon family (`Glyph`); Home category strip, icon mode buttons, showcase tags; splash loading bar driven by measured `ResourceLoader` progress; redesigned results card and pause sheet; shared `Hud.plate` adopted by 12 games; round-button bezel. Tests 526/0, smoke 27/27.
Not done / open: native launch black gap (Gradle path failed offline), HUD adoption in 15 games, per-game control redesign, HUD score animations, setup-screen re-inspection, performance measurement, physical-device test. Details: `docs/design-review/phase-11.4/` (`completion-checklist.md`, `known-limitations.md`).
