# Godot architecture (current state, end of Stage B)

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
