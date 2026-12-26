# Godot architecture (current state, end of Stage C)

```
multiarena-godot/
  autoload/   save_manager.gd (Save), game_registry.gd (Games), scene_router.gd (Router)
  ui/         tokens, arena_theme, art_lib (logo + 27 game illustrations), backdrop, screen_base, icon_button, game_tile
  scenes/     splash, home, collection, setup, settings  (each: .tscn + .gd)
  resources/  game_definitions/games.json, themes/arena_theme.tres
  tests/      run_tests.gd (registry + save), smoke_scenes.gd (loads every scene)
  tools/      build_theme.gd, deploy.sh
```
* `Games` loads `games.json` (exported from the React Native registry, with `godot_ready` flags all false). Status = ready / rebuilding (playable in the RN app) / soon (never built).
* `Save` stores `user://multiarena.json` (schema 1): settings, favourites, recents (max 8), last match mode/difficulty. Corrupt files fall back to defaults without being overwritten until the next change; files from a newer schema are not loaded.
* `Router.go(path, args)` fades, changes scene and passes `args`.
* The shell is a 1080×1920 canvas-items viewport with `expand` aspect, so taller phones get extra height; safe-area insets are applied on mobile.
* Mouse emulation from touch is ON for the shell (Control nodes need it). Gameplay scenes will read `InputEventScreenTouch/Drag` indices directly (Stage C input layer); this is not built or tested yet.
* Not built yet: match lifecycle, audio manager and buses, input manager, statistics, asset manager, any game scene.

## Stage C: shared engine
* `core/gameplay/match_lifecycle.gd` (MatchLifecycle): LOADING, READY, COUNTDOWN, PLAYING, RESOLVING, ROUND_COMPLETE, MATCH_COMPLETE, PAUSED, DISPOSED with a transition table; `award_point(player, event_id)` counts each event id once and only while PLAYING; points/rounds/win-by-two; resume always re-runs a countdown; `restart()`/`dispose()` bump `generation` so delayed callbacks can detect they are stale.
* `core/ai/ai_scheduler.gd` (AiScheduler): delayed actions that `cancel_all()` invalidates.
* `core/timing/fixed_stepper.gd` (FixedStepper): fixed-step accumulator with a per-frame cap and an interpolation alpha. Not yet used by a game (the base class runs `_game_step` from `_physics_process`; games that need a finer step can use it inside).
* `core/input/touch_router.gd` (TouchRouter): ownership by touch index. A finger belongs to the player whose zone it started in until released or cancelled; per-player finger limit; only `InputEventScreenTouch/Drag` (mouse is ignored); `cancel_all()`. `core/input/stick_input.gd` (StickInput): floating-stick maths with dead zone.
* `autoload/audio_manager.gd` (Audio): buses Music/UI/Gameplay/Ambience under Master, a 14-player pool, max 3 copies per sound, 35 ms minimum gap, pitch variation, sound packs loaded per game (`load_pack`) and freed (`unload_pack`), sound/music switches mute buses.
* `Save.record_match` and `game_stats`: per-game played/wins/draws/seconds and a 100-entry history.
* `ui/game_base.gd` (GameBase): the base scene every game extends. Builds the HUD layer (pause button, countdown, pause sheet, results sheet), runs the countdown, forwards touches, calls `_game_step` from `_physics_process` only while PLAYING, pauses on app background/focus loss (cancelling touches and AI timers and stopping sounds), records the match once, and cleans up (disposes the lifecycle, unloads the sound pack) when the scene leaves the tree. Games override `_game_setup`, `_game_reset`, `_game_step`, `_game_process`, `_game_round_won`, `_game_stats_line`.
* `games/_harness/`: a debug-only developer scene (Settings, "DEV: ENGINE HARNESS", hidden in release builds) used to exercise the engine on a device. It is not a game.
* Tests: `godot --headless --path . --script tests/run_all.gd` runs `tests/unit/test_*.gd` (small in-repo runner; no GUT/GdUnit4). 24 tests, 167 checks.
