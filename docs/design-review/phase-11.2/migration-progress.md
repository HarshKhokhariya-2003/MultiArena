# Phase 11.2 progress (resume file)

Branch: godot-migration. Nothing from 11.2 is committed or pushed (standing instruction: commit only when the user says so).

## Stage status
- A Impeccable audit: STARTED. Baseline screenshots in main-app/before/ (they show the earlier red/blue pass, not the user's original build; the user's own screenshots are not on disk).
- 1 Art tools: DONE (installed, versions verified).
- B Brand identity: IN PROGRESS. Done: 3 logo concepts + comparison sheet (logo-concepts/), provisional pick B, fonts (Barlow Condensed + Manrope) downloaded into assets/fonts, typography/colour docs. Not done: icon/splash replacement (waiting for review), Godot Theme + components.
- C Main app (menu, collection, setup, tutorials, settings, pause, results): not started.
- D Shared graphics and controls (materials, safe area, control library, HUD kinds): not started.
- E Benchmark games (Ping Pong, Sumo, Pool): not started.
- F-I Remaining games: not started.
- J Final polish and regression: not started.

## Tooling facts (checked)
- Godot 4.8 stable. Android emulator Pixel_9_Pro works (cold boot needed once). iOS simulator iPhone 17 Pro exists; iOS export deferred/unverified.
- Installed with user permission (verified): Blender 5.3.1 (/Applications/Blender.app/Contents/MacOS/Blender), Inkscape 1.4.4, ImageMagick 7.1.2, librsvg 2.63.5, FFmpeg 9.1. Pillow+numpy live in venv ~/.venvs/multiarena (system python is PEP 668 locked).
- Reference videos/sites cannot be opened from this environment; no claim of having watched them.
- Only font in project: Lilita One.

## Open decisions for the user
See the reply in chat (scope and ordering).

## Update (session 2)
- DONE: brand B finalised (assets/brand/*, icons, adaptive, iOS set in assets/brand/ios, tools/brand/make_brand_assets.py), three direction previews + decision (art-direction.md), SafeArea (ui/safe_area.gd, 6 unit tests pass), new Tok/Theme (Barlow Condensed + Manrope), Backdrop (arcade hall, no red/blue split), IconButton, ToggleSwitch, ThumbCard/GameTile, Home (showcase of illustrated games), Collection, Setup (segmented, compact rows, collapsible how-to, pinned START), Settings, Pause (confirm taps), Results (confetti), Splash (crest drop + wordmark wipe, needs emulator check).
- DONE (agents, not yet reviewed by me beyond contact sheets): 27 illustrated thumbnails (art-src/thumbs, assets/thumbs), Blender sumo sprites+arena (assets/sprites/sumo), pool/pingpong sprites (assets/sprites/*, agent still finishing when this was written).
- NOT DONE: control library, GameBase HUD safe-area use inside games, Ping Pong / Sumo / Pool redesigns, emulator verification of the new shell, recordings, full regression run, performance numbers, remaining 24 games.
- Dev tool: tools/shot_scene.gd (desktop screenshot of any scene).

## Session 3
Done: ControlArt library; Ping Pong, Sumo and Pool benchmarks integrated and run on the emulator; full suite 478/0. See `benchmarks.md`.
Not done: remaining 24 games (waiting for approval), performance report, asset licence report, splash on device verified only via late frames (crest on spotlight visible), iOS icon wiring, Manrope licence file.

## Phase 11.2.1 (see `../phase-11.2.1/`)
Done: Pool balls render as lit spheres driven by the physics orientation; Sumo uses new directional Blender sprites (5 headings mirrored, 10 animations) and a new dohyo; Ping Pong paddle/collision match; complete control library plus interactive preview scene; five weak thumbnails (and Sumo) re-rendered, all 27 reviewed; benchmark audio reviewed numerically and extended; performance profiled on the emulator and optimised (cached control skins, cached backdrop, thumbnails without mask buffers); licence report, manifest, Manrope licence; iOS icon wired, Xcode project generated, unsigned device build succeeds; full regression run again.
Not done: physical device, iOS run, listening to audio, Low/High profiling, remaining 24 games (await approval).
